import { borrarConversacion, leerConversacion, listarConversaciones, renombrarConversacion } from "@/lib/chat/conversaciones";
import { BorrarConversacion, RenombrarConversacion } from "@/lib/chat/esquema";
import { error, leerCuerpo, preparar } from "@/lib/datos/contexto";

/**
 * Historial del chat (cifrado en la base de datos).
 *   GET            lista { id, titulo, fecha }
 *   GET    ?id=X   conversación completa
 *   PATCH  { id, titulo }
 *   DELETE { id }
 */

async function intentar(accion: () => Promise<Response>): Promise<Response> {
  try {
    return await accion();
  } catch (e) {
    console.error("Error en conversaciones:", e instanceof Error ? e.message : e);
    return error(502, "No se pudo completar la operación.");
  }
}

export async function GET(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const id = new URL(req.url).searchParams.get("id");
  return intentar(async () => {
    if (!id) return Response.json({ conversaciones: await listarConversaciones(ctx) });
    const conversacion = await leerConversacion(ctx, id);
    return conversacion ? Response.json(conversacion) : error(404, "Conversación no encontrada.");
  });
}

export async function PATCH(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const datos = await leerCuerpo(req, RenombrarConversacion);
  if (datos instanceof Response) return datos;
  return intentar(async () => {
    await renombrarConversacion(ctx, datos.id, datos.titulo);
    return new Response(null, { status: 204 });
  });
}

export async function DELETE(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const datos = await leerCuerpo(req, BorrarConversacion);
  if (datos instanceof Response) return datos;
  return intentar(async () => {
    await borrarConversacion(ctx, datos.id);
    return new Response(null, { status: 204 });
  });
}
