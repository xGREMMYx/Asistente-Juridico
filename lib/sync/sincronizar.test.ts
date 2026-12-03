import { describe, expect, it, vi } from "vitest";
import { crearLexStore, entrarCuenta } from "@/lib/store";
import { almacenamientoSeguro } from "@/lib/almacenamiento-seguro";
import { MemoriaStorage } from "@/lib/test/memoria-storage";
import { sincronizar, type RemotoLex } from "@/lib/sync/sincronizar";
import { actividadAFila, causaAFila, filaAActividad, filaACausa } from "@/lib/datos/filas";
import type { Actividad, Causa, NuevaCausa } from "@/lib/types";

const nueva: NuevaCausa = {
  caratula: "Pérez con Soto",
  materia: "Laboral",
  tribunal: "1.º Juzgado de Letras del Trabajo",
  estado: "activa",
  cliente: "Ana Pérez",
  fechaIngreso: "2026-11-20",
};

function storeCuenta() {
  const storage = almacenamientoSeguro(new MemoriaStorage());
  const s = crearLexStore(storage);
  entrarCuenta(s, storage, "u1");
  return s;
}

/** Servidor en memoria con el mismo contrato que Supabase. */
function servidorFalso(inicial: { causas?: Causa[]; actividad?: Actividad[] } = {}) {
  const causas = new Map((inicial.causas ?? []).map((c) => [c.id, c]));
  const actividad = new Map((inicial.actividad ?? []).map((a) => [a.id, a]));
  const remoto: RemotoLex = {
    subirCausas: vi.fn(async (cs: Causa[]) => cs.forEach((c) => causas.set(c.id, structuredClone(c)))),
    borrarCausas: vi.fn(async (ids: string[]) => ids.forEach((id) => causas.delete(id))),
    subirActividad: vi.fn(async (as: Actividad[]) => as.forEach((a) => actividad.set(a.id, structuredClone(a)))),
    borrarActividad: vi.fn(async (ids: string[]) => ids.forEach((id) => actividad.delete(id))),
    descargar: vi.fn(async () => ({ causas: [...causas.values()], actividad: [...actividad.values()] })),
  };
  return { remoto, causas, actividad };
}

describe("sincronizar", () => {
  it("sube los cambios, vacía la cola y descarga", async () => {
    const s = storeCuenta();
    const id = s.getState().crearCausa(nueva);
    s.getState().registrarActividad({ tipo: "escrito", materia: "Laboral", titulo: "t", contenido: "x" });
    const { remoto, causas, actividad } = servidorFalso();

    const r = await sincronizar(s, remoto);
    expect(r).toEqual({ ok: true, descargado: true });
    expect(causas.get(id)?.caratula).toBe("Pérez con Soto");
    expect(actividad.size).toBe(1);
    expect(s.getState().pendientes).toEqual({});
  });

  it("propaga los borrados", async () => {
    const s = storeCuenta();
    const id = s.getState().crearCausa(nueva);
    const srv = servidorFalso();
    await sincronizar(s, srv.remoto);
    s.getState().eliminarCausa(id);
    await sincronizar(s, srv.remoto);
    expect(srv.causas.has(id)).toBe(false);
    expect(srv.remoto.borrarCausas).toHaveBeenCalledWith([id]);
  });

  it("trae lo creado en otro dispositivo", async () => {
    const s = storeCuenta();
    const otra: Causa = { ...nueva, id: "remota", plazos: [], audiencias: [] };
    await sincronizar(s, servidorFalso({ causas: [otra] }).remoto);
    expect(s.getState().causas.map((c) => c.id)).toEqual(["remota"]);
  });

  it("si falla la red conserva la cola y no descarga", async () => {
    const s = storeCuenta();
    const id = s.getState().crearCausa(nueva);
    const { remoto } = servidorFalso();
    remoto.subirCausas = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const r = await sincronizar(s, remoto);
    expect(r.ok).toBe(false);
    expect(s.getState().pendientes[`causas:${id}`]).toBeDefined();
    expect(s.getState().causas).toHaveLength(1);
    expect(remoto.descargar).not.toHaveBeenCalled();
  });

  it("no pisa un cambio hecho durante la descarga", async () => {
    const s = storeCuenta();
    const { remoto } = servidorFalso();
    remoto.descargar = vi.fn(async () => {
      s.getState().crearCausa(nueva); // el usuario edita mientras llega la respuesta
      return { causas: [], actividad: [] };
    });
    const r = await sincronizar(s, remoto);
    expect(r).toEqual({ ok: true, descargado: false });
    expect(s.getState().causas).toHaveLength(1);
  });

  it("en modo demo no hace nada", async () => {
    const s = crearLexStore(almacenamientoSeguro(new MemoriaStorage()));
    const { remoto } = servidorFalso();
    expect(await sincronizar(s, remoto)).toEqual({ ok: true, descargado: false });
    expect(remoto.descargar).not.toHaveBeenCalled();
  });
});

describe("mapeo de filas", () => {
  it("causa ida y vuelta sin perder campos", () => {
    const c: Causa = {
      ...nueva,
      id: "c1",
      rol: "C-1-2026",
      notas: "n",
      plazos: [{ id: "p", descripcion: "d", vence: "2026-12-01", cumplido: false }],
      audiencias: [{ id: "a", tipo: "t", fecha: "2026-12-02T09:00" }],
    };
    expect(filaACausa(causaAFila(c))).toEqual(c);
    const sinOpcionales: Causa = { ...nueva, id: "c2", plazos: [], audiencias: [] };
    expect(filaACausa(causaAFila(sinOpcionales))).toEqual(sinOpcionales);
  });

  it("actividad ida y vuelta sin perder campos", () => {
    const a: Actividad = { id: "a1", tipo: "analisis", materia: "Civil", titulo: "t", fecha: "2026-12-01T10:00", causaId: "c1", modo: "ia", contenido: "x" };
    expect(filaAActividad(actividadAFila(a))).toEqual(a);
  });
});
