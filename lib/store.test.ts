import { describe, expect, it } from "vitest";
import { crearLexStore } from "@/lib/store";
import { almacenamientoSeguro } from "@/lib/almacenamiento-seguro";
import { MemoriaStorage } from "@/lib/test/memoria-storage";
import { diasHasta, sumarDias } from "@/lib/fechas";
import type { Causa, NuevaCausa } from "@/lib/types";

const hoy = new Date(2026, 10, 26);
const nueva: NuevaCausa = {
  caratula: "Pérez con Soto",
  materia: "Laboral",
  tribunal: "1.º Juzgado de Letras del Trabajo",
  estado: "activa",
  cliente: "Ana Pérez",
  fechaIngreso: "2026-11-20",
};
const proximos = (causas: Causa[], ref: Date) =>
  causas
    .flatMap((c) => c.plazos)
    .filter((p) => !p.cumplido && diasHasta(p.vence, ref) >= 0 && diasHasta(p.vence, ref) <= 7).length;

function nuevoStore(base: Storage = new MemoriaStorage()) {
  return crearLexStore(almacenamientoSeguro(base));
}

describe("store LEX", () => {
  it("carga datos de ejemplo en el primer uso", () => {
    const s = nuevoStore();
    s.getState().prepararAlCargar(hoy);
    expect(s.getState().causas.length).toBeGreaterThan(0);
    expect(s.getState().ejemploIntacto).toBe(true);
  });

  it("regenera el ejemplo intacto relativo a la nueva fecha", () => {
    const base = new MemoriaStorage();
    nuevoStore(base).getState().prepararAlCargar(hoy);
    const despues = sumarDias(hoy, 21);
    const s2 = nuevoStore(base);
    s2.getState().prepararAlCargar(despues);
    expect(proximos(s2.getState().causas, despues)).toBeGreaterThanOrEqual(2);
  });

  it("respeta los datos una vez que el usuario los modifica", () => {
    const base = new MemoriaStorage();
    const s = nuevoStore(base);
    s.getState().prepararAlCargar(hoy);
    const id = s.getState().crearCausa(nueva);
    expect(s.getState().ejemploIntacto).toBe(false);
    const s2 = nuevoStore(base);
    s2.getState().prepararAlCargar(sumarDias(hoy, 21));
    expect(s2.getState().causas.some((c) => c.id === id)).toBe(true);
  });

  it("borrar todo no vuelve a cargar el ejemplo", () => {
    const base = new MemoriaStorage();
    const s = nuevoStore(base);
    s.getState().prepararAlCargar(hoy);
    s.getState().borrarTodo();
    const s2 = nuevoStore(base);
    s2.getState().prepararAlCargar(hoy);
    expect(s2.getState().causas).toHaveLength(0);
    expect(s2.getState().actividad).toHaveLength(0);
  });

  it("restaurar ejemplo vuelve a marcarlo intacto", () => {
    const s = nuevoStore();
    s.getState().borrarTodo();
    s.getState().restaurarEjemplo(hoy);
    expect(s.getState().causas.length).toBeGreaterThan(0);
    expect(s.getState().ejemploIntacto).toBe(true);
  });

  it("guarda como máximo 50 actividades, la más reciente primero", () => {
    const s = nuevoStore();
    s.getState().borrarTodo();
    for (let i = 0; i < 55; i++) {
      s.getState().registrarActividad({ tipo: "analisis", materia: "Civil", titulo: `n${i}`, contenido: "x" });
    }
    expect(s.getState().actividad).toHaveLength(50);
    expect(s.getState().actividad[0].titulo).toBe("n54");
  });

  it("gestiona plazos, audiencias y edición de una causa", () => {
    const s = nuevoStore();
    s.getState().borrarTodo();
    const id = s.getState().crearCausa(nueva);
    s.getState().agregarPlazo(id, { descripcion: "Contestar", vence: "2026-11-29" });
    const plazo = s.getState().causas[0].plazos[0];
    expect(plazo.cumplido).toBe(false);
    s.getState().alternarPlazo(id, plazo.id);
    expect(s.getState().causas[0].plazos[0].cumplido).toBe(true);
    s.getState().eliminarPlazo(id, plazo.id);
    expect(s.getState().causas[0].plazos).toHaveLength(0);
    s.getState().agregarAudiencia(id, { tipo: "Preparatoria", fecha: "2026-12-01T09:00" });
    expect(s.getState().causas[0].audiencias).toHaveLength(1);
    s.getState().eliminarAudiencia(id, s.getState().causas[0].audiencias[0].id);
    expect(s.getState().causas[0].audiencias).toHaveLength(0);
    s.getState().actualizarCausa(id, { estado: "terminada" });
    expect(s.getState().causas[0].estado).toBe("terminada");
    s.getState().eliminarCausa(id);
    expect(s.getState().causas).toHaveLength(0);
  });

  it("sigue funcionando en memoria si localStorage está lleno", () => {
    const lleno = new MemoriaStorage();
    lleno.setItem = () => {
      throw new DOMException("lleno", "QuotaExceededError");
    };
    const s = nuevoStore(lleno);
    s.getState().prepararAlCargar(hoy);
    expect(() => s.getState().crearCausa(nueva)).not.toThrow();
    expect(s.getState().causas.some((c) => c.caratula === "Pérez con Soto")).toBe(true);
  });

  it("descarta un estado guardado que no es JSON", () => {
    const base = new MemoriaStorage();
    base.setItem("lex:v1", "{no es json");
    const s = nuevoStore(base);
    s.getState().prepararAlCargar(hoy);
    expect(s.getState().causas.length).toBeGreaterThan(0);
  });

  it("descarta un estado guardado con forma inválida", () => {
    const base = new MemoriaStorage();
    base.setItem("lex:v1", JSON.stringify({ state: { causas: "x", inicializado: true }, version: 1 }));
    const s = nuevoStore(base);
    s.getState().prepararAlCargar(hoy);
    expect(Array.isArray(s.getState().causas)).toBe(true);
    expect(s.getState().causas.length).toBeGreaterThan(0);
  });

  it("descarta un estado guardado con elementos corruptos dentro de las listas", () => {
    for (const causas of [[{ id: "x", caratula: "a", estado: "activa", materia: "Civil" }], [null], ["texto"]]) {
      const base = new MemoriaStorage();
      base.setItem("lex:v1", JSON.stringify({ state: { causas, actividad: [], ejemploIntacto: false, inicializado: true }, version: 1 }));
      const s = nuevoStore(base);
      s.getState().prepararAlCargar(hoy);
      expect(s.getState().causas.every((c) => Array.isArray(c.plazos) && Array.isArray(c.audiencias))).toBe(true);
      expect(s.getState().causas.length).toBeGreaterThan(0);
    }
  });

  it("descarta actividades guardadas sin contenido", () => {
    const base = new MemoriaStorage();
    base.setItem("lex:v1", JSON.stringify({ state: { causas: [], actividad: [{ id: "a" }], ejemploIntacto: false, inicializado: true }, version: 1 }));
    const s = nuevoStore(base);
    s.getState().prepararAlCargar(hoy);
    expect(s.getState().actividad.every((a) => typeof a.contenido === "string")).toBe(true);
  });

  it("actualiza el contenido de una actividad ya registrada", () => {
    const s = nuevoStore();
    s.getState().borrarTodo();
    const id = s.getState().registrarActividad({ tipo: "escrito", materia: "Civil", titulo: "t", contenido: "original" });
    s.getState().actualizarActividad(id, { contenido: "editado" });
    expect(s.getState().actividad[0].contenido).toBe("editado");
  });
});
