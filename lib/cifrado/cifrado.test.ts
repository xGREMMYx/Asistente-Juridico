import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { cifrarAes, claveAleatoria, descifrarAes, ErrorCifrado } from "@/lib/cifrado/aes";
import { cifrarCampo, descifrarCampo, type ContextoCampo } from "@/lib/cifrado/campos";
import { proveedorLocal, proveedorOpenBao } from "@/lib/cifrado/proveedores";
import { crearGestorClaves } from "@/lib/cifrado/gestor";
import { crearAlmacenClaves } from "@/lib/cifrado/claves-usuario";
import { supabaseFalso } from "@/lib/test/supabase-falso";

const maestra = () => randomBytes(32).toString("base64");
const ctx: ContextoCampo = { usuarioId: "u1", tabla: "causas", id: "c1", campo: "cliente" };

/** OpenBao Transit simulado con AES real: comprueba las rutas, el token y el formato de la API. */
function openBaoFalso(token = "s.token") {
  const kek = claveAleatoria();
  const llamadas: string[] = [];
  const fetchFalso = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    llamadas.push(u);
    if ((init?.headers as Record<string, string>)["X-Vault-Token"] !== token) return new Response("{}", { status: 403 });
    const cuerpo = JSON.parse(String(init?.body));
    if (u.endsWith("/v1/auth/token/renew-self")) return Response.json({ auth: { renewable: true } });
    if (u.endsWith("/v1/transit/encrypt/lex-chile")) {
      const ct = cifrarAes(kek, Buffer.from(cuerpo.plaintext, "base64"), "bao");
      return Response.json({ data: { ciphertext: `vault:v1:${ct}`, key_version: 1 } });
    }
    if (u.endsWith("/v1/transit/decrypt/lex-chile")) {
      const pt = descifrarAes(kek, String(cuerpo.ciphertext).replace("vault:v1:", ""), "bao");
      return Response.json({ data: { plaintext: pt.toString("base64") } });
    }
    return new Response("{}", { status: 404 });
  });
  return { fetch: fetchFalso as unknown as typeof fetch, llamadas };
}

describe("AES-256-GCM", () => {
  it("cifra y descifra; cada cifrado es distinto (IV aleatorio)", () => {
    const k = claveAleatoria();
    const a = cifrarAes(k, Buffer.from("Ana Pérez"), "x");
    const b = cifrarAes(k, Buffer.from("Ana Pérez"), "x");
    expect(a).not.toBe(b);
    expect(descifrarAes(k, a, "x").toString()).toBe("Ana Pérez");
  });

  it("rechaza datos alterados, otra clave u otro contexto", () => {
    const k = claveAleatoria();
    const c = cifrarAes(k, Buffer.from("secreto"), "x");
    const [iv, texto, tag] = c.split(".");
    const alterado = `${iv}.${texto.slice(0, -2)}${texto.endsWith("A") ? "BB" : "AA"}.${tag}`;
    expect(() => descifrarAes(k, alterado, "x")).toThrow(ErrorCifrado);
    expect(() => descifrarAes(claveAleatoria(), c, "x")).toThrow(ErrorCifrado);
    expect(() => descifrarAes(k, c, "y")).toThrow(ErrorCifrado);
    expect(() => descifrarAes(k, "basura", "x")).toThrow(ErrorCifrado);
  });

  it("exige claves de 32 bytes", () => {
    expect(() => cifrarAes(Buffer.alloc(16), Buffer.from("x"), "x")).toThrow(ErrorCifrado);
  });
});

describe("campos", () => {
  it("usa el prefijo lx1. y no deja el texto en claro", () => {
    const k = claveAleatoria();
    const c = cifrarCampo(k, "Ana Pérez", ctx);
    expect(c.startsWith("lx1.")).toBe(true);
    expect(c).not.toContain("Ana");
    expect(descifrarCampo(k, c, ctx)).toBe("Ana Pérez");
  });

  it("un valor copiado a otro campo, fila o usuario no se descifra", () => {
    const k = claveAleatoria();
    const c = cifrarCampo(k, "Ana Pérez", ctx);
    expect(() => descifrarCampo(k, c, { ...ctx, campo: "caratula" })).toThrow(ErrorCifrado);
    expect(() => descifrarCampo(k, c, { ...ctx, id: "c2" })).toThrow(ErrorCifrado);
    expect(() => descifrarCampo(k, c, { ...ctx, usuarioId: "u2" })).toThrow(ErrorCifrado);
  });

  it("devuelve tal cual un valor anterior al cifrado (sin prefijo)", () => {
    expect(descifrarCampo(claveAleatoria(), "Texto antiguo", ctx)).toBe("Texto antiguo");
  });
});

describe("proveedor local", () => {
  it("envuelve y desenvuelve la clave de datos", async () => {
    const p = proveedorLocal(maestra());
    const dek = claveAleatoria();
    const env = await p.envolver(dek);
    expect(env.startsWith("local.")).toBe(true);
    expect(p.esVigente(env)).toBe(true);
    expect((await p.desenvolver(env)).equals(dek)).toBe(true);
  });

  it("tras rotar, abre lo envuelto con la clave anterior pero ya no es vigente", async () => {
    const vieja = maestra();
    const dek = claveAleatoria();
    const env = await proveedorLocal(vieja).envolver(dek);
    const rotado = proveedorLocal(maestra(), [vieja]);
    expect(rotado.esVigente(env)).toBe(false);
    expect((await rotado.desenvolver(env)).equals(dek)).toBe(true);
    await expect(proveedorLocal(maestra()).desenvolver(env)).rejects.toThrow(/no está configurada/);
  });

  it("rechaza claves maestras mal formadas", () => {
    expect(() => proveedorLocal("corta")).toThrow(/32 bytes/);
  });
});

