import type { Mensaje, Referencia } from "@/lib/chat/tipos";
import type { OpcionesRespuesta } from "@/lib/ia/chat-comun";
import { proveedorElegido } from "@/lib/ia/proveedor";

export type Responder = (mensajes: Mensaje[], o: OpcionesRespuesta) => Promise<{ texto: string; referencias: Referencia[] }>;

/** Según IA_PROVEEDOR, igual que el analizador. Devuelve null si falta la clave del proveedor elegido. */
export async function obtenerResponder(): Promise<Responder | null> {
  if (proveedorElegido() === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    const [{ GoogleGenAI }, { responderChatGemini }, { MODELO_POR_DEFECTO }] = await Promise.all([
      import("@google/genai"),
      import("@/lib/ia/chat-gemini"),
      import("@/lib/ia/gemini"),
    ]);
    const cliente = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || MODELO_POR_DEFECTO;
    return (mensajes, o) => responderChatGemini(mensajes, { ...o, cliente, model });
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  const [{ default: Anthropic }, { responderChat }, { MODELO_CLAUDE_POR_DEFECTO }] = await Promise.all([
    import("@anthropic-ai/sdk"),
    import("@/lib/ia/chat"),
    import("@/lib/ia/claude"),
  ]);
  const cliente = new Anthropic({ apiKey, maxRetries: 1 });
  const model = process.env.ANTHROPIC_MODEL || MODELO_CLAUDE_POR_DEFECTO;
  return (mensajes, o) => responderChat(mensajes, { ...o, cliente, model });
}
