import { expect, test, type Page } from "@playwright/test";
import type { Conversacion, EventoChat, Mensaje, Referencia } from "@/lib/chat/tipos";

// La sesión y las respuestas se simulan: no hay Supabase ni IA reales (ver playwright.config.ts).
// Sin service worker, para que page.route intercepte todas las peticiones.
test.use({ serviceWorkers: "block" });

const ref = (n: number, tipo: Referencia["tipo"], titulo: string, fecha: string, pagina: number): Referencia => ({
  n,
  documentoId: `00000000-0000-0000-0000-00000000000${n}`,
  tipo,
  titulo,
  organismo: "Organismo",
  identificador: `Id ${n}`,
  fecha,
  url: "https://www.bcn.cl/leychile/",
  citas: [{ pagina, extracto: `Pasaje citado de ${titulo}` }],
});

const RESPUESTA: Mensaje = {
  rol: "asistente",
  texto: "El plazo es de 60 días hábiles.[[1:45]] Así lo ha resuelto la Corte.[[2:3]] <b>sin HTML</b>",
  fecha: "2026-12-28T12:00:00.000Z",
  referencias: [
    ref(1, "normativa", "Código del Trabajo", "2026-07-22", 45),
    ref(2, "jurisprudencia", "Soto con Empresa", "2024-05-10", 3),
    ref(3, "normativa", "Ley 19.968", "2025-01-15", 8),
  ],
};

const PREVIA: Conversacion = {
  id: "previa",
  titulo: "Pensión de alimentos",
  fecha: "2026-12-20T12:00:00.000Z",
  mensajes: [
    { rol: "usuario", texto: "¿Quién debe alimentos?", fecha: "2026-12-20T12:00:00.000Z" },
    { rol: "asistente", texto: "Depende del parentesco.", fecha: "2026-12-20T12:00:00.000Z", referencias: [] },
  ],
};

async function conSesion(page: Page) {
  const conversaciones: Conversacion[] = [structuredClone(PREVIA)];
  await page.addInitScript(() => {
    const user = { id: "u1", aud: "authenticated", email: "prueba@ejemplo.cl", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" };
    const expira = Math.floor(Date.now() / 1000) + 86_400;
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({ access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 86_400, expires_at: expira, user }),
    );
    localStorage.setItem("lex:sesion", "u1");
  });
  await page.route("**/api/datos*", (r) => (r.request().method() === "GET" ? r.fulfill({ json: { causas: [], actividad: [] } }) : r.fulfill({ status: 204 })));
  await page.route("**/api/conversaciones*", async (r) => {
    const req = r.request();
    const id = new URL(req.url()).searchParams.get("id");
    if (req.method() === "GET") {
      if (!id) return r.fulfill({ json: { conversaciones: conversaciones.map(({ id, titulo, fecha }) => ({ id, titulo, fecha })) } });
      const c = conversaciones.find((x) => x.id === id);
      return c ? r.fulfill({ json: c }) : r.fulfill({ status: 404, json: {} });
    }
    const cuerpo = req.postDataJSON() as { id: string; titulo: string };
    const i = conversaciones.findIndex((x) => x.id === cuerpo.id);
    if (req.method() === "PATCH") conversaciones[i].titulo = cuerpo.titulo;
    else conversaciones.splice(i, 1);
    return r.fulfill({ status: 204 });
  });
  await page.route("**/api/chat", (r) => {
    const { pregunta } = r.request().postDataJSON() as { pregunta: string };
    const conversacion = { id: "nueva", titulo: pregunta, fecha: RESPUESTA.fecha };
    conversaciones.unshift({ ...conversacion, mensajes: [{ rol: "usuario", texto: pregunta, fecha: RESPUESTA.fecha }, RESPUESTA] });
    const eventos: EventoChat[] = [{ t: "buscando", consulta: "plazo" }, { t: "texto", v: "El plazo" }, { t: "fin", conversacion, mensaje: RESPUESTA, guardada: true }];
    return r.fulfill({ contentType: "application/x-ndjson", body: eventos.map((e) => `${JSON.stringify(e)}\n`).join("") });
  });
  return conversaciones;
}

async function preguntar(page: Page, texto = "¿Plazo por despido?") {
  await page.getByLabel("Escribe tu consulta").fill(texto);
  await page.getByLabel("Escribe tu consulta").press("Enter");
}

test("sin sesión la portada invita a ingresar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("El chat con IA requiere una cuenta.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Ingresar" })).toBeVisible();
  await expect(page.getByLabel("Escribe tu consulta")).toHaveCount(0);
});

