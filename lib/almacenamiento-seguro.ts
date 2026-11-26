import type { StateStorage } from "zustand/middleware";

/**
 * Envuelve localStorage: si no está disponible o falla (modo privado, cuota llena),
 * los datos siguen en un Map en memoria y la app no se cae.
 */
export function almacenamientoSeguro(base?: Storage): StateStorage {
  const memoria = new Map<string, string>();
  const obtenerBase = (): Storage | undefined => {
    if (base) return base;
    try {
      return typeof window !== "undefined" ? window.localStorage : undefined;
    } catch {
      return undefined;
    }
  };

  return {
    getItem(nombre) {
      // Lo escrito en esta sesión manda: si localStorage rechazó una escritura, conserva un valor viejo.
      if (memoria.has(nombre)) return memoria.get(nombre)!;
      try {
        return obtenerBase()?.getItem(nombre) ?? null;
      } catch {
        return null;
      }
    },
    setItem(nombre, valor) {
      memoria.set(nombre, valor);
      try {
        obtenerBase()?.setItem(nombre, valor);
      } catch {
        /* sin persistencia: queda en memoria */
      }
    },
    removeItem(nombre) {
      memoria.delete(nombre);
      try {
        obtenerBase()?.removeItem(nombre);
      } catch {
        /* nada */
      }
    },
  };
}
