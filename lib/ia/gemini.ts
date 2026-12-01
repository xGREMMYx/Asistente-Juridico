import { GoogleGenAI } from "@google/genai";
import { AVISO_TRUNCADO, ErrorCuota, type PromptInforme } from "@/lib/ia/proveedor";

export { ErrorCuota };

export const MODELO_POR_DEFECTO = "gemini-3.8-flash";

export async function generarInforme(
  p: PromptInforme,
  o: { apiKey: string; model: string },
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: o.apiKey });
  try {
    const respuesta = await ai.models.generateContent({
      model: o.model,
      contents: p.contents,
      // Margen amplio: en modelos con razonamiento los tokens de "thinking" cuentan contra este límite.
      config: { systemInstruction: p.systemInstruction, maxOutputTokens: 8192, temperature: 0.2 },
    });
    const texto = respuesta.text?.trim();
    if (!texto) throw new Error("Respuesta vacía de Gemini");
    if (respuesta.candidates?.[0]?.finishReason === "MAX_TOKENS") {
      return `${texto}${AVISO_TRUNCADO}`;
    }
    return texto;
  } catch (e) {
    if (typeof e === "object" && e !== null && "status" in e && (e as { status: unknown }).status === 429) {
      throw new ErrorCuota();
    }
    throw e;
  }
}
