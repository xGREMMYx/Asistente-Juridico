import { aFechaISO } from "@/lib/fechas";

/**
 * "Hoy" estable por día calendario local: devuelve la misma instancia mientras no cambie
 * el día (snapshot estable para useSyncExternalStore) y una nueva al pasar la medianoche.
 */
export function crearRelojDiario(ahora: () => Date = () => new Date()) {
  let cache: Date | null = null;
  return {
    obtener(): Date {
      const actual = ahora();
      if (!cache || aFechaISO(cache) !== aFechaISO(actual)) cache = actual;
      return cache;
    },
  };
}
