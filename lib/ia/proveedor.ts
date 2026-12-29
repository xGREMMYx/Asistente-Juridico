/** Prompt ya armado por lib/ia/prompt.ts; cada proveedor lo traduce a su API. */
export interface PromptInforme {
  systemInstruction: string;
  contents: string;
}

export type GenerarInforme = (p: PromptInforme) => Promise<string>;

/** El proveedor alcanzó su límite de uso (HTTP 429). */
export class ErrorCuota extends Error {
  constructor(mensaje = "Cuota del proveedor de IA agotada") {
    super(mensaje);
    this.name = "ErrorCuota";
  }
}

/** El modelo declinó responder; el cliente muestra la pauta local. */
export class ErrorRechazo extends Error {
  constructor(mensaje = "El modelo declinó responder") {
    super(mensaje);
    this.name = "ErrorRechazo";
  }
}

export const AVISO_TRUNCADO = "\n\n(Respuesta truncada por longitud: revisa el caso con más detalle o vuelve a intentarlo.)";

export type NombreProveedor = "claude" | "gemini";

/** Proveedor de IA_PROVEEDOR, para el chat y el analizador. */
export const proveedorElegido = (): NombreProveedor => (process.env.IA_PROVEEDOR?.trim() === "gemini" ? "gemini" : "claude");

/** Lee IA_PROVEEDOR (por defecto claude). Devuelve null si falta la clave del proveedor elegido. */
export async function obtenerProveedor(): Promise<{ nombre: NombreProveedor; generar: GenerarInforme } | null> {
  const nombre = proveedorElegido();
  if (nombre === "claude") {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return null;
    const { generarInformeClaude, MODELO_CLAUDE_POR_DEFECTO } = await import("@/lib/ia/claude");
    const model = process.env.ANTHROPIC_MODEL || MODELO_CLAUDE_POR_DEFECTO;
    return { nombre, generar: (p) => generarInformeClaude(p, { apiKey, model }) };
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const { generarInforme, MODELO_POR_DEFECTO } = await import("@/lib/ia/gemini");
  const model = process.env.GEMINI_MODEL || MODELO_POR_DEFECTO;
  return { nombre, generar: (p) => generarInforme(p, { apiKey, model }) };
}
