import { GoogleGenAI } from "@google/genai";

export const MODELO_POR_DEFECTO = "gemini-3.8-flash";

export class ErrorCuota extends Error {
  constructor(mensaje = "Cuota de Gemini agotada") {
    super(mensaje);
    this.name = "ErrorCuota";
  }
}

export async function generarInforme(
  p: { systemInstruction: string; contents: string },
  o: { apiKey: string; model: string },
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: o.apiKey });
  try {
    const respuesta = await ai.models.generateContent({
      model: o.model,
      contents: p.contents,
      config: { systemInstruction: p.systemInstruction, maxOutputTokens: 2048, temperature: 0.2 },
    });
    const texto = respuesta.text?.trim();
    if (!texto) throw new Error("Respuesta vacía de Gemini");
    return texto;
  } catch (e) {
    if (typeof e === "object" && e !== null && "status" in e && (e as { status: unknown }).status === 429) {
      throw new ErrorCuota();
    }
    throw e;
  }
}
