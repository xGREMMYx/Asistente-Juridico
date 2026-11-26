"use client";

import { useEffect } from "react";
import { obtenerStore } from "@/lib/store";
import { useHoy } from "@/lib/use-hidratado";

/**
 * Carga (o refresca) los datos de ejemplo en el navegador, y de nuevo si la app
 * se reanuda otro día, para que los plazos de ejemplo sigan vigentes.
 */
export function InicializadorDatos() {
  const hoy = useHoy();
  useEffect(() => {
    if (hoy) obtenerStore().getState().prepararAlCargar(hoy);
  }, [hoy]);
  return null;
}
