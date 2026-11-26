"use client";

import { useSyncExternalStore } from "react";

const suscribir = () => () => {};

/**
 * false durante el render del servidor y la hidratación; true después en el cliente.
 * Evita desajustes de hidratación al leer datos de localStorage.
 */
export function useHidratado(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => true,
    () => false,
  );
}

/** true cuando el store está hidratado y los datos iniciales ya se prepararon. */
export function useDatosListos(inicializado: boolean): boolean {
  return useHidratado() && inicializado;
}
