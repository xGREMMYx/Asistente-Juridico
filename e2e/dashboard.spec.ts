import { expect, test } from "@playwright/test";

test("el dashboard muestra estadísticas con los datos de ejemplo", async ({ page }) => {
  await page.goto("/dashboard");
  for (const id of ["kpi-activas", "kpi-plazos", "kpi-audiencias", "kpi-actividad"]) {
    const valor = await page.getByTestId(id).getByTestId("valor").innerText();
    expect(Number(valor), id).toBeGreaterThanOrEqual(1);
  }
  const vencimientos = page.getByRole("region", { name: "Próximos vencimientos" }).getByRole("listitem");
  expect(await vencimientos.count()).toBeGreaterThanOrEqual(3);
  await expect(page.getByRole("region", { name: "Actividad reciente" }).getByRole("listitem")).toHaveCount(5);
});

test("el calendario muestra los eventos del día y navega entre meses", async ({ page }) => {
  await page.goto("/dashboard");
  const calendario = page.getByRole("region", { name: "Calendario" });
  // Los datos de ejemplo tienen plazos cercanos a hoy, que pueden caer en el mes siguiente.
  const conPlazo = calendario.getByRole("button", { name: /: .*plazo/ });
  if ((await conPlazo.count()) === 0) await calendario.getByRole("button", { name: "Mes siguiente" }).click();
  await conPlazo.first().click();
  await expect(conPlazo.first()).toHaveAttribute("aria-pressed", "true");
  await calendario.getByRole("list", { name: "Eventos del día" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/causa\?id=/);

  await page.goto("/dashboard");
  const hoy = calendario.locator('[aria-current="date"]');
  await expect(hoy).toHaveCount(1);
  for (let i = 0; i < 3; i++) await calendario.getByRole("button", { name: "Mes siguiente" }).click();
  await expect(hoy).toHaveCount(0);
  await calendario.getByRole("button", { name: "Hoy", exact: true }).click();
  await expect(hoy).toHaveAttribute("aria-pressed", "true");
});

test("borrar todo muestra el estado vacío y permite recargar el ejemplo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/dashboard");
  await page.getByRole("navigation", { name: "Principal" }).waitFor();
  await page.getByRole("button", { name: "Borrar todos los datos" }).click();
  await page.getByRole("dialog", { name: "Borrar todos los datos" }).getByRole("button", { name: "Borrar todo" }).click();
  await expect(page.getByRole("button", { name: "Cargar datos de ejemplo" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Cargar datos de ejemplo" })).toBeVisible();
  await page.getByRole("button", { name: "Cargar datos de ejemplo" }).click();
  await expect(page.getByTestId("kpi-activas").getByTestId("valor")).not.toHaveText("0");
});
