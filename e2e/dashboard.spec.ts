import { expect, test } from "@playwright/test";

test("el dashboard muestra estadísticas con los datos de ejemplo", async ({ page }) => {
  await page.goto("/");
  for (const id of ["kpi-activas", "kpi-plazos", "kpi-audiencias", "kpi-actividad"]) {
    const valor = await page.getByTestId(id).getByTestId("valor").innerText();
    expect(Number(valor), id).toBeGreaterThanOrEqual(1);
  }
  const vencimientos = page.getByRole("region", { name: "Próximos vencimientos" }).getByRole("listitem");
  expect(await vencimientos.count()).toBeGreaterThanOrEqual(3);
  await expect(page.getByRole("region", { name: "Actividad reciente" }).getByRole("listitem")).toHaveCount(5);
});

test("borrar todo muestra el estado vacío y permite recargar el ejemplo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Principal" }).waitFor();
  await page.getByRole("button", { name: "Borrar todos los datos" }).click();
  await page.getByRole("dialog", { name: "Borrar todos los datos" }).getByRole("button", { name: "Borrar todo" }).click();
  await expect(page.getByRole("button", { name: "Cargar datos de ejemplo" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Cargar datos de ejemplo" })).toBeVisible();
  await page.getByRole("button", { name: "Cargar datos de ejemplo" }).click();
  await expect(page.getByTestId("kpi-activas").getByTestId("valor")).not.toHaveText("0");
});
