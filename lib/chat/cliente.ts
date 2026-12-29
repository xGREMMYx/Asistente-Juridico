import type { Conversacion, EventoChat, MotivoChat, ResumenConversacion } from "@/lib/chat/tipos";
import { tokenDeAcceso } from "@/lib/supabase/cliente";

/** Llamadas del navegador a las rutas del chat. */

export const MENSAJE_CHAT: Record<MotivoChat, string> = {
  sin_clave: "El chat con IA no está configurado en este servidor.",
  cuota: "El servicio de IA alcanzó su límite de uso por ahora. Inténtalo más tarde.",
  limite: "Hiciste muchas preguntas seguidas; espera un momento.",
  proveedor: "No se pudo completar la respuesta. Inténtalo de nuevo.",
  red: "Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.",
  invalido: "La pregunta debe tener entre 3 y 4000 caracteres.",
  sin_sesion: "Tu sesión terminó. Ingresa de nuevo para usar el chat.",
  cuota_usuario: "Usaste todas las consultas con IA de este mes.",
  no_encontrada: "Esta conversación ya no existe.",
  larga: "Esta conversación llegó a su límite. Inicia una nueva para seguir.",
};

export class ErrorChat extends Error {
  constructor(readonly motivo: MotivoChat) {
    super(MENSAJE_CHAT[motivo]);
    this.name = "ErrorChat";
  }
}

export interface Dependencias {
  pedir?: typeof fetch;
  obtenerToken?: () => Promise<string | null>;
}

async function llamar(ruta: string, init: RequestInit, { pedir = fetch, obtenerToken = tokenDeAcceso }: Dependencias): Promise<Response> {
  let r: Response;
  try {
    const token = await obtenerToken();
    r = await pedir(ruta, {
      ...init,
      cache: "no-store",
      headers: { ...(init.body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new ErrorChat("red");
  }
  if (r.ok) return r;
  const cuerpo = (await r.json().catch(() => null)) as { motivo?: string } | null;
  if (cuerpo?.motivo && cuerpo.motivo in MENSAJE_CHAT) throw new ErrorChat(cuerpo.motivo as MotivoChat);
  throw new ErrorChat(r.status === 401 ? "sin_sesion" : r.status === 404 ? "no_encontrada" : "proveedor");
}

/** Envía la pregunta y entrega los eventos a medida que llegan. Termina en «fin» o lanza ErrorChat. */
export async function* preguntar(
  cuerpo: { pregunta: string; conversacionId?: string },
  signal: AbortSignal,
  dep: Dependencias = {},
): AsyncGenerator<Exclude<EventoChat, { t: "error" }>> {
  const r = await llamar("/api/chat", { method: "POST", body: JSON.stringify(cuerpo), signal }, dep);
  if (!r.body) throw new ErrorChat("proveedor");
  const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let pendiente = "";
  try {
    for (;;) {
      const { done, value } = await lector.read().catch((e: unknown) => {
        if (signal.aborted) throw e;
        throw new ErrorChat("red");
      });
      if (done) break;
      const lineas = (pendiente + value).split("\n");
      pendiente = lineas.pop()!;
      for (const linea of lineas) {
        if (!linea) continue;
        const evento = JSON.parse(linea) as EventoChat;
        if (evento.t === "error") throw new ErrorChat(evento.motivo);
        yield evento;
        if (evento.t === "fin") return;
      }
    }
    // Se cortó sin «fin»: la respuesta quedó incompleta.
    throw new ErrorChat("proveedor");
  } finally {
    lector.cancel().catch(() => {});
  }
}

export async function listar(dep: Dependencias = {}): Promise<ResumenConversacion[]> {
  const r = await llamar("/api/conversaciones", {}, dep);
  return ((await r.json()) as { conversaciones: ResumenConversacion[] }).conversaciones;
}

export async function obtener(id: string, dep: Dependencias = {}): Promise<Conversacion> {
  return (await llamar(`/api/conversaciones?id=${encodeURIComponent(id)}`, {}, dep)).json();
}

export async function renombrar(id: string, titulo: string, dep: Dependencias = {}): Promise<void> {
  await llamar("/api/conversaciones", { method: "PATCH", body: JSON.stringify({ id, titulo }) }, dep);
}

export async function borrar(id: string, dep: Dependencias = {}): Promise<void> {
  await llamar("/api/conversaciones", { method: "DELETE", body: JSON.stringify({ id }) }, dep);
}

export async function enlacesDocumento(id: string, dep: Dependencias = {}): Promise<{ ver: string; descargar: string }> {
  return (await llamar(`/api/documentos/${encodeURIComponent(id)}`, {}, dep)).json();
}

/** Para exportar la cuenta: todas las conversaciones completas. */
export async function descargarConversaciones(dep: Dependencias = {}): Promise<Conversacion[]> {
  const salida: Conversacion[] = [];
  for (const { id } of await listar(dep)) salida.push(await obtener(id, dep));
  return salida;
}
