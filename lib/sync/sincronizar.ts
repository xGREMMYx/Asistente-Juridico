import type { StoreApi } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DatosServidor, LexState, Pendiente } from "@/lib/store";
import { MAX_ACTIVIDAD } from "@/lib/store";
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

interface FilaCausa {
  id: string;
  caratula: string;
  rol: string | null;
  materia: Causa["materia"];
  tribunal: string;
  estado: Causa["estado"];
  cliente: string;
  fecha_ingreso: string;
  notas: string | null;
  plazos: Causa["plazos"];
  audiencias: Causa["audiencias"];
}

interface FilaActividad {
  id: string;
  tipo: Actividad["tipo"];
  materia: Actividad["materia"];
  titulo: string;
  fecha: string;
  causa_id: string | null;
  modo: Actividad["modo"] | null;
  contenido: string;
}

export function causaAFila(c: Causa): FilaCausa {
  return {
    id: c.id,
    caratula: c.caratula,
    rol: c.rol ?? null,
    materia: c.materia,
    tribunal: c.tribunal,
    estado: c.estado,
    cliente: c.cliente,
    fecha_ingreso: c.fechaIngreso,
    notas: c.notas ?? null,
    plazos: c.plazos,
    audiencias: c.audiencias,
  };
}

export function filaACausa(f: FilaCausa): Causa {
  return {
    id: f.id,
    caratula: f.caratula,
    ...(f.rol ? { rol: f.rol } : {}),
    materia: f.materia,
    tribunal: f.tribunal,
    estado: f.estado,
    cliente: f.cliente,
    fechaIngreso: f.fecha_ingreso,
    ...(f.notas ? { notas: f.notas } : {}),
    plazos: f.plazos ?? [],
    audiencias: f.audiencias ?? [],
  };
}

export function actividadAFila(a: Actividad): FilaActividad {
  return {
    id: a.id,
    tipo: a.tipo,
    materia: a.materia,
    titulo: a.titulo,
    fecha: a.fecha,
    causa_id: a.causaId ?? null,
    modo: a.modo ?? null,
    contenido: a.contenido,
  };
}

export function filaAActividad(f: FilaActividad): Actividad {
  return {
    id: f.id,
    tipo: f.tipo,
    materia: f.materia,
    titulo: f.titulo,
    fecha: f.fecha,
    ...(f.causa_id ? { causaId: f.causa_id } : {}),
    ...(f.modo ? { modo: f.modo } : {}),
    contenido: f.contenido,
  };
}

const COLUMNAS_CAUSA = "id, caratula, rol, materia, tribunal, estado, cliente, fecha_ingreso, notas, plazos, audiencias";
const COLUMNAS_ACTIVIDAD = "id, tipo, materia, titulo, fecha, causa_id, modo, contenido";

/**
 * `user_id` va explícito para que el upsert resuelva conflictos por (user_id, id);
 * RLS rechaza cualquier valor distinto del usuario con sesión.
 */
export function remotoSupabase(supabase: SupabaseClient, usuarioId: string): RemotoLex {
  const conUsuario = <T>(f: T) => ({ ...f, user_id: usuarioId });
  const verificar = ({ error }: { error: unknown }) => {
    if (error) throw error;
  };
  return {
    async subirCausas(causas) {
      verificar(await supabase.from("causas").upsert(causas.map((c) => conUsuario(causaAFila(c))), { onConflict: "user_id,id" }));
    },
    async borrarCausas(ids) {
      verificar(await supabase.from("causas").delete().in("id", ids));
    },
    async subirActividad(actividad) {
      verificar(await supabase.from("actividad").upsert(actividad.map((a) => conUsuario(actividadAFila(a))), { onConflict: "user_id,id" }));
    },
    async borrarActividad(ids) {
      verificar(await supabase.from("actividad").delete().in("id", ids));
    },
    async descargar() {
      const [causas, actividad] = await Promise.all([
        supabase.from("causas").select(COLUMNAS_CAUSA).order("created_at", { ascending: false }),
        supabase.from("actividad").select(COLUMNAS_ACTIVIDAD).order("fecha", { ascending: false }).limit(MAX_ACTIVIDAD),
      ]);
      verificar(causas);
      verificar(actividad);
      return {
        causas: (causas.data as FilaCausa[]).map(filaACausa),
        actividad: (actividad.data as FilaActividad[]).map(filaAActividad),
      };
    },
  };
}
