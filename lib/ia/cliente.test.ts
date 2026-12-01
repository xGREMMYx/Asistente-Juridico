import { afterEach, describe, expect, it, vi } from "vitest";
import { MENSAJE_FALLBACK, solicitarAnalisis } from "@/lib/ia/cliente";

const HECHOS = "Una madre quiere fijar por primera vez una pensión de alimentos.";
const respuesta = (status: number, body: unknown) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("solicitarAnalisis", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sin conexión devuelve 'red' sin llamar a la API", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const f = vi.fn();
    await expect(solicitarAnalisis("Familia", HECHOS, f)).resolves.toEqual({ ok: false, motivo: "red" });
    expect(f).not.toHaveBeenCalled();
  });

  it("propaga el motivo del respaldo del servidor", async () => {
    const f = vi.fn().mockResolvedValue(respuesta(503, { error: "x", fallback: true, motivo: "sin_clave" }));
    await expect(solicitarAnalisis("Familia", HECHOS, f)).resolves.toEqual({ ok: false, motivo: "sin_clave" });
    expect(f).toHaveBeenCalledWith("/api/analyze", expect.objectContaining({ method: "POST" }));
  });

  it("un fallo de red es 'red' y una respuesta no JSON es 'proveedor'", async () => {
    await expect(solicitarAnalisis("Civil", HECHOS, vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))).resolves.toEqual({ ok: false, motivo: "red" });
    await expect(solicitarAnalisis("Civil", HECHOS, vi.fn().mockResolvedValue(respuesta(405, "<html>")))).resolves.toEqual({ ok: false, motivo: "proveedor" });
  });

  it("devuelve informe y fuentes cuando la IA responde", async () => {
    const f = vi.fn().mockResolvedValue(respuesta(200, { answer: "informe", sources: [{ title: "a", url: "https://x" }] }));
    await expect(solicitarAnalisis("Penal", HECHOS, f)).resolves.toEqual({ ok: true, answer: "informe", sources: [{ title: "a", url: "https://x" }] });
  });

  it("tiene un mensaje para cada motivo", () => {
    expect(MENSAJE_FALLBACK.sin_clave).toBe("IA no configurada en esta demo; se muestra la pauta local.");
    expect(Object.keys(MENSAJE_FALLBACK).sort()).toEqual([
      "cuota",
      "cuota_usuario",
      "invalido",
      "limite",
      "proveedor",
      "red",
      "sin_clave",
      "sin_sesion",
    ]);
  });

  it("envía el token de la sesión si existe", async () => {
    const f = vi.fn().mockResolvedValue(respuesta(429, { fallback: true, motivo: "cuota_usuario" }));
    await expect(solicitarAnalisis("Civil", HECHOS, f, async () => "tok")).resolves.toEqual({ ok: false, motivo: "cuota_usuario" });
    expect(f.mock.calls[0][1].headers).toMatchObject({ authorization: "Bearer tok" });
    await solicitarAnalisis("Civil", HECHOS, f, async () => null);
    expect(f.mock.calls[1][1].headers).not.toHaveProperty("authorization");
  });

  it("corta la espera con un timeout y lo trata como fallo del proveedor", async () => {
    const f = vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    await expect(solicitarAnalisis("Civil", HECHOS, f)).resolves.toEqual({ ok: false, motivo: "proveedor" });
    expect(f.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});