describe("proveedor OpenBao (Transit)", () => {
  it("envuelve vía /encrypt y desenvuelve vía /decrypt con el token", async () => {
    const bao = openBaoFalso();
    const p = proveedorOpenBao({ direccion: "https://bao.local:8200/", token: "s.token", clave: "lex-chile", fetch: bao.fetch });
    const dek = claveAleatoria();
    const env = await p.envolver(dek);
    expect(env.startsWith("openbao.lex-chile.vault:v1:")).toBe(true);
    expect((await p.desenvolver(env)).equals(dek)).toBe(true);
    expect(bao.llamadas.filter((u) => u.includes("/transit/"))).toEqual([
      "https://bao.local:8200/v1/transit/encrypt/lex-chile",
      "https://bao.local:8200/v1/transit/decrypt/lex-chile",
    ]);
  });

  it("renueva el token como máximo una vez por intervalo", async () => {
    const bao = openBaoFalso();
    const p = proveedorOpenBao({ direccion: "https://bao", token: "s.token", clave: "lex-chile", fetch: bao.fetch });
    for (let i = 0; i < 3; i++) await p.envolver(claveAleatoria());
    expect(bao.llamadas.filter((u) => u.endsWith("/renew-self"))).toHaveLength(1);
    const sinRenovar = openBaoFalso();
    await proveedorOpenBao({ direccion: "https://bao", token: "s.token", clave: "lex-chile", renovarCadaMs: 0, fetch: sinRenovar.fetch }).envolver(claveAleatoria());
    expect(sinRenovar.llamadas.some((u) => u.endsWith("/renew-self"))).toBe(false);
  });

  it("un token inválido o un OpenBao caído da ErrorCifrado", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const p = proveedorOpenBao({ direccion: "https://bao", token: "malo", clave: "lex-chile", fetch: openBaoFalso().fetch });
    await expect(p.envolver(claveAleatoria())).rejects.toThrow(/403/);
    const caido = proveedorOpenBao({
      direccion: "https://bao",
      token: "t",
      clave: "lex-chile",
      fetch: (async () => {
        throw new TypeError("fetch failed");
      }) as unknown as typeof fetch,
    });
    await expect(caido.envolver(claveAleatoria())).rejects.toThrow(/no respondió/);
  });
});

describe("gestor de claves", () => {
  it("sin configuración devuelve null (la API no guarda nada)", () => {
    expect(crearGestorClaves({})).toBeNull();
    expect(crearGestorClaves({ CIFRADO_PROVEEDOR: "openbao", CIFRADO_CLAVE_MAESTRA: maestra() })).toBeNull();
  });

  it("rechaza un proveedor desconocido", () => {
    expect(() => crearGestorClaves({ CIFRADO_PROVEEDOR: "kms", CIFRADO_CLAVE_MAESTRA: maestra() })).toThrow(ErrorCifrado);
  });

  it("al migrar a OpenBao sigue abriendo las claves locales", async () => {
    const m = maestra();
    const dek = claveAleatoria();
    const envLocal = await proveedorLocal(m).envolver(dek);
    const gestor = crearGestorClaves({ CIFRADO_PROVEEDOR: "openbao", CIFRADO_CLAVE_MAESTRA: m, OPENBAO_ADDR: "https://bao", OPENBAO_TOKEN: "t" });
    expect(gestor?.actual.nombre).toBe("openbao");
    expect((await gestor!.desenvolver(envLocal)).equals(dek)).toBe(true);
  });
});

describe("almacén de claves de usuario", () => {
  it("crea la clave la primera vez, luego la reutiliza y la guarda solo envuelta", async () => {
    const gestor = crearGestorClaves({ CIFRADO_CLAVE_MAESTRA: maestra() })!;
    const { cliente, tablas } = supabaseFalso();
    const almacen = crearAlmacenClaves(gestor);
    const k1 = await almacen.obtener(cliente, "u1");
    almacen.olvidar("u1");
    const k2 = await almacen.obtener(cliente, "u1");
    expect(k1.equals(k2)).toBe(true);
    expect(tablas("claves_usuario")).toHaveLength(1);
    const guardada = String(tablas("claves_usuario")[0].clave_envuelta);
    expect(guardada.startsWith("local.")).toBe(true);
    expect(guardada).not.toContain(k1.toString("base64"));
  });

  it("si otra petición la creó primero (insert duplicado), usa esa", async () => {
    const gestor = crearGestorClaves({ CIFRADO_CLAVE_MAESTRA: maestra() })!;
    const ganadora = claveAleatoria();
    // La otra petición ya insertó, pero esta no la vio en su primera lectura.
    const { cliente, tablas } = supabaseFalso({ claves_usuario: [{ user_id: "u1", clave_envuelta: await gestor.actual.envolver(ganadora) }] });
    const original = cliente.from.bind(cliente);
    let lecturas = 0;
    vi.spyOn(cliente, "from").mockImplementation(((t: string) => {
      // En el falso, select/eq devuelven la misma consulta: basta con reemplazar su maybeSingle.
      const q = original(t) as unknown as { maybeSingle: () => unknown };
      const maybeSingle = q.maybeSingle.bind(q);
      const vacia = { then: (ok: (r: unknown) => unknown) => Promise.resolve(ok({ data: null, error: null })) };
      q.maybeSingle = (() => (lecturas++ === 0 ? vacia : maybeSingle())) as never;
      return q;
    }) as never);
    const k = await crearAlmacenClaves(gestor).obtener(cliente, "u1");
    expect(k.equals(ganadora)).toBe(true);
    expect(tablas("claves_usuario")).toHaveLength(1);
  });
});
