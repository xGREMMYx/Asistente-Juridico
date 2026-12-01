import { describe, expect, it } from "vitest";
import {
  CLAVE_SESION,
  claveCuenta,
  crearLexStore,
  datosDemoImportables,
  entrarCuenta,
  salirCuenta,
} from "@/lib/store";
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

describe("store LEX · modo cuenta", () => {
  function conCuenta(base = new MemoriaStorage()) {
    const storage = almacenamientoSeguro(base);
    const s = crearLexStore(storage);
    s.getState().prepararAlCargar(hoy);
    entrarCuenta(s, storage, "u1");
    return { s, storage, base };
  }

  it("al entrar parte vacía, sin mezclar los datos de la demo", () => {
    const { s } = conCuenta();
    expect(s.getState().modo).toBe("cuenta");
    expect(s.getState().causas).toHaveLength(0);
    expect(s.getState().inicializado).toBe(true);
  });

  it("no toca la demo guardada al entrar", () => {
    const { base } = conCuenta();
    const demo = JSON.parse(base.getItem("lex:v1")!).state;
    expect(demo.causas.length).toBeGreaterThan(0);
    expect(base.getItem(CLAVE_SESION)).toBe("u1");
  });

  it("encola cada cambio y fusiona los del mismo registro", () => {
    const { s } = conCuenta();
    const id = s.getState().crearCausa(nueva);
    s.getState().agregarPlazo(id, { descripcion: "Contestar", vence: "2026-11-29" });
    const aid = s.getState().registrarActividad({ tipo: "escrito", materia: "Civil", titulo: "t", contenido: "x" });
    const p = s.getState().pendientes;
    expect(Object.keys(p).sort()).toEqual([`actividad:${aid}`, `causas:${id}`]);
    s.getState().eliminarCausa(id);
    expect(s.getState().pendientes[`causas:${id}`].op).toBe("delete");
  });

  it("confirmar no borra un cambio hecho mientras se enviaba", () => {
    const { s } = conCuenta();
    const id = s.getState().crearCausa(nueva);
    const enviado = s.getState().pendientes[`causas:${id}`];
    s.getState().actualizarCausa(id, { estado: "terminada" });
    s.getState().confirmarPendientes([enviado]);
    expect(s.getState().pendientes[`causas:${id}`]).toBeDefined();
    s.getState().confirmarPendientes([s.getState().pendientes[`causas:${id}`]]);
    expect(s.getState().pendientes).toEqual({});
  });

  it("no reemplaza con datos del servidor si hay cambios sin enviar", () => {
    const { s } = conCuenta();
    s.getState().crearCausa(nueva);
    expect(s.getState().reemplazarDesdeServidor({ causas: [], actividad: [] })).toBe(false);
    expect(s.getState().causas).toHaveLength(1);
  });

  it("ignora el ejemplo y el borrado total (son de la demo)", () => {
    const { s } = conCuenta();
    s.getState().crearCausa(nueva);
    s.getState().restaurarEjemplo(hoy);
    s.getState().borrarTodo();
    s.getState().prepararAlCargar(hoy);
    expect(s.getState().causas).toHaveLength(1);
  });

  it("reabre la caché de la cuenta, con su cola, en una nueva instancia", () => {
    const { s, base } = conCuenta();
    const id = s.getState().crearCausa(nueva);
    const s2 = crearLexStore(almacenamientoSeguro(base), "u1");
    expect(s2.getState().modo).toBe("cuenta");
    expect(s2.getState().causas[0].id).toBe(id);
    expect(s2.getState().pendientes[`causas:${id}`]).toBeDefined();
  });

  it("al salir borra la caché de la cuenta y vuelve a la demo", () => {
    const { s, storage, base } = conCuenta();
    s.getState().crearCausa(nueva);
    salirCuenta(s, storage);
    expect(base.getItem(claveCuenta("u1"))).toBeNull();
    expect(base.getItem(CLAVE_SESION)).toBeNull();
    expect(s.getState().modo).toBe("demo");
    expect(s.getState().causas.some((c) => c.caratula === "Pérez con Soto")).toBe(false);
    expect(s.getState().causas.length).toBeGreaterThan(0);
  });

  it("ofrece importar solo datos propios de la demo", () => {
    const base = new MemoriaStorage();
    const storage = almacenamientoSeguro(base);
    const demo = crearLexStore(storage);
    demo.getState().prepararAlCargar(hoy);
    expect(datosDemoImportables(storage)).toBeNull();
    demo.getState().crearCausa(nueva);
    const importables = datosDemoImportables(storage);
    expect(importables?.causas.some((c) => c.caratula === "Pérez con Soto")).toBe(true);

    entrarCuenta(demo, storage, "u1");
    demo.getState().importarDatos(importables!);
    expect(demo.getState().causas.length).toBe(importables!.causas.length);
    expect(Object.keys(demo.getState().pendientes)).toHaveLength(importables!.causas.length + importables!.actividad.length);
  });
});
