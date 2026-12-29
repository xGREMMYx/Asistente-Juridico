import { z } from "zod";

export const MIN_PREGUNTA = 3;
export const MAX_PREGUNTA = 4_000;
/** Mensajes por conversación (preguntas y respuestas); al llegar se pide abrir una nueva. */
export const MAX_MENSAJES = 100;
export const MAX_TITULO = 120;

const id = z.string().min(1).max(100);

const EsquemaReferencia = z.object({
  n: z.number().int(),
  documentoId: id,
  tipo: z.enum(["jurisprudencia", "normativa"]),
  titulo: z.string(),
  organismo: z.string(),
  identificador: z.string(),
  fecha: z.string(),
  url: z.string(),
  citas: z.array(z.object({ pagina: z.number().int(), extracto: z.string() })),
});

export const EsquemaMensajes = z.array(
  z.object({
    rol: z.enum(["usuario", "asistente"]),
    texto: z.string(),
    fecha: z.string(),
    referencias: z.array(EsquemaReferencia).optional(),
  }),
);

export const SolicitudChat = z
  .object({ conversacionId: id.optional(), pregunta: z.string().trim().min(MIN_PREGUNTA).max(MAX_PREGUNTA) })
  .strict();
export const RenombrarConversacion = z.object({ id, titulo: z.string().trim().min(1).max(MAX_TITULO) }).strict();
export const BorrarConversacion = z.object({ id }).strict();

export function tituloDesde(pregunta: string): string {
  const limpio = pregunta.replace(/\s+/g, " ").trim();
  return limpio.length <= 80 ? limpio : `${limpio.slice(0, 79).trimEnd()}…`;
}
