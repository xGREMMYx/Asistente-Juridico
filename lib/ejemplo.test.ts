import { describe, expect, it } from "vitest";
import { crearEjemplo } from "@/lib/ejemplo";
import { diasHasta } from "@/lib/fechas";
import { ESTADOS, MATERIAS } from "@/lib/types";

const hoy = new Date(2026, 10, 26);
const enRango = (d: number, min: number, max: number) => d >= min && d <= max;

describe("datos de ejemplo", () => {
  const { causas, actividad } = crearEjemplo(hoy);
  const vigentes = causas.filter((c) => c.estado !== "terminada");
  const plazosAbiertos = vigentes.flatMap((c) => c.plazos.filter((p) => !p.cumplido));

  it("tiene entre 10 y 12 causas con todas las materias y estados", () => {
    expect(causas.length).toBeGreaterThanOrEqual(10);
    expect(causas.length).toBeLessThanOrEqual(12);
    expect(new Set(causas.map((c) => c.materia))).toEqual(new Set(MATERIAS));
    expect(new Set(causas.map((c) => c.estado))).toEqual(new Set(ESTADOS));
  });

  it("marca cada causa como ejemplo", () => {
    for (const c of causas) {
      expect(c.id.startsWith("ej-")).toBe(true);
      expect(c.caratula.endsWith(" (Ejemplo)")).toBe(true);
    }
  });

  it("incluye un plazo vencido, plazos próximos y audiencias próximas", () => {
    expect(plazosAbiertos.some((p) => diasHasta(p.vence, hoy) < 0)).toBe(true);
    expect(plazosAbiertos.filter((p) => enRango(diasHasta(p.vence, hoy), 0, 7)).length).toBeGreaterThanOrEqual(2);
    const audiencias = vigentes.flatMap((c) => c.audiencias);
    expect(audiencias.filter((a) => enRango(diasHasta(a.fecha, hoy), 0, 14)).length).toBeGreaterThanOrEqual(2);
  });

  it("incluye 12 a 18 actividades de las últimas 8 semanas, una de hoy", () => {
    expect(actividad.length).toBeGreaterThanOrEqual(12);
    expect(actividad.length).toBeLessThanOrEqual(18);
    for (const a of actividad) {
      expect(enRango(diasHasta(a.fecha, hoy), -55, 0)).toBe(true);
      expect(a.contenido.length).toBeGreaterThan(0);
    }
    expect(actividad.some((a) => diasHasta(a.fecha, hoy) === 0)).toBe(true);
  });

  it("es determinista para la misma fecha", () => {
    expect(crearEjemplo(hoy)).toEqual(crearEjemplo(hoy));
  });
});
