import { describe, expect, it } from "vitest";
import { eventosPorDia, semanasDelMes } from "@/lib/calendario";
import { aFechaISO } from "@/lib/fechas";
import type { Causa } from "@/lib/types";

const causa = (c: Partial<Causa>): Causa => ({
  id: "c1",
  caratula: "Pérez con Soto",
  materia: "Civil",
  tribunal: "T",
  estado: "activa",
  cliente: "Ana",
  fechaIngreso: "2026-01-01",
  plazos: [],
  audiencias: [],
  ...c,
});

describe("semanasDelMes", () => {
  it("cubre el mes con semanas de lunes a domingo", () => {
    const dic = semanasDelMes(2026, 11);
    expect(dic).toHaveLength(5);
    expect(aFechaISO(dic[0][0])).toBe("2026-11-30");
    expect(aFechaISO(dic[4][6])).toBe("2027-01-03");
  });
  it("maneja febrero exacto, seis semanas y meses desbordados", () => {
    expect(semanasDelMes(2027, 1)).toHaveLength(4);
    expect(semanasDelMes(2026, 7)).toHaveLength(6);
    expect(aFechaISO(semanasDelMes(2026, 12)[0][4])).toBe("2027-01-01");
  });
  it("no repite ni salta días con el cambio de hora de Chile", () => {
    for (const mes of [3, 8]) {
      const dias = semanasDelMes(2026, mes).flat().map(aFechaISO);
      expect(new Set(dias).size).toBe(dias.length);
    }
  });
});

describe("eventosPorDia", () => {
  it("agrupa por día, con plazos antes que audiencias, e incluye cumplidos", () => {
    const dias = eventosPorDia([
      causa({
        plazos: [{ id: "p", descripcion: "Contestar", vence: "2026-12-10", cumplido: true }],
        audiencias: [
          { id: "a2", tipo: "Juicio", fecha: "2026-12-10T12:00" },
          { id: "a1", tipo: "Preparatoria", fecha: "2026-12-10T09:00" },
        ],
      }),
    ]);
    expect(dias.get("2026-12-10")?.map((e) => e.id)).toEqual(["p", "a1", "a2"]);
    expect(dias.get("2026-12-10")?.[0].cumplido).toBe(true);
  });
  it("omite causas terminadas y fechas inválidas", () => {
    const plazos = [{ id: "p", descripcion: "x", vence: "2026-12-10", cumplido: false }];
    expect(eventosPorDia([causa({ estado: "terminada", plazos })]).size).toBe(0);
    expect(eventosPorDia([causa({ plazos: [{ ...plazos[0], vence: "" }] })]).size).toBe(0);
  });
});