test("responde con referencias que se filtran, ordenan y descargan", async ({ page }) => {
  await conSesion(page);
  await page.goto("/");
  await preguntar(page);
  const respuesta = page.getByRole("article", { name: "Respuesta" });
  await expect(respuesta).toContainText("El plazo es de 60 días hábiles.");
  await expect(respuesta).toContainText("<b>sin HTML</b>");
  await expect(page).toHaveURL(/\/\?c=nueva$/);

  const refs = respuesta.getByRole("region", { name: "Referencias" });
  const titulos = refs.getByRole("list", { name: "Documentos citados" }).locator("> li > div:first-child > p");
  await expect(titulos).toHaveText([/Código del Trabajo/, /Soto con Empresa/, /Ley 19.968/]);
  await expect(refs).toContainText("Página 45".toLowerCase());
  await expect(refs.locator('time[datetime="2024-05-10"]')).toBeVisible();

  await refs.getByLabel("Ordenar por").selectOption("fecha");
  await expect(titulos).toHaveText([/Código del Trabajo/, /Ley 19.968/, /Soto con Empresa/]);
  await refs.getByRole("button", { name: "Descendente" }).click();
  await expect(titulos).toHaveText([/Soto con Empresa/, /Ley 19.968/, /Código del Trabajo/]);
  await refs.getByRole("button", { name: "Jurisprudencia (1)" }).click();
  await expect(titulos).toHaveText([/Soto con Empresa/]);
  // Ir a una cita oculta por el filtro la vuelve a mostrar y la enfoca.
  await respuesta.getByRole("button", { name: /Ver referencia 1: Código del Trabajo, página 45/ }).click();
  await expect(titulos).toHaveCount(3);
  await expect(refs.getByRole("listitem").filter({ hasText: "Código del Trabajo" }).first()).toBeFocused();

  await page.route("**/api/documentos/*", (r) => r.fulfill({ json: { ver: "/pdf-ver", descargar: "/pdf-descargar" } }));
  await page.route("**/pdf-descargar", (r) =>
    r.fulfill({ body: "%PDF-1.4", contentType: "application/pdf", headers: { "content-disposition": 'attachment; filename="codigo.pdf"' } }),
  );
  await page.context().route("**/pdf-ver", (r) => r.fulfill({ body: "pdf", contentType: "text/plain" }));
  const [descarga] = await Promise.all([page.waitForEvent("download"), refs.getByRole("button", { name: "Descargar Código del Trabajo" }).click()]);
  expect(descarga.suggestedFilename()).toBe("codigo.pdf");
  const [pestana] = await Promise.all([page.waitForEvent("popup"), refs.getByRole("button", { name: "Ver página 45" }).click()]);
  await expect(pestana).toHaveURL(/pdf-ver#page=45$/);
});

test("el historial abre, busca, renombra y borra conversaciones", async ({ page }) => {
  await conSesion(page);
  await page.goto("/");
  const historial = page.getByRole("complementary", { name: "Historial" });
  await preguntar(page);
  await expect(historial.getByRole("listitem")).toHaveCount(2);

  await historial.getByRole("button", { name: /^Pensión de alimentos/ }).click();
  await expect(page.getByRole("article", { name: "Respuesta" })).toContainText("Depende del parentesco.");
  await expect(page.getByText("Esta respuesta no cita documentos de la biblioteca.")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("article", { name: "Respuesta" })).toContainText("60 días hábiles");

  await historial.getByLabel("Buscar conversaciones").fill("pension");
  await expect(historial.getByRole("listitem")).toHaveCount(1);
  await historial.getByRole("button", { name: "Renombrar: Pensión de alimentos" }).click();
  await page.getByRole("dialog", { name: "Renombrar conversación" }).getByLabel("Título").fill("Alimentos de Ana");
  await page.getByRole("button", { name: "Guardar título" }).click();
  await expect(page.getByRole("dialog", { name: "Renombrar conversación" })).toHaveCount(0);
  await historial.getByLabel("Buscar conversaciones").fill("");
  await expect(historial.getByRole("button", { name: /^Alimentos de Ana/ })).toBeVisible();

  await historial.getByRole("button", { name: "Borrar: ¿Plazo por despido?" }).click();
  await page.getByRole("dialog", { name: "Borrar conversación" }).getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(historial.getByRole("listitem")).toHaveCount(1);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "¿Qué necesitas consultar?" })).toBeVisible();
});

test("si la consulta falla o se detiene, se puede reintentar", async ({ page }) => {
  await conSesion(page);
  await page.goto("/");
  await page.route("**/api/chat", (r) => r.fulfill({ status: 429, json: { motivo: "cuota_usuario" } }), { times: 1 });
  await preguntar(page);
  await expect(page.getByText("Usaste todas las consultas con IA de este mes.")).toBeVisible();
  await expect(page.getByLabel("Escribe tu consulta")).toHaveValue("¿Plazo por despido?");

  await page.route("**/api/chat", () => {}, { times: 1 });
  await page.getByRole("button", { name: "Enviar consulta" }).click();
  await page.getByRole("button", { name: "Detener" }).click();
  await expect(page.getByLabel("Escribe tu consulta")).toHaveValue("¿Plazo por despido?");

  await page.getByRole("button", { name: "Enviar consulta" }).click();
  await expect(page.getByRole("article", { name: "Respuesta" })).toBeVisible();
});

test("con Gemini se avisa que es una versión de prueba y la privacidad lo refleja", async ({ page }) => {
  await conSesion(page);
  const aviso = page.getByText("usa solo casos inventados. Google puede usar y revisar");
  for (const ruta of ["/", "/analizar"]) {
    await page.goto(ruta);
    await expect(aviso).toBeVisible();
  }
  await page.goto("/privacidad");
  await expect(page.getByText("Google (API de Gemini)")).toBeVisible();
  await expect(page.getByText("Anthropic")).toHaveCount(0);
});

test("una conversación inexistente lo informa", async ({ page }) => {
  await conSesion(page);
  await page.goto("/?c=no-existe");
  await expect(page.getByText("Esta conversación ya no existe.")).toBeVisible();
});

test.describe("móvil", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("el chat cabe en la pantalla y el historial se abre como panel", async ({ page }) => {
    await conSesion(page);
    await page.goto("/");
    await preguntar(page);
    await expect(page.getByRole("region", { name: "Referencias" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // El campo de texto queda sobre la barra inferior, no detrás.
    const campo = (await page.getByLabel("Escribe tu consulta").boundingBox())!;
    const barra = (await page.getByRole("navigation", { name: "Accesos rápidos" }).boundingBox())!;
    expect(campo.y + campo.height).toBeLessThanOrEqual(barra.y);

    await page.getByRole("button", { name: "Historial" }).click();
    const panel = page.getByRole("dialog", { name: "Historial" });
    await panel.getByRole("button", { name: /^Pensión de alimentos/ }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByText("Depende del parentesco.")).toBeVisible();
  });
});
