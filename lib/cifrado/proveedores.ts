import { createHash } from "node:crypto";
import { cifrarAes, descifrarAes, ErrorCifrado, LARGO_CLAVE } from "@/lib/cifrado/aes";

/**
 * Un proveedor de claves "envuelve" (cifra) la clave de datos de cada usuario con una clave maestra
 * que nunca sale de él. Cambiar de proveedor solo exige re-envolver esas claves, no los datos
 * (`npm run cifrado:reenvolver`).
 */
export interface ProveedorClaves {
  nombre: "local" | "openbao";
  envolver(claveDatos: Buffer): Promise<string>;
  desenvolver(envuelta: string): Promise<Buffer>;
  /** Si la clave envuelta ya usa la clave maestra vigente de este proveedor. */
  esVigente(envuelta: string): boolean;
  /** Si este proveedor reconoce el formato (aunque sea de una clave maestra anterior). */
  reconoce(envuelta: string): boolean;
}

const CONTEXTO_LOCAL = "lex-clave-datos";

function decodificarMaestra(b64: string, variable: string): Buffer {
  const clave = Buffer.from(b64.trim(), "base64");
  if (clave.length !== LARGO_CLAVE) {
    throw new ErrorCifrado(`${variable} debe ser una clave de ${LARGO_CLAVE} bytes en base64 (npm run cifrado:generar-clave).`);
  }
  return clave;
}

/** Huella corta de la clave maestra: identifica cuál envolvió cada clave de datos, sin revelarla. */
const huella = (clave: Buffer) => createHash("sha256").update(clave).digest("hex").slice(0, 12);

/**
 * Clave maestra en variables de entorno (fase de pruebas, p. ej. Vercel). Formato: "local.<huella>.<iv>.<texto>.<tag>".
 * `anteriores` permite rotar: se siguen pudiendo abrir las claves envueltas con ellas.
 */
export function proveedorLocal(maestraB64: string, anterioresB64: string[] = []): ProveedorClaves {
  const actual = decodificarMaestra(maestraB64, "CIFRADO_CLAVE_MAESTRA");
  const porHuella = new Map<string, Buffer>([[huella(actual), actual]]);
  for (const b64 of anterioresB64) {
    const k = decodificarMaestra(b64, "CIFRADO_CLAVES_ANTERIORES");
    porHuella.set(huella(k), k);
  }
  const huellaActual = huella(actual);

  return {
    nombre: "local",
    async envolver(claveDatos) {
      return `local.${huellaActual}.${cifrarAes(actual, claveDatos, CONTEXTO_LOCAL)}`;
    },
    async desenvolver(envuelta) {
      const [prefijo, h, ...resto] = envuelta.split(".");
      if (prefijo !== "local" || !h) throw new ErrorCifrado("Clave envuelta con otro proveedor.");
      const maestra = porHuella.get(h);
      if (!maestra) throw new ErrorCifrado("La clave maestra que envolvió esta clave no está configurada.");
      return descifrarAes(maestra, resto.join("."), CONTEXTO_LOCAL);
    },
    esVigente: (envuelta) => envuelta.startsWith(`local.${huellaActual}.`),
    reconoce: (envuelta) => envuelta.startsWith("local."),
  };
}

export interface ConfigOpenBao {
  /** p. ej. https://bao.midominio.cl:8200 */
  direccion: string;
  token: string;
  /** Nombre de la clave en el motor Transit (tipo aes256-gcm96). */
  clave: string;
  /** Punto de montaje del motor Transit. */
  montaje?: string;
  /**
   * Cada cuánto renovar el token (renew-self). Un token periódico que no se renueva caduca y,
   * con él, el acceso a todos los datos. Por defecto 1 hora; 0 desactiva.
   */
  renovarCadaMs?: number;
  fetch?: typeof fetch;
}

/**
 * OpenBao Transit: la clave maestra vive dentro de OpenBao y nunca sale; se le pide cifrar o descifrar
 * la clave de datos. Formato guardado: "openbao.<clave>.<ciphertext de Transit>".
 * La rotación interna (bao write -f transit/keys/<clave>/rotate) no requiere cambios: Transit
 * descifra versiones anteriores mientras `min_decryption_version` lo permita.
 */
export function proveedorOpenBao(config: ConfigOpenBao): ProveedorClaves {
  if (!/^[A-Za-z0-9_-]+$/.test(config.clave)) throw new ErrorCifrado("OPENBAO_TRANSIT_CLAVE solo admite letras, números, - y _.");
  const montaje = (config.montaje ?? "transit").replace(/^\/+|\/+$/g, "");
  const base = config.direccion.replace(/\/+$/, "");
  const pedir = config.fetch ?? fetch;
  const prefijo = `openbao.${config.clave}.`;
  const renovarCadaMs = config.renovarCadaMs ?? 3_600_000;
  let ultimaRenovacion = 0;
  let avisoRenovacion = false;

  /** En segundo plano: si falla (p. ej. token no renovable), la operación sigue y se avisa una vez. */
  function renovarToken() {
    if (renovarCadaMs <= 0 || Date.now() - ultimaRenovacion < renovarCadaMs) return;
    ultimaRenovacion = Date.now();
    pedir(`${base}/v1/auth/token/renew-self`, {
      method: "POST",
      headers: { "X-Vault-Token": config.token, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(10_000),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
      })
      .catch((e) => {
        if (avisoRenovacion) return;
        avisoRenovacion = true;
        console.warn("No se pudo renovar el token de OpenBao (¿no es periódico/renovable?):", e instanceof Error ? e.message : e);
      });
  }

  async function llamar(operacion: "encrypt" | "decrypt", cuerpo: Record<string, string>): Promise<Record<string, unknown>> {
    renovarToken();
    let r: Response;
    try {
      r = await pedir(`${base}/v1/${montaje}/${operacion}/${config.clave}`, {
        method: "POST",
        headers: { "X-Vault-Token": config.token, "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ErrorCifrado("OpenBao no respondió.");
    }
    if (!r.ok) throw new ErrorCifrado(`OpenBao rechazó la operación (${r.status}).`);
    const json = (await r.json().catch(() => null)) as { data?: Record<string, unknown> } | null;
    if (!json?.data) throw new ErrorCifrado("Respuesta inválida de OpenBao.");
    return json.data;
  }

  return {
    nombre: "openbao",
    async envolver(claveDatos) {
      const data = await llamar("encrypt", { plaintext: claveDatos.toString("base64") });
      if (typeof data.ciphertext !== "string") throw new ErrorCifrado("Respuesta inválida de OpenBao.");
      return prefijo + data.ciphertext;
    },
    async desenvolver(envuelta) {
      if (!envuelta.startsWith(prefijo)) throw new ErrorCifrado("Clave envuelta con otro proveedor o con otra clave de Transit.");
      const data = await llamar("decrypt", { ciphertext: envuelta.slice(prefijo.length) });
      const clave = typeof data.plaintext === "string" ? Buffer.from(data.plaintext, "base64") : Buffer.alloc(0);
      if (clave.length !== LARGO_CLAVE) throw new ErrorCifrado("OpenBao devolvió una clave inválida.");
      return clave;
    },
    esVigente: (envuelta) => envuelta.startsWith(prefijo),
    reconoce: (envuelta) => envuelta.startsWith("openbao."),
  };
}
