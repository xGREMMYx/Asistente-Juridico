import { ErrorCifrado } from "@/lib/cifrado/aes";
import { cifrarCampo, descifrarCampo, estaCifrado } from "@/lib/cifrado/campos";
import { EsquemaMensajes } from "@/lib/chat/esquema";
import type { Conversacion, Mensaje, ResumenConversacion } from "@/lib/chat/tipos";
import type { Contexto } from "@/lib/datos/contexto";

/** Acceso a la tabla `conversaciones`: aquí se cifra al escribir y se descifra al leer. */

const TABLA = "conversaciones";
const MAX_HISTORIAL = 500;

type Campo = "titulo" | "mensajes";

const cifrar = (ctx: Contexto, id: string, campo: Campo, valor: string) =>
  cifrarCampo(ctx.clave, valor, { usuarioId: ctx.usuarioId, tabla: TABLA, id, campo });

function descifrar(ctx: Contexto, id: string, campo: Campo, valor: string): string {
  // Esta tabla nació cifrada: a diferencia de las causas, un valor en claro no es un dato antiguo.
  if (!estaCifrado(valor)) throw new ErrorCifrado(`El campo ${campo} no está cifrado.`);
  return descifrarCampo(ctx.clave, valor, { usuarioId: ctx.usuarioId, tabla: TABLA, id, campo });
}

function exigir(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function listarConversaciones(ctx: Contexto): Promise<ResumenConversacion[]> {
  const { data, error } = await ctx.supabase
    .from(TABLA)
    .select("id, titulo, fecha")
    .eq("user_id", ctx.usuarioId)
    .order("fecha", { ascending: false })
    .limit(MAX_HISTORIAL);
  exigir(error);
  return (data as ResumenConversacion[]).map((f) => ({ id: f.id, titulo: descifrar(ctx, f.id, "titulo", f.titulo), fecha: f.fecha }));
}

export async function leerConversacion(ctx: Contexto, id: string): Promise<Conversacion | null> {
  const { data, error } = await ctx.supabase
    .from(TABLA)
    .select("id, titulo, mensajes, fecha")
    .eq("user_id", ctx.usuarioId)
    .eq("id", id)
    .maybeSingle();
  exigir(error);
  if (!data) return null;
  const f = data as { titulo: string; mensajes: string; fecha: string };
  const mensajes: Mensaje[] = EsquemaMensajes.parse(JSON.parse(descifrar(ctx, id, "mensajes", f.mensajes)));
  return { id, titulo: descifrar(ctx, id, "titulo", f.titulo), fecha: f.fecha, mensajes };
}

export async function crearConversacion(ctx: Contexto, c: Conversacion): Promise<void> {
  const { error } = await ctx.supabase.from(TABLA).insert({
    user_id: ctx.usuarioId,
    id: c.id,
    titulo: cifrar(ctx, c.id, "titulo", c.titulo),
    mensajes: cifrar(ctx, c.id, "mensajes", JSON.stringify(c.mensajes)),
    fecha: c.fecha,
  });
  exigir(error);
}

/** Usa update: no toca el título (pudo renombrarse mientras la IA respondía) ni revive una conversación borrada. */
export async function guardarMensajes(ctx: Contexto, id: string, mensajes: Mensaje[], fecha: string): Promise<void> {
  const { error } = await ctx.supabase
    .from(TABLA)
    .update({ mensajes: cifrar(ctx, id, "mensajes", JSON.stringify(mensajes)), fecha })
    .eq("user_id", ctx.usuarioId)
    .eq("id", id);
  exigir(error);
}

export async function renombrarConversacion(ctx: Contexto, id: string, titulo: string): Promise<void> {
  const { error } = await ctx.supabase
    .from(TABLA)
    .update({ titulo: cifrar(ctx, id, "titulo", titulo) })
    .eq("user_id", ctx.usuarioId)
    .eq("id", id);
  exigir(error);
}

export async function borrarConversacion(ctx: Contexto, id: string): Promise<void> {
  const { error } = await ctx.supabase.from(TABLA).delete().eq("user_id", ctx.usuarioId).eq("id", id);
  exigir(error);
}
