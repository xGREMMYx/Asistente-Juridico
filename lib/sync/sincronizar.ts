import type { StoreApi } from "zustand";
import type { DatosServidor, LexState, Pendiente } from "@/lib/store";
import type { Actividad, Causa } from "@/lib/types";

/** Operaciones contra el servidor; se inyectan para poder probar la sincronización sin red. */
export interface RemotoLex {
  subirCausas(causas: Causa[]): Promise<void>;
  borrarCausas(ids: string[]): Promise<void>;
  subirActividad(actividad: Actividad[]): Promise<void>;
  borrarActividad(ids: string[]): Promise<void>;
  descargar(): Promise<DatosServidor>;
}

export type ResultadoSync = { ok: true; descargado: boolean } | { ok: false; error: unknown };

/**
 * Envía la cola de cambios y, si no quedó nada pendiente, reemplaza la caché con lo del servidor.
 * Ante un error de red deja la cola intacta para el próximo intento: no se pierde ningún cambio.
 */
export async function sincronizar(store: StoreApi<LexState>, remoto: RemotoLex): Promise<ResultadoSync> {
  const inicio = store.getState();
  if (inicio.modo !== "cuenta") return { ok: true, descargado: false };
  const enviados = Object.values(inicio.pendientes);

  try {
    if (enviados.length > 0) {
      const de = (tabla: Pendiente["tabla"], op: Pendiente["op"]) =>
        enviados.filter((p) => p.tabla === tabla && p.op === op).map((p) => p.id);
      // Se sube el estado actual del registro (incluye ediciones posteriores a la marca: no hacen daño).
      const causas = inicio.causas.filter((c) => de("causas", "upsert").includes(c.id));
      const actividad = inicio.actividad.filter((a) => de("actividad", "upsert").includes(a.id));
      if (causas.length) await remoto.subirCausas(causas);
      if (actividad.length) await remoto.subirActividad(actividad);
      if (de("causas", "delete").length) await remoto.borrarCausas(de("causas", "delete"));
      if (de("actividad", "delete").length) await remoto.borrarActividad(de("actividad", "delete"));
      store.getState().confirmarPendientes(enviados);
    }

    if (Object.keys(store.getState().pendientes).length > 0) return { ok: true, descargado: false };
    const datos = await remoto.descargar();
    // Si el usuario editó algo durante la descarga, reemplazar lo perdería: queda para la próxima vuelta.
    return { ok: true, descargado: store.getState().reemplazarDesdeServidor(datos) };
  } catch (error) {
    return { ok: false, error };
  }
}
