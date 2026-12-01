import Anthropic from "@anthropic-ai/sdk";
import { AVISO_TRUNCADO, ErrorCuota, ErrorRechazo, type PromptInforme } from "@/lib/ia/proveedor";

export const MODELO_CLAUDE_POR_DEFECTO = "claude-opus-5-5";

/** Debe quedar bajo el maxDuration de la ruta (90 s). */
const TIEMPO_MAXIMO_MS = 80_000;

export async function generarInformeClaude(
  p: PromptInforme,
  o: { apiKey: string; model: string; cliente?: Anthropic },
): Promise<string> {
  const cliente = o.cliente ?? new Anthropic({ apiKey: o.apiKey, timeout: TIEMPO_MAXIMO_MS, maxRetries: 1 });
  try {
    const respuesta = await cliente.beta.messages.create({
      model: o.model,
      max_tokens: 16000,
      system: p.systemInstruction,
      messages: [{ role: "user", content: p.contents }],
      // Pauta breve y acotada: esfuerzo medio basta y controla el costo.
      output_config: { effort: "medium" },
      // Si el modelo declina por un falso positivo de seguridad, la API reintenta con otro modelo adecuado.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (respuesta.stop_reason === "refusal") throw new ErrorRechazo();
    const texto = respuesta.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    if (!texto) throw new Error("Respuesta vacía de Claude");
    return respuesta.stop_reason === "max_tokens" ? `${texto}${AVISO_TRUNCADO}` : texto;
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new ErrorCuota();
    throw e;
  }
}
