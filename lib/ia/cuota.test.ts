import { afterEach, describe, expect, it, vi } from "vitest";
import { cuotaMensual, mesActual } from "@/lib/ia/cuota";

describe("cuota de IA", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("usa 100 por defecto y respeta un valor válido", () => {
    expect(cuotaMensual()).toBe(100);
    vi.stubEnv("IA_CUOTA_MENSUAL", "12");
    expect(cuotaMensual()).toBe(12);
    vi.stubEnv("IA_CUOTA_MENSUAL", "0");
    expect(cuotaMensual()).toBe(0);
  });

  it("ignora valores inválidos", () => {
    for (const v of ["-1", "abc", "2.5"]) {
      vi.stubEnv("IA_CUOTA_MENSUAL", v);
      expect(cuotaMensual()).toBe(100);
    }
  });

  it("calcula el mes en hora de Chile", () => {
    // 1 de diciembre 02:00 UTC = 30 de noviembre en Santiago (UTC-3 en verano).
    expect(mesActual(new Date("2026-12-01T02:00:00Z"))).toBe("2026-11");
    expect(mesActual(new Date("2026-12-01T05:00:00Z"))).toBe("2026-12");
  });
});
