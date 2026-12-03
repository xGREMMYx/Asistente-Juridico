import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseFalso } from "@/lib/test/supabase-falso";
import { crearGestorClaves } from "@/lib/cifrado/gestor";
import { crearAlmacenClaves } from "@/lib/cifrado/claves-usuario";
import { descifrarActividad, descifrarCausa, filaNecesitaCifrado } from "@/lib/datos/filas-cifradas";

const { db } = vi.hoisted(() => ({ db: { actual: null as ReturnType<typeof import("@/lib/test/supabase-falso").supabaseFalso> | null } }));
vi.mock("./comun", async (original) => {
  const real = await original<typeof import("./comun")>();
  return { ...real, clienteAdmin: () => db.actual!.cliente };
});

const legado = () => ({
  causas: [
    {
      user_id: "u1",
      id: "c1",
      caratula: "Pérez con Soto",
      rol: "O-1-2026",
      materia: "Laboral",
      tribunal: "T",
      estado: "activa",
      cliente: "Ana Pérez",
      fecha_ingreso: "2026-11-20",
      notas: null,
      plazos: '[{"id":"p1","descripcion":"Contestar","vence":"2026-12-10","cumplido":false}]',
      audiencias: "[]",
      created_at: "1",
    },
    { user_id: "u2", id: "c1", caratula: "Rojas con Muñoz", rol: null, materia: "Familia", tribunal: "T", estado: "activa", cliente: "Carolina", fecha_ingreso: "2026-11-01", notas: "nota", plazos: "[]", audiencias: "[]", created_at: "2" },
  ],
  actividad: [{ user_id: "u1", id: "x1", tipo: "escrito", materia: "Laboral", titulo: "Demanda de Ana", fecha: "2026-12-01", causa_id: null, modo: null, contenido: "Texto" }],
});

describe("scripts de cifrado", () => {
  let maestra: string;
  beforeEach(() => {
    maestra = randomBytes(32).toString("base64");
    vi.stubEnv("CIFRADO_PROVEEDOR", "");
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", maestra);
    vi.stubEnv("CIFRADO_CLAVES_ANTERIORES", "");
    vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("cifrar-existentes cifra todo, crea una clave por usuario y es idempotente", async () => {
    db.actual = supabaseFalso(legado());
    const { principal } = await import("./cifrar-existentes");

    await principal(["--simular"]);
    expect(db.actual.tablas("causas")[0].cliente).toBe("Ana Pérez");

    await principal([]);
    const causas = db.actual.tablas("causas");
    expect(causas.every((f) => !filaNecesitaCifrado("causas", f))).toBe(true);
    expect(JSON.stringify(causas)).not.toMatch(/Ana|Pérez|Carolina|Rojas|Contestar/);
    expect(db.actual.tablas("claves_usuario").map((f) => f.user_id).sort()).toEqual(["u1", "u2"]);

    // Descifrable con la clave de cada usuario, y la segunda pasada no cambia nada.
    const almacen = crearAlmacenClaves(crearGestorClaves()!);
    const k1 = await almacen.obtener(db.actual.cliente, "u1");
    expect(descifrarCausa(k1, "u1", causas[0] as never)).toMatchObject({ cliente: "Ana Pérez", rol: "O-1-2026", plazos: [{ id: "p1" }] });
    expect(descifrarActividad(k1, "u1", db.actual.tablas("actividad")[0] as never).titulo).toBe("Demanda de Ana");
    const antes = JSON.stringify(db.actual.tablas("causas"));
    await principal([]);
    expect(JSON.stringify(db.actual.tablas("causas"))).toBe(antes);
  });

  it("reenvolver-claves rota la clave maestra sin tocar los datos", async () => {
    db.actual = supabaseFalso(legado());
    await (await import("./cifrar-existentes")).principal([]);
    const datosAntes = JSON.stringify(db.actual.tablas("causas"));
    const k1 = await crearAlmacenClaves(crearGestorClaves()!).obtener(db.actual.cliente, "u1");

    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", randomBytes(32).toString("base64"));
    vi.stubEnv("CIFRADO_CLAVES_ANTERIORES", maestra);
    await (await import("./reenvolver-claves")).principal([]);

    // Ya no hace falta la clave anterior.
    vi.stubEnv("CIFRADO_CLAVES_ANTERIORES", "");
    const gestorNuevo = crearGestorClaves()!;
    expect(db.actual.tablas("claves_usuario").every((f) => gestorNuevo.actual.esVigente(String(f.clave_envuelta)))).toBe(true);
    expect((await crearAlmacenClaves(gestorNuevo).obtener(db.actual.cliente, "u1")).equals(k1)).toBe(true);
    expect(JSON.stringify(db.actual.tablas("causas"))).toBe(datosAntes);
  });

  it("reenvolver-claves no escribe nada si no puede abrir una clave", async () => {
    db.actual = supabaseFalso(legado());
    await (await import("./cifrar-existentes")).principal([]);
    const antes = JSON.stringify(db.actual.tablas("claves_usuario"));
    vi.stubEnv("CIFRADO_CLAVE_MAESTRA", randomBytes(32).toString("base64")); // sin declarar la anterior
    await expect((await import("./reenvolver-claves")).principal([])).rejects.toThrow(/no está configurada/);
    expect(JSON.stringify(db.actual.tablas("claves_usuario"))).toBe(antes);
  });
});
