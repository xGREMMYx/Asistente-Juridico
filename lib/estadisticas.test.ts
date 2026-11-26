import { describe, expect, it } from "vitest";
import { actividadSemanal, kpis, porEstado, porMateria, proximosEventos } from "@/lib/estadisticas";
import type { Actividad, Causa, EstadoCausa, Plazo } from "@/lib/types";

const hoy = new Date(2026, 10, 26); // jueves

let n = 0;
function causa(o: { estado?: EstadoCausa; plazos?: Partial<Plazo>[]; audiencias?: string[]; materia?: Causa["materia"] } = {}): Causa {
  n++;
  return {
    id: `c${n}`,
    caratula: `Causa ${n}`,
    materia: o.materia ?? "Civil",
    tribunal: "T",
    estado: o.estado ?? "activa",
    cliente: "X",
    fechaIngreso: "2026-11-01",
    plazos: (o.plazos ?? []).map((p, i) => ({ id: `p${n}-${i}`, descripcion: "plazo", vence: "2026-11-26", cumplido: false, ...p })),
    audiencias: (o.audiencias ?? []).map((f, i) => ({ id: `a${n}-${i}`, tipo: "Audiencia", fecha: f })),
  };
}
function act(fecha: string, tipo: Actividad["tipo"] = "analisis"): Actividad {
  return { id: fecha + tipo, tipo, materia: "Civil", titulo: "t", fecha, contenido: "x" };
}

describe("kpis", () => {
  it("cuenta plazos de 0 a 7 días, sin cumplidos ni de causas terminadas", () => {
    const k = kpis(
      [
        causa({ plazos: [{ vence: "2026-11-29" }, { vence: "2026-12-04" }, { vence: "2026-11-28", cumplido: true }] }),
        causa({ estado: "terminada", plazos: [{ vence: "2026-11-27" }] }),
      ],
      [],
      hoy,
    );
    expect(k.plazos7d).toBe(1);
  });
  it("marca urgente un plazo a 2 días o vencido", () => {
    expect(kpis([causa({ plazos: [{ vence: "2026-11-28" }] })], [], hoy).plazoUrgente).toBe(true);
    expect(kpis([causa({ plazos: [{ vence: "2026-12-01" }] })], [], hoy).plazoUrgente).toBe(false);
    expect(kpis([causa({ plazos: [{ vence: "2026-11-25" }] })], [], hoy).plazoUrgente).toBe(true);
  });
  it("cuenta audiencias hasta 14 días", () => {
    expect(kpis([causa({ audiencias: ["2026-12-10T09:00", "2026-12-11T09:00"] })], [], hoy).audiencias14d).toBe(1);
  });
  it("cuenta causas activas y actividad del mes", () => {
    const k = kpis(
      [causa(), causa({ estado: "en_espera" }), causa({ estado: "terminada" })],
      [act("2026-11-01T10:00"), act("2026-10-31T10:00")],
      hoy,
    );
    expect(k.causasActivas).toBe(1);
    expect(k.actividadMes).toBe(1);
  });
});

describe("proximosEventos", () => {
  it("pone vencidos primero y luego ordena por fecha", () => {
    const ev = proximosEventos(
      [
        causa({ plazos: [{ vence: "2026-11-30", descripcion: "p+4" }, { vence: "2026-11-27", descripcion: "p+1" }] }),
        causa({ plazos: [{ vence: "2026-11-24", descripcion: "vencido" }], audiencias: ["2026-11-27T08:00"] }),
      ],
      hoy,
    );
    expect(ev.map((e) => e.descripcion)).toEqual(["vencido", "p+1", "Audiencia", "p+4"]);
    expect(ev[0].vencido).toBe(true);
    expect(ev[0].dias).toBe(-2);
  });
  it("respeta el límite y excluye audiencias pasadas", () => {
    const c = causa({ plazos: [1, 2, 3, 4, 5].map((d) => ({ vence: `2026-11-${26 + d}` })), audiencias: ["2026-11-20T10:00"] });
    const ev = proximosEventos([c], hoy, 3);
    expect(ev).toHaveLength(3);
    expect(ev.every((e) => e.tipo === "plazo")).toBe(true);
  });
});

describe("distribuciones", () => {
  it("siempre entrega las 4 materias y 3 estados", () => {
    expect(porMateria([])).toEqual([
      { materia: "Familia", total: 0 },
      { materia: "Laboral", total: 0 },
      { materia: "Civil", total: 0 },
      { materia: "Penal", total: 0 },
    ]);
    expect(porEstado([]).map((e) => e.total)).toEqual([0, 0, 0]);
  });
  it("porMateria excluye terminadas", () => {
    const r = porMateria([causa({ materia: "Penal" }), causa({ materia: "Penal", estado: "terminada" })]);
    expect(r.find((x) => x.materia === "Penal")!.total).toBe(1);
  });
});

describe("actividadSemanal", () => {
  it("entrega 8 semanas de lunes, la última contiene hoy", () => {
    const s = actividadSemanal([act("2026-11-24T10:00", "escrito"), act("2026-10-05T08:00")], hoy);
    expect(s).toHaveLength(8);
    expect(s.at(-1)!.inicio).toBe("2026-11-23");
    expect(s[0].inicio).toBe("2026-10-05");
    expect(s.at(-1)!.escritos).toBe(1);
    expect(s[0].analisis).toBe(1);
    expect(s.at(-1)!.etiqueta).toBe("23/11");
  });
});
