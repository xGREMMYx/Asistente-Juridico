import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** Solo servidor (usa node:crypto). AES-256-GCM: confidencialidad + integridad en una sola operación. */

const ALGORITMO = "aes-256-gcm";
const LARGO_IV = 12;
const LARGO_TAG = 16;
export const LARGO_CLAVE = 32;

/** El dato fue alterado, la clave no corresponde o el formato es inválido. Nunca se devuelve basura. */
export class ErrorCifrado extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorCifrado";
  }
}

const aB64 = (b: Buffer) => b.toString("base64url");

function deB64(s: string | undefined): Buffer {
  if (!s || !/^[A-Za-z0-9_-]+$/.test(s)) throw new ErrorCifrado("Formato cifrado inválido.");
  return Buffer.from(s, "base64url");
}

function verificarClave(clave: Buffer) {
  if (clave.length !== LARGO_CLAVE) throw new ErrorCifrado(`La clave debe tener ${LARGO_CLAVE} bytes.`);
}

/**
 * Cifra y devuelve "iv.texto.tag" (base64url). `contexto` (datos asociados) no se cifra pero queda
 * autenticado: descifrar con otro contexto falla, así un valor no puede copiarse a otra fila o campo.
 */
export function cifrarAes(clave: Buffer, datos: Buffer, contexto: string): string {
  verificarClave(clave);
  const iv = randomBytes(LARGO_IV);
  const c = createCipheriv(ALGORITMO, clave, iv, { authTagLength: LARGO_TAG });
  c.setAAD(Buffer.from(contexto, "utf8"));
  const texto = Buffer.concat([c.update(datos), c.final()]);
  return `${aB64(iv)}.${aB64(texto)}.${aB64(c.getAuthTag())}`;
}

export function descifrarAes(clave: Buffer, cifrado: string, contexto: string): Buffer {
  verificarClave(clave);
  const partes = cifrado.split(".");
  if (partes.length !== 3) throw new ErrorCifrado("Formato cifrado inválido.");
  const [iv, texto, tag] = partes.map(deB64);
  if (iv.length !== LARGO_IV || tag.length !== LARGO_TAG) throw new ErrorCifrado("Formato cifrado inválido.");
  try {
    const d = createDecipheriv(ALGORITMO, clave, iv, { authTagLength: LARGO_TAG });
    d.setAAD(Buffer.from(contexto, "utf8"));
    d.setAuthTag(tag);
    return Buffer.concat([d.update(texto), d.final()]);
  } catch {
    throw new ErrorCifrado("No se pudo descifrar: dato alterado o clave incorrecta.");
  }
}

export function claveAleatoria(): Buffer {
  return randomBytes(LARGO_CLAVE);
}
