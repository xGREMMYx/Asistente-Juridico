"use client";

import { useSyncExternalStore } from "react";
import { crearRelojDiario } from "@/lib/reloj-diario";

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

const reloj = crearRelojDiario();

/**
 * Re-evalúa "hoy" al volver a la app (una PWA se reanuda sin recargar), al enfocar
 * y cada minuto; el snapshot solo cambia cuando cambia el día local.
 */
function suscribirDia(avisar: () => void) {
  const alVolver = () => {
    if (document.visibilityState === "visible") avisar();
  };
  document.addEventListener("visibilitychange", alVolver);
  window.addEventListener("focus", avisar);
  const intervalo = window.setInterval(avisar, 60_000);
  return () => {
    document.removeEventListener("visibilitychange", alVolver);
    window.removeEventListener("focus", avisar);
    window.clearInterval(intervalo);
  };
}

/** Fecha actual solo en el navegador (null en prerender); cambia al pasar al día siguiente. */
export function useHoy(): Date | null {
  return useSyncExternalStore(suscribirDia, reloj.obtener, () => null);
}
