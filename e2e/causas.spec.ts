import { expect, test, type Page } from "@playwright/test";

async function crearCausa(page: Page, caratula = "Pérez con Soto") {
  await page.goto("/causas/nueva");
  await page.getByLabel("Carátula").fill(caratula);
  await page.getByLabel("Materia").selectOption("Laboral");
  await page.getByLabel("Tribunal").fill("1.º Juzgado de Letras del Trabajo de Santiago");
  await page.getByLabel("Cliente").fill("Ana Pérez");
  await page.getByLabel("Fecha de ingreso").fill("2026-11-20");
  await page.getByRole("button", { name: "Guardar causa" }).click();
  await expect(page).toHaveURL(/\/causa\?id=/);
  await expect(page.getByRole("heading", { level: 1, name: caratula })).toBeVisible();
}

/** Fecha local del navegador (zona de Chile) desplazada n días, en formato YYYY-MM-DD. */
async function fechaMas(page: Page, n: number) {
  return page.evaluate((dias) => {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, n);
}

test("crear, buscar y filtrar causas", async ({ page }) => {
  await crearCausa(page);
  await page.goto("/causas");
  const lista = page.getByRole("list", { name: "Causas" });
  await expect(lista.getByRole("link", { name: /Pérez con Soto/ })).toBeVisible();
  await page.getByLabel("Filtrar por materia").selectOption("Penal");
  await expect(lista.getByRole("link", { name: /Pérez con Soto/ })).toHaveCount(0);
  await page.getByLabel("Filtrar por materia").selectOption("");
  await page.getByLabel("Buscar").fill("perez");
  await expect(lista.getByRole("link", { name: /Pérez con Soto/ })).toBeVisible();
  await page.getByLabel("Buscar").fill("zzzz");
  await expect(page.getByText("No hay causas que coincidan.")).toBeVisible();
});

test("un plazo nuevo aparece en el dashboard y desaparece al cumplirse", async ({ page }) => {
  await crearCausa(page, "Plazo con Prueba");
  const url = page.url();
  await page.getByLabel("Descripción del plazo").fill("Contestar demanda");
  await page.getByLabel("Vence").fill(await fechaMas(page, 3));
  await page.getByRole("button", { name: "Agregar plazo" }).click();
  await expect(page.getByText("Contestar demanda")).toBeVisible();

  await page.goto("/dashboard");
  const fila = page.getByRole("region", { name: "Próximos vencimientos" }).getByRole("listitem").filter({ hasText: "Contestar demanda" });
  await expect(fila).toContainText("En 3 días");

  await page.goto(url);
  await page.getByRole("checkbox", { name: "Cumplido: Contestar demanda" }).check();
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Próximos vencimientos" })).not.toContainText("Contestar demanda");
});

test("una causa inexistente o eliminada muestra 'Causa no encontrada'", async ({ page }) => {
  await page.goto("/causa?id=no-existe");
  await expect(page.getByText("Causa no encontrada")).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver a causas" })).toBeVisible();

  await crearCausa(page, "Para Eliminar");
  const url = page.url();
  await page.getByRole("button", { name: "Eliminar causa" }).click();
  await page.getByRole("dialog", { name: "Eliminar causa" }).getByRole("button", { name: "Eliminar" }).click();
  await expect(page).toHaveURL(/\/causas$/);
  await page.goto(url);
  await expect(page.getByText("Causa no encontrada")).toBeVisible();
});

test("editar una causa cambia sus datos", async ({ page }) => {
  await crearCausa(page, "Para Editar");
  await page.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Estado").filter({ visible: true }).selectOption("en_espera");
  await page.getByRole("button", { name: "Guardar causa" }).filter({ visible: true }).click();
  await expect(page.getByText("En espera").first()).toBeVisible();
});
