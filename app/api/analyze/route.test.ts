import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ARTICULOS } from "@/lib/data/articulos";

const generarInforme = vi.fn();
vi.mock("@/lib/ia/gemini", async (original) => {
  const real = await original<typeof import("@/lib/ia/gemini")>();
  return { ...real, generarInforme };
});

const HECHOS = "Una madre quiere fijar por primera vez una pensión de alimentos.";

async function cargarRuta() {
  vi.resetModules();
  return import("@/app/api/analyze/route");
}

function peticion(body: unknown, ip = "10.0.0.1") {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.9.9.9` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/analyze", () => {
  beforeEach(() => {
    generarInforme.mockReset();
    vi.stubEnv("GEMINI_API_KEY", "clave-de-prueba");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rechaza relatos de más de 4000 caracteres", async () => {
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Familia", hechos: "a".repeat(4001) }));
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "invalido" });
  });

  it("rechaza materias desconocidas y cuerpos que no son JSON", async () => {
    const { POST } = await cargarRuta();
    expect((await POST(peticion({ materia: "Tributario", hechos: HECHOS }))).status).toBe(400);
    expect((await POST(peticion("{roto"))).status).toBe(400);
  });

  it("sin clave responde 503 sin llamar a Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Familia", hechos: HECHOS }));
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "sin_clave" });
    expect(generarInforme).not.toHaveBeenCalled();
  });

  it("con clave devuelve el informe y fuentes solo de la lista oficial", async () => {
    generarInforme.mockResolvedValue("informe");
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Familia", hechos: HECHOS }));
    expect(r.status).toBe(200);
    const data = await r.json();
    expect(data.answer).toBe("informe");
    expect(data.sources).toEqual(ARTICULOS.Familia.map((a) => ({ title: a.cita, url: a.url })));
  });

  it("cuota agotada del proveedor responde 503 con motivo cuota", async () => {
    const { ErrorCuota } = await import("@/lib/ia/gemini");
    generarInforme.mockRejectedValue(new ErrorCuota());
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Civil", hechos: HECHOS }));
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "cuota" });
  });

  it("otro error del proveedor responde 502", async () => {
    generarInforme.mockRejectedValue(new Error("caído"));
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Civil", hechos: HECHOS }));
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "proveedor" });
  });

  it("la 6.ª petición de la misma IP en la hora responde 429", async () => {
    generarInforme.mockResolvedValue("ok");
    const { POST } = await cargarRuta();
    for (let i = 0; i < 5; i++) expect((await POST(peticion({ materia: "Penal", hechos: HECHOS }, "8.8.8.8"))).status).toBe(200);
    const r = await POST(peticion({ materia: "Penal", hechos: HECHOS }, "8.8.8.8"));
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "limite" });
    expect((await POST(peticion({ materia: "Penal", hechos: HECHOS }, "9.9.9.9"))).status).toBe(200);
  });
});
