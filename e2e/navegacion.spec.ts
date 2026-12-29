import { expect, test } from "@playwright/test";

const ENLACES = [
  "Chat",
  "Dashboard",
  "Causas",
  "Redactor",
  "Analizador",
  "Legislación",
  "Asistente procesal",
  "Jurisprudencia",
];
const RUTAS = ["/", "/dashboard", "/causas", "/causas/nueva", "/analizar", "/redactar", "/legislacion", "/procedimientos", "/jurisprudencia"];

test.describe("escritorio", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("la barra lateral muestra los 8 módulos y marca el activo", async ({ page }) => {
    await page.goto("/");
    const lateral = page.getByRole("navigation", { name: "Principal" });
    for (const e of ENLACES) await expect(lateral.getByRole("link", { name: e, exact: true })).toBeVisible();
    await lateral.getByRole("link", { name: "Legislación", exact: true }).click();
    await expect(page).toHaveURL(/\/legislacion$/);
    await expect(lateral.getByRole("link", { name: "Legislación", exact: true })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("móvil", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("la barra inferior tiene 4 accesos y el botón Más", async ({ page }) => {
    await page.goto("/");
    const barra = page.getByRole("navigation", { name: "Accesos rápidos" });
    for (const e of ENLACES.slice(0, 4)) await expect(barra.getByRole("link", { name: e })).toBeVisible();
    await barra.getByRole("button", { name: "Más" }).click();
    const hoja = page.getByRole("dialog", { name: "Más módulos" });
    for (const e of ["Analizador", "Legislación", "Asistente procesal", "Jurisprudencia"]) {
      await expect(hoja.getByRole("link", { name: e })).toBeVisible();
    }
    await expect(hoja.getByRole("button", { name: "Restaurar datos de ejemplo" })).toBeVisible();
  });

  test("ninguna página tiene scroll horizontal", async ({ page }) => {
    for (const ruta of RUTAS) {
      await page.goto(ruta);
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde, ruta).toBeLessThanOrEqual(0);
    }
  });
});
