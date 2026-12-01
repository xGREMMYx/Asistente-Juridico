"use client";

import { useEffect } from "react";
import { obtenerStore, useLexStore } from "@/lib/store";
import { useHoy } from "@/lib/use-hidratado";

/**
 * En modo demo carga (o refresca) los datos de ejemplo, de nuevo si la app se reanuda
 * otro día (para que los plazos de ejemplo sigan vigentes) y al volver de una cuenta.
 */
export function InicializadorDatos() {
  const hoy = useHoy();
  const modo = useLexStore((s) => s.modo);
  useEffect(() => {
    if (hoy && modo === "demo") obtenerStore().getState().prepararAlCargar(hoy);
  }, [hoy, modo]);
  return null;
}
