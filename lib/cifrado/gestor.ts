import { ErrorCifrado } from "@/lib/cifrado/aes";
import { proveedorLocal, proveedorOpenBao, type ProveedorClaves } from "@/lib/cifrado/proveedores";

type Entorno = Record<string, string | undefined>;

export interface GestorClaves {
  /** Proveedor con el que se envuelven las claves nuevas (CIFRADO_PROVEEDOR). */
  actual: ProveedorClaves;
  /** Abre una clave envuelta con cualquier proveedor configurado (útil al migrar de uno a otro). */
  desenvolver(envuelta: string): Promise<Buffer>;
}

const lista = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

function crearLocal(env: Entorno): ProveedorClaves | null {
  return env.CIFRADO_CLAVE_MAESTRA ? proveedorLocal(env.CIFRADO_CLAVE_MAESTRA, lista(env.CIFRADO_CLAVES_ANTERIORES)) : null;
}

function crearOpenBao(env: Entorno): ProveedorClaves | null {
  if (!env.OPENBAO_ADDR || !env.OPENBAO_TOKEN) return null;
  return proveedorOpenBao({
    direccion: env.OPENBAO_ADDR,
    token: env.OPENBAO_TOKEN,
    clave: env.OPENBAO_TRANSIT_CLAVE || "lex-chile",
    montaje: env.OPENBAO_TRANSIT_MOUNT || "transit",
  });
}

/**
 * Lee la configuración de cifrado. Devuelve null si el proveedor elegido no está configurado:
 * en ese caso la API se niega a guardar (nunca se escriben datos sin cifrar).
 * Lanza ErrorCifrado si una clave está mal formada, para detectarlo al primer uso.
 */
export function crearGestorClaves(env: Entorno = process.env): GestorClaves | null {
  const local = crearLocal(env);
  const openbao = crearOpenBao(env);
  const elegido = env.CIFRADO_PROVEEDOR?.trim() || "local";
  if (elegido !== "local" && elegido !== "openbao") throw new ErrorCifrado('CIFRADO_PROVEEDOR debe ser "local" u "openbao".');
  const actual = elegido === "openbao" ? openbao : local;
  if (!actual) return null;
  const disponibles = [actual, local, openbao].filter((p): p is ProveedorClaves => p !== null);

  return {
    actual,
    async desenvolver(envuelta) {
      const p = disponibles.find((x) => x.reconoce(envuelta));
      if (!p) throw new ErrorCifrado("Ningún proveedor configurado puede abrir esta clave (¿falta CIFRADO_CLAVE_MAESTRA u OPENBAO_*?).");
      return p.desenvolver(envuelta);
    },
  };
}
