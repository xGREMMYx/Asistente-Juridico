import { z } from "zod";
import { ErrorCifrado } from "@/lib/cifrado/aes";
import { cifrarCampo, descifrarCampo, estaCifrado, type ContextoCampo } from "@/lib/cifrado/campos";
import { EsquemaAudiencia, EsquemaPlazo } from "@/lib/datos/esquema";
import { actividadAFila, causaAFila, filaAActividad, filaACausa, type FilaActividad, type FilaCausa } from "@/lib/datos/filas";
import type { Actividad, Causa } from "@/lib/types";

/**
 * Qué se cifra: todo lo que identifica al cliente o describe el caso.
 * Queda en claro lo que no identifica a nadie y sirve para ordenar: materia, estado, tribunal, fechas, tipo.
 */
export const CAMPOS_CIFRADOS = {
  causas: ["caratula", "rol", "cliente", "notas", "plazos", "audiencias"],
  actividad: ["titulo", "contenido"],
} as const;

/** Como en la base de datos: plazos y audiencias se guardan como texto cifrado (JSON adentro). */
export type FilaCausaCifrada = Omit<FilaCausa, "plazos" | "audiencias"> & { plazos: string; audiencias: string };

type Cifrador = (valor: string, campo: string) => string;

const cifradorDe = (clave: Buffer, base: Omit<ContextoCampo, "campo">): Cifrador => (valor, campo) =>
  cifrarCampo(clave, valor, { ...base, campo });
const descifradorDe = (clave: Buffer, base: Omit<ContextoCampo, "campo">): Cifrador => (valor, campo) =>
  descifrarCampo(clave, valor, { ...base, campo });

function leerJson<T>(texto: string, esquema: z.ZodType<T>, campo: string): T {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    throw new ErrorCifrado(`El campo ${campo} no contiene JSON válido.`);
  }
  const r = esquema.safeParse(crudo);
  if (!r.success) throw new ErrorCifrado(`El campo ${campo} tiene un formato inesperado.`);
  return r.data;
}

export function cifrarCausa(clave: Buffer, usuarioId: string, c: Causa): FilaCausaCifrada {
  const f = causaAFila(c);
  const cif = cifradorDe(clave, { usuarioId, tabla: "causas", id: c.id });
  return {
    ...f,
    caratula: cif(f.caratula, "caratula"),
    rol: f.rol === null ? null : cif(f.rol, "rol"),
    cliente: cif(f.cliente, "cliente"),
    notas: f.notas === null ? null : cif(f.notas, "notas"),
    plazos: cif(JSON.stringify(f.plazos), "plazos"),
    audiencias: cif(JSON.stringify(f.audiencias), "audiencias"),
  };
}

export function descifrarCausa(clave: Buffer, usuarioId: string, f: FilaCausaCifrada): Causa {
  const des = descifradorDe(clave, { usuarioId, tabla: "causas", id: f.id });
  return filaACausa({
    ...f,
    caratula: des(f.caratula, "caratula"),
    rol: f.rol === null ? null : des(f.rol, "rol"),
    cliente: des(f.cliente, "cliente"),
    notas: f.notas === null ? null : des(f.notas, "notas"),
    plazos: leerJson(des(f.plazos, "plazos"), z.array(EsquemaPlazo), "plazos"),
    audiencias: leerJson(des(f.audiencias, "audiencias"), z.array(EsquemaAudiencia), "audiencias"),
  });
}

export function cifrarActividad(clave: Buffer, usuarioId: string, a: Actividad): FilaActividad {
  const f = actividadAFila(a);
  const cif = cifradorDe(clave, { usuarioId, tabla: "actividad", id: a.id });
  return { ...f, titulo: cif(f.titulo, "titulo"), contenido: cif(f.contenido, "contenido") };
}

export function descifrarActividad(clave: Buffer, usuarioId: string, f: FilaActividad): Actividad {
  const des = descifradorDe(clave, { usuarioId, tabla: "actividad", id: f.id });
  return filaAActividad({ ...f, titulo: des(f.titulo, "titulo"), contenido: des(f.contenido, "contenido") });
}

/** Si a la fila le queda algún campo sensible sin cifrar (datos anteriores a la migración 0002). */
export function filaNecesitaCifrado(tabla: keyof typeof CAMPOS_CIFRADOS, fila: object): boolean {
  return CAMPOS_CIFRADOS[tabla].some((campo) => {
    const v = (fila as Record<string, unknown>)[campo];
    return v !== null && v !== undefined && !(typeof v === "string" && estaCifrado(v));
  });
}
