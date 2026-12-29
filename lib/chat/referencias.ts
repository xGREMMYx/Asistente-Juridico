import type { Referencia, TipoDocumento } from "@/lib/chat/tipos";

export type FiltroTipo = "todos" | TipoDocumento;
export type CriterioOrden = "relevancia" | "fecha" | "titulo";
export type Sentido = "asc" | "desc";

/** Filtra y ordena sin modificar la lista. Relevancia descendente = orden en que la IA citó los documentos. */
export function ordenarReferencias(refs: Referencia[], filtro: FiltroTipo, criterio: CriterioOrden, sentido: Sentido): Referencia[] {
  const comparar: Record<CriterioOrden, (a: Referencia, b: Referencia) => number> = {
    relevancia: (a, b) => b.n - a.n,
    fecha: (a, b) => a.fecha.localeCompare(b.fecha),
    titulo: (a, b) => a.titulo.localeCompare(b.titulo, "es", { numeric: true }),
  };
  const signo = sentido === "asc" ? 1 : -1;
  return refs
    .filter((r) => filtro === "todos" || r.tipo === filtro)
    .sort((a, b) => signo * comparar[criterio](a, b) || a.n - b.n);
}
