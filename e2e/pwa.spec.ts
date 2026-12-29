import { expect, test } from "@playwright/test";

test("el manifest es instalable y sus íconos existen", async ({ request }) => {
  const r = await request.get("/manifest.webmanifest");
  expect(r.ok()).toBe(true);
  const m = await r.json();
  expect(m).toMatchObject({
    name: "LEX Chile · Panel jurídico",
    short_name: "LEX Chile",
    display: "standalone",
    start_url: "/",
    theme_color: "#17263e",
    background_color: "#f3f6fa",
    lang: "es-CL",
  });
  expect(m.icons).toHaveLength(3);
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const i of m.icons) expect((await request.get(i.src)).ok(), i.src).toBe(true);
});

test("sin conexión los módulos siguen disponibles y el analizador usa la pauta local", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    // Espera a que el SW controle la página (clientsClaim).
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((ok) => navigator.serviceWorker.addEventListener("controllerchange", () => ok(), { once: true }));
    }
    return reg.active?.state;
  });
  // Espera a que el precache de instalación incluya las páginas.
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const urls: string[] = [];
          for (const k of await caches.keys()) urls.push(...(await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname));
          return ["/legislacion", "/causas", "/analizar"].every((u) => urls.includes(u));
        }),
      { timeout: 20_000 },
    )
    .toBe(true);

  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  // Carga directa de una página sin conexión (la sirve el service worker).
  await page.goto("/legislacion");
  await expect(page.getByRole("heading", { level: 1, name: "Consulta legislativa" })).toBeVisible();
  // Navegación como usuario: Next no obtiene el RSC y cae a navegación completa servida por el SW.
  // Se espera a que terminen los prefetch fallidos para no competir con ellos.
  await page.waitForLoadState("networkidle");
  const menu = page.getByRole("navigation", { name: "Principal" });
  await menu.getByRole("link", { name: "Causas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Gestor de causas" })).toBeVisible();
  // El detalle usa /causa?id=…: debe resolverse con la página precacheada /causa.
  await page.getByRole("list", { name: "Causas" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/causa\?id=/);
  await expect(page.getByRole("region", { name: "Plazos" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await menu.getByRole("link", { name: "Analizador", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analizador de casos" })).toBeVisible();
  await page.getByLabel("Relato del caso").fill("Trabajador despedido sin carta de aviso ni pago de cotizaciones.");
  await page.getByRole("button", { name: "Analizar con IA y citar artículos" }).click();
  await expect(page.getByText("El análisis con IA requiere una cuenta: ingresa o crea una. Se muestra la pauta local.")).toBeVisible();
  await context.setOffline(false);
});

test("en iOS la barra de estado no tapa el contenido", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute("content", "default");
});
