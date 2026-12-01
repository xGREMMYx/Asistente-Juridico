import { describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { generarInformeClaude } from "@/lib/ia/claude";
import { AVISO_TRUNCADO, ErrorCuota, ErrorRechazo } from "@/lib/ia/proveedor";

const prompt = { systemInstruction: "sistema", contents: "relato" };

function clienteFalso(implementacion: () => Promise<unknown>) {
  const create = vi.fn(implementacion);
  return { cliente: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

const respuesta = (stop_reason: string, texto = "informe") => ({
  stop_reason,
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text: texto },
  ],
});

describe("generarInformeClaude", () => {
  it("devuelve solo el texto y pide esfuerzo medio con respaldo ante rechazos", async () => {
    const { cliente, create } = clienteFalso(async () => respuesta("end_turn"));
    expect(await generarInformeClaude(prompt, { apiKey: "k", model: "claude-opus-5-5", cliente })).toBe("informe");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-opus-5-5",
        system: "sistema",
        messages: [{ role: "user", content: "relato" }],
        output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      }),
    );
  });

  it("avisa si la respuesta se truncó", async () => {
    const { cliente } = clienteFalso(async () => respuesta("max_tokens"));
    expect(await generarInformeClaude(prompt, { apiKey: "k", model: "m", cliente })).toBe(`informe${AVISO_TRUNCADO}`);
  });

  it("un rechazo se convierte en ErrorRechazo", async () => {
    const { cliente } = clienteFalso(async () => respuesta("refusal", ""));
    await expect(generarInformeClaude(prompt, { apiKey: "k", model: "m", cliente })).rejects.toBeInstanceOf(ErrorRechazo);
  });

  it("una respuesta sin texto es un error", async () => {
    const { cliente } = clienteFalso(async () => respuesta("end_turn", "  "));
    await expect(generarInformeClaude(prompt, { apiKey: "k", model: "m", cliente })).rejects.toThrow("vacía");
  });

  it("un 429 se convierte en ErrorCuota", async () => {
    const { cliente } = clienteFalso(async () => {
      throw new Anthropic.RateLimitError(429, { type: "error" }, "rate limited", new Headers());
    });
    await expect(generarInformeClaude(prompt, { apiKey: "k", model: "m", cliente })).rejects.toBeInstanceOf(ErrorCuota);
  });
});
