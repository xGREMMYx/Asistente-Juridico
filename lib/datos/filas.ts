import type { Actividad, Causa } from "@/lib/types";

/** Filas de Supabase (snake_case) ⇄ tipos de la app. Sin cifrar: el cifrado lo agrega lib/datos/filas-cifradas.ts. */

export interface FilaCausa {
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

export interface FilaActividad {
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
