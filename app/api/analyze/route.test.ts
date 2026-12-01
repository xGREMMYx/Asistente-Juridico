import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ARTICULOS } from "@/lib/data/articulos";
import { ErrorCuota, ErrorRechazo } from "@/lib/ia/proveedor";

const { generar, obtenerProveedor, autenticar, rpcAdmin } = vi.hoisted(() => ({
  generar: vi.fn(),
  obtenerProveedor: vi.fn(),
  autenticar: vi.fn(),
  rpcAdmin: vi.fn(),
}));

vi.mock("@/lib/ia/proveedor", async (original) => {
  const real = await original<typeof import("@/lib/ia/proveedor")>();
  return { ...real, obtenerProveedor };
});

vi.mock("@/lib/supabase/servidor", () => ({
  autenticar,
  supabaseAdmin: () => ({ rpc: rpcAdmin }),
}));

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

/** Simula un usuario con sesión; `uso` es lo que devuelve consumir_cuota_ia. */
function conUsuario(uso: number | { error: string }, id = "u1") {
  const rpc = vi.fn(async () => (typeof uso === "number" ? { data: uso, error: null } : { data: null, error: { message: uso.error } }));
  autenticar.mockResolvedValue({ ok: true, usuario: { id }, supabase: { rpc } });
  return rpc;
}

describe("POST /api/analyze", () => {
  beforeEach(() => {
    generar.mockReset();
    rpcAdmin.mockReset().mockResolvedValue({ error: null });
    obtenerProveedor.mockReset().mockResolvedValue({ nombre: "claude", generar });
    // Por defecto, instalación sin Supabase (demo pública).
    autenticar.mockReset().mockResolvedValue({ ok: false, motivo: "sin_configurar" });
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

  it("sin proveedor configurado responde 503 sin llamar a la IA", async () => {
    obtenerProveedor.mockResolvedValue(null);
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Familia", hechos: HECHOS }));
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "sin_clave" });
    expect(generar).not.toHaveBeenCalled();
  });

  it("devuelve el informe y fuentes solo de la lista oficial", async () => {
    generar.mockResolvedValue("informe");
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Familia", hechos: HECHOS }));
    expect(r.status).toBe(200);
    const data = await r.json();
    expect(data.answer).toBe("informe");
    expect(data.sources).toEqual(ARTICULOS.Familia.map((a) => ({ title: a.cita, url: a.url })));
  });

  it("cuota agotada del proveedor responde 503 con motivo cuota", async () => {
    generar.mockRejectedValue(new ErrorCuota());
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Civil", hechos: HECHOS }));
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "cuota" });
  });

  it("un rechazo del modelo cae a la pauta local", async () => {
    generar.mockRejectedValue(new ErrorRechazo());
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Civil", hechos: HECHOS }));
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "proveedor" });
  });

  it("otro error del proveedor responde 502", async () => {
    generar.mockRejectedValue(new Error("caído"));
    const { POST } = await cargarRuta();
    const r = await POST(peticion({ materia: "Civil", hechos: HECHOS }));
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "proveedor" });
  });

  it("sin cuentas, la 6.ª petición de la misma IP en la hora responde 429", async () => {
    generar.mockResolvedValue("ok");
    const { POST } = await cargarRuta();
    for (let i = 0; i < 5; i++) expect((await POST(peticion({ materia: "Penal", hechos: HECHOS }, "8.8.8.8"))).status).toBe(200);
    const r = await POST(peticion({ materia: "Penal", hechos: HECHOS }, "8.8.8.8"));
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ fallback: true, motivo: "limite" });
    expect((await POST(peticion({ materia: "Penal", hechos: HECHOS }, "9.9.9.9"))).status).toBe(200);
  });

  describe("con cuentas (Supabase configurado)", () => {
    it("sin sesión responde 401 sin llamar a la IA", async () => {
      autenticar.mockResolvedValue({ ok: false, motivo: "sin_sesion" });
      const { POST } = await cargarRuta();
      const r = await POST(peticion({ materia: "Familia", hechos: HECHOS }));
      expect(r.status).toBe(401);
      expect(await r.json()).toMatchObject({ fallback: true, motivo: "sin_sesion" });
      expect(generar).not.toHaveBeenCalled();
    });

    it("consume la cuota con el límite configurado y responde", async () => {
      vi.stubEnv("IA_CUOTA_MENSUAL", "12");
      const rpc = conUsuario(3);
      generar.mockResolvedValue("informe");
      const { POST } = await cargarRuta();
      const r = await POST(peticion({ materia: "Laboral", hechos: HECHOS }));
      expect(r.status).toBe(200);
      expect(rpc).toHaveBeenCalledWith("consumir_cuota_ia", { limite: 12 });
      expect(rpcAdmin).not.toHaveBeenCalled();
    });

    it("cuota mensual agotada responde 429 sin llamar a la IA", async () => {
      conUsuario(-1);
      const { POST } = await cargarRuta();
      const r = await POST(peticion({ materia: "Laboral", hechos: HECHOS }));
      expect(r.status).toBe(429);
      expect(await r.json()).toMatchObject({ fallback: true, motivo: "cuota_usuario" });
      expect(generar).not.toHaveBeenCalled();
    });

    it("si la IA falla devuelve la cuota consumida", async () => {
      conUsuario(1, "u9");
      generar.mockRejectedValue(new Error("caído"));
      const { POST } = await cargarRuta();
      expect((await POST(peticion({ materia: "Laboral", hechos: HECHOS }))).status).toBe(502);
      expect(rpcAdmin).toHaveBeenCalledWith("devolver_cuota_ia", { uid: "u9" });
    });

    it("si no puede verificar la cuota no llama a la IA", async () => {
      conUsuario({ error: "caída" });
      const { POST } = await cargarRuta();
      expect((await POST(peticion({ materia: "Laboral", hechos: HECHOS }))).status).toBe(503);
      expect(generar).not.toHaveBeenCalled();
    });

    it("frena ráfagas de un mismo usuario", async () => {
      conUsuario(1);
      generar.mockResolvedValue("ok");
      const { POST } = await cargarRuta();
      for (let i = 0; i < 5; i++) expect((await POST(peticion({ materia: "Penal", hechos: HECHOS }))).status).toBe(200);
      const r = await POST(peticion({ materia: "Penal", hechos: HECHOS }));
      expect(r.status).toBe(429);
      expect(await r.json()).toMatchObject({ motivo: "limite" });
    });
  });
});
