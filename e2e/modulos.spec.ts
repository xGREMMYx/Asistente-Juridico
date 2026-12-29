import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("el redactor genera la plantilla y descarga el texto editado", async ({ page }) => {
  await page.goto("/redactar");
  await page.getByLabel("Tipo de escrito").selectOption("Demanda");
  await page.getByLabel("Tribunal").fill("Juzgado de Letras de Talca");
  await page.getByLabel("Materia y petición").fill("Se fijen alimentos provisorios");
  await page.getByRole("button", { name: "Generar plantilla" }).click();
  const borrador = page.getByLabel("Borrador editable");
  await expect(borrador).toHaveValue(/S\.J\.L\. Juzgado de Letras de Talca/);
  await borrador.press("End");
  await borrador.pressSequentially("\nTEXTO EDITADO");
  const [descarga] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar TXT" }).click()]);
  expect(descarga.suggestedFilename()).toBe("LEX_Chile_borrador.txt");
  const contenido = await readFile((await descarga.path())!, "utf8");
  expect(contenido).toContain("TEXTO EDITADO");
  expect(contenido).toContain("EN LO PRINCIPAL: DEMANDA");
});

test("la biblioteca legislativa filtra sin distinguir tildes", async ({ page }) => {
  await page.goto("/legislacion");
  const buscar = page.getByLabel("Buscar ley o código");
  await buscar.fill("trabajo");
  await expect(page.getByRole("list", { name: "Normas" }).getByRole("link")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Código del Trabajo/ })).toBeVisible();
  await buscar.fill("codigo penal");
  await expect(page.getByRole("link", { name: /^Código Penal/ })).toBeVisible();
  await buscar.fill("zzz");
  await expect(page.getByText("No se encontraron coincidencias.")).toBeVisible();
});

test("el asistente procesal muestra la ruta de la materia", async ({ page }) => {
  await page.goto("/procedimientos");
  await page.getByLabel("Materia").selectOption("Laboral");
  const pasos = page.getByRole("list", { name: "Ruta general" }).getByRole("listitem");
  await expect(pasos).toHaveCount(5);
  await expect(pasos.first()).toHaveText("Identificar relación laboral, fechas y hechos.");
});

test("jurisprudencia enlaza a las fuentes oficiales", async ({ page }) => {
  await page.goto("/jurisprudencia");
  await expect(page.getByRole("link", { name: /Poder Judicial de Chile/ })).toHaveAttribute("href", "https://www.pjud.cl/");
  await expect(page.getByRole("link", { name: /Biblioteca del Congreso Nacional/ })).toHaveAttribute("href", "https://www.bcn.cl/leychile/");
});

test("el registro del escrito guarda las ediciones del borrador", async ({ page }) => {
  await page.goto("/redactar");
  await page.getByLabel("Tribunal").fill("Juzgado Civil de Prueba");
  await page.getByRole("button", { name: "Generar plantilla" }).click();
  const borrador = page.getByLabel("Borrador editable");
  await borrador.press("End");
  await borrador.pressSequentially(" EDICION GUARDADA");
  await borrador.blur();
  await page.goto("/dashboard");
  await page.getByRole("region", { name: "Actividad reciente" }).getByRole("link").first().click();
  await expect(page.getByText("EDICION GUARDADA")).toBeVisible();
});
