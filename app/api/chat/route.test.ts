import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Conversacion, EventoChat } from "@/lib/chat/tipos";
import { supabaseFalso } from "@/lib/test/supabase-falso";

const { autenticar, responderChat, rpcAdmin } = vi.hoisted(() => ({ autenticar: vi.fn(), responderChat: vi.fn(), rpcAdmin: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({ autenticar, supabaseAdmin: () => ({ rpc: rpcAdmin }) }));
vi.mock("@/lib/ia/chat", () => ({ responderChat }));

async function cargar() {
  vi.resetModules();
  const [chat, conversaciones] = await Promise.all([import("@/app/api/chat/route"), import("@/app/api/conversaciones/route")]);
  return { ...conversaciones, POST: chat.POST };
}

const pedir = (metodo: string, cuerpo?: unknown, consulta = "") =>
  new Request(`http://localhost/api/x${consulta}`, { method: metodo, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });

const eventos = async (r: Response) =>
  (await r.text())
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as EventoChat);

function conUsuario(id = "u1", db = supabaseFalso(), uso: number = 1) {
  const rpc = vi.fn(async () => ({ data: uso, error: null }));
  autenticar.mockResolvedValue({ ok: true, usuario: { id }, supabase: Object.assign(db.cliente, { rpc }) });
  return db;
}

async function iniciar(POST: (r: Request) => Promise<Response>, pregunta = "Consulta de Ana Pérez") {
  const fin = (await eventos(await POST(pedir("POST", { pregunta })))).at(-1)!;
  if (fin.t !== "fin") throw new Error("sin fin");
  return fin;
}

describe("chat e historial", () => {
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    vi.stubEnv("CIFRADO_PROVEEDOR", "");
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", randomBytes(32).toString("base64"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpcAdmin.mockReset().mockResolvedValue({ error: null });
    responderChat.mockReset().mockImplementation(async (_m, o) => {
      o.emitir({ t: "texto", v: "Respuesta" });
      return { texto: "Respuesta", referencias: [] };
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("responde, guarda cifrado y permite releer la conversación", async () => {
    const db = conUsuario();
    const { POST, GET } = await cargar();
    const lista = await eventos(await POST(pedir("POST", { pregunta: "Consulta de Ana Pérez" })));
    expect(lista[0]).toEqual({ t: "texto", v: "Respuesta" });
    expect(lista[1]).toMatchObject({ t: "fin", guardada: true, conversacion: { titulo: "Consulta de Ana Pérez" } });
    expect(JSON.stringify(db.tablas("conversaciones"))).not.toContain("Ana Pérez");

    const { conversaciones } = await (await GET(pedir("GET"))).json();
    expect(conversaciones).toHaveLength(1);
    const completa = (await (await GET(pedir("GET", undefined, `?id=${conversaciones[0].id}`))).json()) as Conversacion;
    expect(completa.mensajes.map((m) => [m.rol, m.texto])).toEqual([
      ["usuario", "Consulta de Ana Pérez"],
      ["asistente", "Respuesta"],
    ]);
  });

  it("continúa una conversación con su historial y conserva el título renombrado", async () => {
    conUsuario();
    const { POST, GET, PATCH } = await cargar();
    const { id } = (await iniciar(POST)).conversacion;
    expect((await PATCH(pedir("PATCH", { id, titulo: "Despido" }))).status).toBe(204);
    await (await POST(pedir("POST", { conversacionId: id, pregunta: "¿Y la prueba?" }))).text();
    expect(responderChat.mock.calls[1][0]).toHaveLength(3);
    const c = (await (await GET(pedir("GET", undefined, `?id=${id}`))).json()) as Conversacion;
    expect(c.titulo).toBe("Despido");
    expect(c.mensajes).toHaveLength(4);
  });

  it("otro usuario no puede leer, continuar, renombrar ni borrar la conversación", async () => {
    const db = conUsuario("u1");
    const { POST, GET, PATCH, DELETE } = await cargar();
    const { id } = (await iniciar(POST)).conversacion;
    const antes = JSON.stringify(db.tablas("conversaciones"));
    conUsuario("u2", db);
    expect((await GET(pedir("GET", undefined, `?id=${id}`))).status).toBe(404);
    expect((await POST(pedir("POST", { conversacionId: id, pregunta: "hola" }))).status).toBe(404);
    await PATCH(pedir("PATCH", { id, titulo: "x" }));
    await DELETE(pedir("DELETE", { id }));
    expect(JSON.stringify(db.tablas("conversaciones"))).toBe(antes);
    // Aunque copiara la fila a su cuenta, no puede descifrarla.
    db.tablas("conversaciones").push({ ...db.tablas("conversaciones")[0], user_id: "u2" });
    expect((await GET(pedir("GET", undefined, `?id=${id}`))).status).toBe(502);
  });

  it("borra la conversación propia", async () => {
    const db = conUsuario();
    const { POST, DELETE } = await cargar();
    const { id } = (await iniciar(POST)).conversacion;
    expect((await DELETE(pedir("DELETE", { id }))).status).toBe(204);
    expect(db.tablas("conversaciones")).toHaveLength(0);
  });

  it("si la IA falla, avisa, devuelve la cuota y no guarda nada", async () => {
    const db = conUsuario("u9");
    responderChat.mockRejectedValue(new Error("caída"));
    const { POST } = await cargar();
    expect(await eventos(await POST(pedir("POST", { pregunta: "hola" })))).toEqual([{ t: "error", motivo: "proveedor" }]);
    expect(rpcAdmin).toHaveBeenCalledWith("devolver_cuota_ia", { uid: "u9" });
    expect(db.tablas("conversaciones")).toHaveLength(0);
  });

  it("rechaza sin llamar a la IA cuando corresponde", async () => {
    const { POST } = await cargar();
    const caso = async (cuerpo: unknown) => {
      const r = await POST(pedir("POST", cuerpo));
      return [r.status, (await r.json()).motivo];
    };
    conUsuario();
    expect(await caso({ pregunta: "a" })).toEqual([400, "invalido"]);
    expect(await caso({ pregunta: "a".repeat(4001) })).toEqual([400, "invalido"]);
    conUsuario("u1", supabaseFalso(), -1);
    expect(await caso({ pregunta: "hola" })).toEqual([429, "cuota_usuario"]);
    autenticar.mockResolvedValue({ ok: false, motivo: "sin_sesion" });
    expect(await caso({ pregunta: "hola" })).toEqual([401, "sin_sesion"]);
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await caso({ pregunta: "hola" })).toEqual([503, "sin_clave"]);
    expect(responderChat).not.toHaveBeenCalled();
  });
});
