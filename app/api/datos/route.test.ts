import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseFalso } from "@/lib/test/supabase-falso";
import type { Actividad, Causa } from "@/lib/types";

const { autenticar } = vi.hoisted(() => ({ autenticar: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({ autenticar }));

const causa: Causa = {
  id: "c1",
  caratula: "Pérez con Soto",
  materia: "Laboral",
  tribunal: "1.º Juzgado de Letras del Trabajo",
  estado: "activa",
  cliente: "Ana Pérez",
  fechaIngreso: "2026-11-20",
  notas: "Despido sin carta",
  plazos: [{ id: "p1", descripcion: "Contestar", vence: "2026-12-10", cumplido: false }],
  audiencias: [],
};
const actividad: Actividad = { id: "x1", tipo: "escrito", materia: "Laboral", titulo: "Demanda de Ana Pérez", fecha: "2026-12-01T10:00", contenido: "Texto" };

async function cargarRuta() {
  vi.resetModules();
  return import("@/app/api/datos/route");
}

function peticion(metodo: string, cuerpo?: unknown, consulta = "") {
  return new Request(`http://localhost/api/datos${consulta}`, {
    method: metodo,
    headers: { "content-type": "application/json", authorization: "Bearer t" },
    body: cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
}

function conUsuario(id = "u1", db = supabaseFalso()) {
  autenticar.mockResolvedValue({ ok: true, usuario: { id }, supabase: db.cliente });
  return db;
}

describe("/api/datos", () => {
  beforeEach(() => {
    autenticar.mockReset();
    vi.stubEnv("CIFRADO_PROVEEDOR", "");
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", randomBytes(32).toString("base64"));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("guarda cifrado en Supabase y devuelve descifrado", async () => {
    const db = conUsuario();
    const { PUT, GET } = await cargarRuta();
    expect((await PUT(peticion("PUT", { causas: [causa], actividad: [actividad] }))).status).toBe(204);

    const guardado = JSON.stringify([db.tablas("causas"), db.tablas("actividad")]);
    expect(guardado).not.toContain("Ana Pérez");
    expect(guardado).not.toContain("Pérez con Soto");
    expect(db.tablas("causas")[0]).toMatchObject({ user_id: "u1", materia: "Laboral" });
    expect(db.tablas("claves_usuario")).toHaveLength(1);

    const r = await GET(peticion("GET"));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ causas: [causa], actividad: [actividad] });
  });

  it("borra solo los ids del usuario", async () => {
    const db = conUsuario();
    const { PUT, DELETE } = await cargarRuta();
    await PUT(peticion("PUT", { causas: [causa, { ...causa, id: "c2" }] }));
    db.tablas("causas").push({ user_id: "otro", id: "c1", caratula: "ajena" });
    expect((await DELETE(peticion("DELETE", { causas: ["c1"] }))).status).toBe(204);
    expect(db.tablas("causas").map((f) => `${f.user_id}/${f.id}`)).toEqual(["u1/c2", "otro/c1"]);
  });

  it("limita la actividad descargada con ?limite", async () => {
    conUsuario();
    const { PUT, GET } = await cargarRuta();
    await PUT(peticion("PUT", { actividad: [actividad, { ...actividad, id: "x2", fecha: "2026-12-02T10:00" }] }));
    const r = await GET(peticion("GET", undefined, "?limite=1"));
    expect((await r.json()).actividad.map((a: Actividad) => a.id)).toEqual(["x2"]);
  });

  it("sin clave maestra responde 503 y no escribe nada", async () => {
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", "");
    const db = conUsuario();
    const { PUT } = await cargarRuta();
    expect((await PUT(peticion("PUT", { causas: [causa] }))).status).toBe(503);
    expect(db.tablas("causas")).toHaveLength(0);
  });

  it("con una clave maestra mal formada responde 503", async () => {
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", "corta");
    conUsuario();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await cargarRuta();
    expect((await GET(peticion("GET"))).status).toBe(503);
  });

  it("sin sesión 401; sin Supabase 503", async () => {
    const { GET } = await cargarRuta();
    autenticar.mockResolvedValue({ ok: false, motivo: "sin_sesion" });
    expect((await GET(peticion("GET"))).status).toBe(401);
    autenticar.mockResolvedValue({ ok: false, motivo: "sin_configurar" });
    expect((await GET(peticion("GET"))).status).toBe(503);
  });

  it("rechaza datos inválidos o campos desconocidos", async () => {
    conUsuario();
    const { PUT } = await cargarRuta();
    expect((await PUT(peticion("PUT", "{no json"))).status).toBe(400);
    expect((await PUT(peticion("PUT", { causas: [{ ...causa, materia: "Tributario" }] }))).status).toBe(400);
    expect((await PUT(peticion("PUT", { usuarios: [] }))).status).toBe(400);
  });

  it("si un dato fue alterado, falla completo (500) en vez de entregar basura", async () => {
    const db = conUsuario();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { PUT, GET } = await cargarRuta();
    await PUT(peticion("PUT", { causas: [causa, { ...causa, id: "c2", cliente: "Otro" }] }));
    const [a, b] = db.tablas("causas");
    b.cliente = a.cliente; // copia el cliente cifrado de c1 en c2
    expect((await GET(peticion("GET"))).status).toBe(500);
  });

  it("un usuario no puede leer los datos de otro aunque copie las filas", async () => {
    const db = conUsuario("u1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { PUT, GET } = await cargarRuta();
    await PUT(peticion("PUT", { causas: [causa] }));
    db.tablas("causas").push({ ...db.tablas("causas")[0], user_id: "u2" });
    conUsuario("u2", db);
    expect((await GET(peticion("GET"))).status).toBe(500);
  });
});
