import { cifrarAes, descifrarAes } from "@/lib/cifrado/aes";

/**
 * Cifrado por campo con la clave de datos del usuario. Formato: "lx1.<iv>.<texto>.<tag>".
 * La base de datos exige este prefijo en las columnas sensibles (migración 0002).
 */
export const PREFIJO_CAMPO = "lx1.";

/** Identifica de forma única dónde vive el valor; va como datos asociados de AES-GCM. */
export interface ContextoCampo {
  usuarioId: string;
  tabla: "causas" | "actividad" | "conversaciones";
  id: string;
  campo: string;
}

const aad = (c: ContextoCampo) => `lx1|${c.usuarioId}|${c.tabla}|${c.id}|${c.campo}`;

export const estaCifrado = (valor: string) => valor.startsWith(PREFIJO_CAMPO);

export function cifrarCampo(claveDatos: Buffer, valor: string, contexto: ContextoCampo): string {
  return PREFIJO_CAMPO + cifrarAes(claveDatos, Buffer.from(valor, "utf8"), aad(contexto));
}

/**
 * Descifra un campo. Un valor sin el prefijo es un dato anterior al cifrado (aún no migrado) y se
 * devuelve tal cual: la próxima escritura o `npm run cifrado:migrar` lo cifra.
 */
export function descifrarCampo(claveDatos: Buffer, valor: string, contexto: ContextoCampo): string {
  if (!estaCifrado(valor)) return valor;
  return descifrarAes(claveDatos, valor.slice(PREFIJO_CAMPO.length), aad(contexto)).toString("utf8");
}
