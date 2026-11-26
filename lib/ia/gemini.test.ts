import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { ErrorCuota, generarInforme } from "@/lib/ia/gemini";

const prompt = { systemInstruction: "s", contents: "c" };
const opciones = { apiKey: "k", model: "m" };

describe("generarInforme", () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it("devuelve el texto del modelo y le pasa la instrucción de sistema", async () => {
    generateContent.mockResolvedValue({ text: "  informe  " });
    await expect(generarInforme(prompt, opciones)).resolves.toBe("informe");
    expect(generateContent.mock.calls[0][0]).toMatchObject({ model: "m", contents: "c", config: { systemInstruction: "s" } });
  });

  it("traduce un 429 del proveedor a ErrorCuota", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("quota"), { status: 429 }));
    await expect(generarInforme(prompt, opciones)).rejects.toBeInstanceOf(ErrorCuota);
  });

  it("falla si la respuesta viene vacía", async () => {
    generateContent.mockResolvedValue({ text: "" });
    await expect(generarInforme(prompt, opciones)).rejects.toThrow("vacía");
  });

  it("deja margen de salida para modelos con razonamiento", async () => {
    generateContent.mockResolvedValue({ text: "ok" });
    await generarInforme(prompt, opciones);
    expect(generateContent.mock.calls[0][0].config.maxOutputTokens).toBeGreaterThanOrEqual(8192);
  });

  it("avisa cuando la respuesta se cortó por el límite de tokens", async () => {
    generateContent.mockResolvedValue({ text: "informe parcial", candidates: [{ finishReason: "MAX_TOKENS" }] });
    const texto = await generarInforme(prompt, opciones);
    expect(texto).toContain("informe parcial");
    expect(texto).toContain("(Respuesta truncada");
  });
});
