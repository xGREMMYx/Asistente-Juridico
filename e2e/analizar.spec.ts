import { expect, test } from "@playwright/test";

const RELATO = "Una madre quiere fijar por primera vez una pensión de alimentos para su hijo de 7 años.";

test("sin cuenta muestra la pauta local con aviso y la guarda en actividad", async ({ page }) => {
  await page.goto("/analizar");
  await page.getByLabel("Materia").selectOption("Familia");
  await page.getByLabel("Relato del caso").fill(RELATO);
  await page.getByRole("button", { name: "Analizar con IA y citar artículos" }).click();
  await expect(page.getByText("El análisis con IA requiere una cuenta: ingresa o crea una. Se muestra la pauta local.")).toBeVisible();
  await expect(page.getByText("Ruta específica orientativa: primera fijación de alimentos")).toBeVisible();
  await expect(page.getByRole("link", { name: /Ley 19.968, art. 106/ })).toBeVisible();

  await page.goto("/dashboard");
  const reciente = page.getByRole("region", { name: "Actividad reciente" }).getByRole("link").first();
  await expect(reciente).toContainText("Análisis Familia: Una madre quiere fijar");
  await reciente.click();
  await expect(page).toHaveURL(/\/actividad\?id=/);
  await expect(page.getByText("Pasos orientativos")).toBeVisible();
});

test("un relato corto se rechaza sin llamar a la API", async ({ page }) => {
  let llamadas = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/analyze")) llamadas++;
  });
  await page.goto("/analizar");
  await page.getByLabel("Relato del caso").fill("corto");
  await page.getByRole("button", { name: "Analizar con IA y citar artículos" }).click();
  await expect(page.getByText("Describe el caso con al menos 15 caracteres.")).toBeVisible();
  expect(llamadas).toBe(0);
});

test("el relato con HTML se muestra como texto plano", async ({ page }) => {
  let alerta = false;
  page.on("dialog", async (d) => {
    alerta = true;
    await d.dismiss();
  });
  await page.goto("/analizar");
  await page.getByLabel("Materia").selectOption("Civil");
  await page.getByLabel("Relato del caso").fill("<img src=x onerror=alert(1)> arrendatario no paga la renta");
  await page.getByRole("button", { name: "Usar pauta local" }).click();
  await expect(page.getByRole("heading", { name: "Informe preliminar · Civil" })).toBeVisible();
  expect(alerta).toBe(false);
});

test("analizar desde una causa precarga la materia", async ({ page }) => {
  await page.goto("/causa?id=ej-c4");
  await page.getByRole("link", { name: "Analizar esta causa" }).click();
  await expect(page).toHaveURL(/\/analizar\?causa=ej-c4/);
  await expect(page.getByLabel("Materia")).toHaveValue("Laboral");
  await expect(page.getByLabel("Causa asociada (opcional)")).toHaveValue("ej-c4");
});

test("un registro inexistente muestra 'Registro no encontrado'", async ({ page }) => {
  await page.goto("/actividad?id=no-existe");
  await expect(page.getByText("Registro no encontrado")).toBeVisible();
});
