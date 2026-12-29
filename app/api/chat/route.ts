import Anthropic from "@anthropic-ai/sdk";
import { crearConversacion, guardarMensajes, leerConversacion } from "@/lib/chat/conversaciones";
import { MAX_MENSAJES, SolicitudChat, tituloDesde } from "@/lib/chat/esquema";
import type { Conversacion, EventoChat, Mensaje, MotivoChat } from "@/lib/chat/tipos";
import { leerCuerpo, preparar } from "@/lib/datos/contexto";
import { buscarDocumentos } from "@/lib/documentos/biblioteca";
import { responderChat } from "@/lib/ia/chat";
import { MODELO_CLAUDE_POR_DEFECTO } from "@/lib/ia/claude";
import { consumirCuota } from "@/lib/ia/consumo";
import { crearLimitador } from "@/lib/ia/limitador";

/** Varias búsquedas y una respuesta larga pueden tardar. */
export const maxDuration = 180;
/** Queda bajo maxDuration para alcanzar a avisar al cliente. */
const TIEMPO_MAXIMO_MS = 165_000;

/** Freno contra ráfagas; el tope real es la cuota mensual en la base de datos. */
const limitar = crearLimitador({ max: 10, ventanaMs: 60_000 });

const fallo = (status: number, motivo: MotivoChat) => Response.json({ motivo }, { status });

/**
 * POST { conversacionId?, pregunta } → NDJSON de EventoChat.
 * El historial lo lee el servidor (cifrado en la base de datos): el cliente no puede alterarlo.
 */
export async function POST(req: Request) {
  const datos = await leerCuerpo(req, SolicitudChat);
  if (datos instanceof Response) return fallo(400, "invalido");

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return fallo(503, "sin_clave");

  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx.status === 401 ? fallo(401, "sin_sesion") : fallo(503, "sin_clave");
  if (!limitar(ctx.usuarioId).ok) return fallo(429, "limite");

  let previa: Conversacion | null = null;
  if (datos.conversacionId) {
    try {
      previa = await leerConversacion(ctx, datos.conversacionId);
    } catch (e) {
      console.error("No se pudo leer la conversación:", e instanceof Error ? e.message : e);
      return fallo(502, "proveedor");
    }
    if (!previa) return fallo(404, "no_encontrada");
    if (previa.mensajes.length >= MAX_MENSAJES) return fallo(409, "larga");
  }

  const consumo = await consumirCuota(ctx.supabase, ctx.usuarioId);
  if (!consumo.ok) return consumo.motivo === "agotada" ? fallo(429, "cuota_usuario") : fallo(503, "proveedor");

  const pregunta: Mensaje = { rol: "usuario", texto: datos.pregunta, fecha: new Date().toISOString() };
  const mensajes = [...(previa?.mensajes ?? []), pregunta];
  const cancelar = new AbortController();
  const signal = AbortSignal.any([req.signal, cancelar.signal, AbortSignal.timeout(TIEMPO_MAXIMO_MS)]);
  const codificador = new TextEncoder();

  const cuerpo = new ReadableStream<Uint8Array>({
    async start(control) {
      const emitir = (e: EventoChat) => {
        if (!cancelar.signal.aborted) control.enqueue(codificador.encode(`${JSON.stringify(e)}\n`));
      };
      try {
        const { texto, referencias } = await responderChat(mensajes, {
          cliente: new Anthropic({ apiKey, maxRetries: 1 }),
          model: process.env.ANTHROPIC_MODEL || MODELO_CLAUDE_POR_DEFECTO,
          buscar: (consulta, tipo) => buscarDocumentos(ctx.supabase, consulta, tipo),
          emitir,
          signal,
        });
        const fecha = new Date().toISOString();
        const mensaje: Mensaje = { rol: "asistente", texto, fecha, referencias };
        const resumen = { id: previa?.id ?? crypto.randomUUID(), titulo: previa?.titulo ?? tituloDesde(datos.pregunta), fecha };
        let guardada = true;
        try {
          if (previa) await guardarMensajes(ctx, previa.id, [...mensajes, mensaje], fecha);
          else await crearConversacion(ctx, { ...resumen, mensajes: [pregunta, mensaje] });
        } catch (e) {
          // La respuesta ya existe: se entrega igual y se avisa que no quedó en el historial.
          guardada = false;
          console.error("No se pudo guardar la conversación:", e instanceof Error ? e.message : e);
        }
        emitir({ t: "fin", conversacion: resumen, mensaje, guardada });
      } catch (e) {
        // Si lo detuvo el usuario, la IA ya trabajó: no se devuelve la cuota.
        if (!cancelar.signal.aborted && !req.signal.aborted) {
          await consumo.devolver();
          const nombre = e instanceof Error ? e.name : "";
          if (nombre !== "ErrorCuota" && nombre !== "ErrorRechazo") console.error("Error en el chat:", e instanceof Error ? e.message : e);
          emitir({ t: "error", motivo: nombre === "ErrorCuota" ? "cuota" : "proveedor" });
        }
      } finally {
        if (!cancelar.signal.aborted) control.close();
      }
    },
    cancel() {
      cancelar.abort();
    },
  });

  return new Response(cuerpo, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
