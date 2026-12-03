import { z } from "zod";
import { ESTADOS, MATERIAS, type EstadoCausa, type Materia } from "@/lib/types";

/**
 * Validación de lo que llega a /api/datos. Los límites son holgados (los formularios no tienen tope)
 * pero acotan el tamaño de cada petición; reflejan las mismas reglas que lib/store.ts.
 */

const id = z.string().min(1).max(100);
const corto = z.string().max(2_000);
const materia = z.enum(MATERIAS as [Materia, ...Materia[]]);

export const EsquemaPlazo = z.object({ id, descripcion: corto, vence: z.string().max(40), cumplido: z.boolean() });
export const EsquemaAudiencia = z.object({ id, tipo: corto, fecha: z.string().max(40), tribunal: corto.optional() });

export const EsquemaCausa = z.object({
  id,
  caratula: corto,
  rol: corto.optional(),
  materia,
  tribunal: corto,
  estado: z.enum(ESTADOS as [EstadoCausa, ...EstadoCausa[]]),
  cliente: corto,
  fechaIngreso: z.string().max(40),
  notas: z.string().max(100_000).optional(),
  plazos: z.array(EsquemaPlazo).max(1_000),
  audiencias: z.array(EsquemaAudiencia).max(1_000),
});

export const EsquemaActividad = z.object({
  id,
  tipo: z.enum(["analisis", "escrito"]),
  materia,
  titulo: corto,
  fecha: z.string().max(40),
  causaId: id.optional(),
  modo: z.enum(["ia", "local"]).optional(),
  contenido: z.string().max(500_000),
});

export const MAX_REGISTROS_POR_PETICION = 200;

export const SubirDatos = z
  .object({
    causas: z.array(EsquemaCausa).max(MAX_REGISTROS_POR_PETICION).default([]),
    actividad: z.array(EsquemaActividad).max(MAX_REGISTROS_POR_PETICION).default([]),
  })
  .strict();

export const BorrarDatos = z
  .object({
    causas: z.array(id).max(MAX_REGISTROS_POR_PETICION).default([]),
    actividad: z.array(id).max(MAX_REGISTROS_POR_PETICION).default([]),
  })
  .strict();
