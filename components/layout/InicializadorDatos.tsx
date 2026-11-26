"use client";

import { useEffect } from "react";
import { obtenerStore } from "@/lib/store";

/** Carga (o refresca) los datos de ejemplo una vez en el navegador. */
export function InicializadorDatos() {
  useEffect(() => {
    obtenerStore().getState().prepararAlCargar(new Date());
  }, []);
  return null;
}
