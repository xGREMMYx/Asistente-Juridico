import { describe, expect, it } from "vitest";
import { claveAleatoria, ErrorCifrado } from "@/lib/cifrado/aes";
import { cifrarActividad, cifrarCausa, descifrarActividad, descifrarCausa, filaNecesitaCifrado } from "@/lib/datos/filas-cifradas";
import type { Actividad, Causa } from "@/lib/types";

const causa: Causa = {
  id: "c1",
  caratula: "Pérez con Soto",
  rol: "O-123-2026",
  materia: "Laboral",
  tribunal: "1.º Juzgado de Letras del Trabajo de Santiago",
  estado: "activa",
  cliente: "Ana Pérez",
  fechaIngreso: "2026-11-20",
  notas: "RUT 12.345.678-9; despido sin carta",
  plazos: [{ id: "p1", descripcion: "Contestar demanda", vence: "2026-12-10", cumplido: false }],
  audiencias: [{ id: "a1", tipo: "Preparatoria", fecha: "2026-12-15T09:00" }],
};

const actividad: Actividad = {
  id: "x1",
  tipo: "analisis",
  materia: "Familia",
  titulo: "Análisis Familia: madre de Tomás Rojas",
  fecha: "2026-12-01T10:00",
  causaId: "c1",
  modo: "ia",
  contenido: "Informe sobre la pensión de alimentos de Tomás Rojas",
};

describe("filas cifradas", () => {
  it("la fila guardada no contiene ningún dato del cliente en claro", () => {
    const fila = cifrarCausa(claveAleatoria(), "u1", causa);
    const json = JSON.stringify(fila);
    for (const secreto of ["Pérez", "Soto", "O-123", "12.345.678", "Contestar", "Preparatoria"]) expect(json).not.toContain(secreto);
    for (const campo of ["caratula", "rol", "cliente", "notas", "plazos", "audiencias"] as const) expect(fila[campo]).toMatch(/^lx1\./);
    // Lo que sirve para ordenar y no identifica queda en claro.
    expect(fila).toMatchObject({ materia: "Laboral", estado: "activa", fecha_ingreso: "2026-11-20" });
  });

  it("ida y vuelta: causa y actividad quedan iguales", () => {
    const k = claveAleatoria();
    expect(descifrarCausa(k, "u1", cifrarCausa(k, "u1", causa))).toEqual(causa);
    expect(descifrarActividad(k, "u1", cifrarActividad(k, "u1", actividad))).toEqual(actividad);
    const sinOpcionales: Causa = { ...causa, rol: undefined, notas: undefined };
    delete sinOpcionales.rol;
    delete sinOpcionales.notas;
    const fila = cifrarCausa(k, "u1", sinOpcionales);
    expect(fila.rol).toBeNull();
    expect(descifrarCausa(k, "u1", fila)).toEqual(sinOpcionales);
  });

  it("no se puede mover un campo cifrado a la fila de otra causa", () => {
    const k = claveAleatoria();
    const a = cifrarCausa(k, "u1", causa);
    const b = cifrarCausa(k, "u1", { ...causa, id: "c2", cliente: "Otro" });
    expect(() => descifrarCausa(k, "u1", { ...b, cliente: a.cliente })).toThrow(ErrorCifrado);
  });

  it("lee filas anteriores al cifrado (texto y JSON sin cifrar)", () => {
    const legado = {
      id: "c1",
      caratula: "Pérez con Soto",
      rol: null,
      materia: "Laboral" as const,
      tribunal: "T",
      estado: "activa" as const,
      cliente: "Ana",
      fecha_ingreso: "2026-11-20",
      notas: null,
      plazos: JSON.stringify(causa.plazos),
      audiencias: "[]",
    };
    expect(descifrarCausa(claveAleatoria(), "u1", legado)).toMatchObject({ caratula: "Pérez con Soto", plazos: causa.plazos, audiencias: [] });
    expect(filaNecesitaCifrado("causas", legado)).toBe(true);
    expect(filaNecesitaCifrado("causas", cifrarCausa(claveAleatoria(), "u1", causa))).toBe(false);
  });

  it("un JSON de plazos inválido da error claro, no datos corruptos", () => {
    const k = claveAleatoria();
    const fila = { ...cifrarCausa(k, "u1", causa), plazos: '[{"id":1}]' };
    expect(() => descifrarCausa(k, "u1", fila)).toThrow(/plazos/);
  });
});
