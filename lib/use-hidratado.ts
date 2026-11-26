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
