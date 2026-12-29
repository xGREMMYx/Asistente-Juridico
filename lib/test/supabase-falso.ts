import type { SupabaseClient } from "@supabase/supabase-js";

type Fila = Record<string, unknown>;
type Resultado = { data: unknown; error: { message: string; code?: string } | null };

/** Clave primaria de cada tabla, para upsert e insert. */
const CLAVES: Record<string, string[]> = {
  causas: ["user_id", "id"],
  actividad: ["user_id", "id"],
  claves_usuario: ["user_id"],
  conversaciones: ["user_id", "id"],
  documento_paginas: ["documento_id", "pagina"],
};

/**
 * Subconjunto en memoria del cliente de Supabase que usan /api/datos y los scripts de cifrado
 * (select/eq/in/order/limit/range/maybeSingle, insert, upsert, update, delete). Sin RLS.
 */
export function supabaseFalso(inicial: Record<string, Fila[]> = {}) {
  const tablas = new Map<string, Fila[]>(Object.entries(inicial).map(([t, filas]) => [t, filas.map((f) => ({ ...f }))]));
  const filasDe = (t: string) => {
    if (!tablas.has(t)) tablas.set(t, []);
    return tablas.get(t)!;
  };
  const mismaClave = (t: string, a: Fila, b: Fila) => (CLAVES[t] ?? ["id"]).every((k) => a[k] === b[k]);

  function from(tabla: string) {
    const filtros: ((f: Fila) => boolean)[] = [];
    let operacion: { tipo: "select"; columnas: string } | { tipo: "update"; valores: Fila } | { tipo: "delete" } = { tipo: "select", columnas: "*" };
    let limite: number | undefined;
    let desde = 0;
    let unica = false;
    let orden: { col: string; asc: boolean }[] = [];

    function ejecutar(): Resultado {
      const filas = filasDe(tabla);
      const coinciden = filas.filter((f) => filtros.every((fn) => fn(f)));
      if (operacion.tipo === "update") {
        const valores = operacion.valores;
        coinciden.forEach((f) => Object.assign(f, valores));
        return { data: null, error: null };
      }
      if (operacion.tipo === "delete") {
        tablas.set(tabla, filas.filter((f) => !coinciden.includes(f)));
        return { data: null, error: null };
      }
      const ordenadas = [...coinciden].sort((a, b) => {
        for (const { col, asc } of orden) if (a[col] !== b[col]) return (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1);
        return 0;
      });
      const cols = operacion.columnas === "*" ? null : operacion.columnas.split(",").map((c) => c.trim());
      const vista = ordenadas
        .slice(desde, limite === undefined ? undefined : desde + limite)
        .map((f) => (cols ? Object.fromEntries(cols.map((c) => [c, f[c] ?? null])) : { ...f }));
      return { data: unica ? (vista[0] ?? null) : vista, error: null };
    }

    const consulta = {
      select(columnas = "*") {
        operacion = { tipo: "select", columnas };
        return consulta;
      },
      eq(col: string, valor: unknown) {
        filtros.push((f) => f[col] === valor);
        return consulta;
      },
      in(col: string, valores: unknown[]) {
        filtros.push((f) => valores.includes(f[col]));
        return consulta;
      },
      order(col: string, opciones?: { ascending?: boolean }) {
        orden = [...orden, { col, asc: opciones?.ascending ?? true }];
        return consulta;
      },
      limit(n: number) {
        limite = n;
        return consulta;
      },
      range(a: number, b: number) {
        desde = a;
        limite = b - a + 1;
        return consulta;
      },
      maybeSingle() {
        unica = true;
        return consulta;
      },
      update(valores: Fila) {
        operacion = { tipo: "update", valores };
        return consulta;
      },
      delete() {
        operacion = { tipo: "delete" };
        return consulta;
      },
      async insert(nuevas: Fila | Fila[]): Promise<Resultado> {
        const filas = filasDe(tabla);
        const lista = Array.isArray(nuevas) ? nuevas : [nuevas];
        if (lista.some((n) => filas.some((f) => mismaClave(tabla, f, n)))) return { data: null, error: { message: "duplicada", code: "23505" } };
        filas.push(...lista.map((n) => ({ ...n })));
        return { data: null, error: null };
      },
      async upsert(nuevas: Fila[]): Promise<Resultado> {
        const filas = filasDe(tabla);
        for (const n of nuevas) {
          const i = filas.findIndex((f) => mismaClave(tabla, f, n));
          if (i >= 0) filas[i] = { ...filas[i], ...n };
          else filas.push({ ...n });
        }
        return { data: null, error: null };
      },
      then<T>(resolver: (r: Resultado) => T, rechazar?: (e: unknown) => T) {
        try {
          return Promise.resolve(resolver(ejecutar()));
        } catch (e) {
          return rechazar ? Promise.resolve(rechazar(e)) : Promise.reject(e);
        }
      },
    };
    return consulta;
  }

  return { cliente: { from } as unknown as SupabaseClient, tablas: filasDe };
}
