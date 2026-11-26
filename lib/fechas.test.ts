import { describe, expect, it } from "vitest";
import { aFechaISO, diasHasta, sumarDias, parsearFecha } from "@/lib/fechas";

describe("fechas por día calendario local", () => {
  it("un plazo de mañana a las 23:30 de hoy está a 1 día (no se desplaza por UTC)", () => {
    expect(diasHasta("2026-11-27", new Date(2026, 10, 26, 23, 30))).toBe(1);
  });
  it("un plazo de hoy temprano en la madrugada está a 0 días", () => {
    expect(diasHasta("2026-11-26", new Date(2026, 10, 26, 0, 5))).toBe(0);
  });
  it("un plazo pasado es negativo", () => {
    expect(diasHasta("2026-11-20", new Date(2026, 10, 26))).toBe(-6);
  });
  it("una fecha-hora usa su día local", () => {
    expect(diasHasta("2026-12-10T09:00", new Date(2026, 10, 26, 18))).toBe(14);
  });
  it("formatea y suma días en hora local", () => {
    expect(aFechaISO(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(aFechaISO(sumarDias(new Date(2026, 10, 30), 1))).toBe("2026-12-01");
  });
  it("parsea fecha-only a medianoche local", () => {
    const d = parsearFecha("2026-11-27");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 27, 0]);
  });
});
