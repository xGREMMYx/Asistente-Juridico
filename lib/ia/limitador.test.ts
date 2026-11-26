import { describe, expect, it } from "vitest";
import { crearLimitador } from "@/lib/ia/limitador";

describe("limitador por clave", () => {
  it("permite 5 y bloquea la 6.ª dentro de la ventana", () => {
    const lim = crearLimitador({ max: 5, ventanaMs: 3_600_000 });
    for (let i = 0; i < 5; i++) expect(lim("1.1.1.1", 1000).ok).toBe(true);
    const r = lim("1.1.1.1", 1000);
    expect(r.ok).toBe(false);
    expect(r.reintentarEnMs).toBeGreaterThan(0);
  });
  it("vuelve a permitir pasada la ventana", () => {
    const lim = crearLimitador({ max: 5, ventanaMs: 3_600_000 });
    for (let i = 0; i < 6; i++) lim("ip", 1000);
    expect(lim("ip", 1000 + 3_600_000 + 1).ok).toBe(true);
  });
  it("cada clave tiene su propio cupo", () => {
    const lim = crearLimitador({ max: 1, ventanaMs: 1000 });
    expect(lim("a", 0).ok).toBe(true);
    expect(lim("b", 0).ok).toBe(true);
    expect(lim("a", 0).ok).toBe(false);
  });
});
