import type { RemotoLex } from "@/lib/sync/sincronizar";
import { MAX_ACTIVIDAD, type DatosServidor } from "@/lib/store";

/** Por petición: bajo el límite de cuerpo de Vercel (4,5 MB) y el de la API (200 registros). */
const MAX_REGISTROS = 100;
const MAX_CARACTERES = 1_000_000;
const ESPERA_MS = 30_000;

export class ErrorApiDatos extends Error {
  constructor(readonly status: number) {
    super(`La API de datos respondió ${status}`);
    this.name = "ErrorApiDatos";
  }
}

/** Divide en tandas por cantidad y por tamaño (un análisis puede ser largo). */
export function enTandas<T>(items: T[], maxRegistros = MAX_REGISTROS, maxCaracteres = MAX_CARACTERES): T[][] {
  const tandas: T[][] = [];
  let actual: T[] = [];
  let tamano = 0;
  for (const item of items) {
    const t = JSON.stringify(item).length;
    if (actual.length > 0 && (actual.length >= maxRegistros || tamano + t > maxCaracteres)) {
      tandas.push(actual);
      actual = [];
      tamano = 0;
    }
    actual.push(item);
    tamano += t;
  }
  if (actual.length) tandas.push(actual);
  return tandas;
}

/**
 * Sincroniza a través de /api/datos, que cifra en el servidor antes de guardar en Supabase.
 * Cualquier error lanza: `sincronizar` deja la cola intacta y reintenta.
 */
export function remotoApi(obtenerToken: () => Promise<string | null>, opciones: OpcionesRemoto = {}): RemotoLex & { descargarTodo(): Promise<DatosServidor> } {
  const { base = "", pedir = (...a) => fetch(...a) } = opciones;
  async function llamar(metodo: "GET" | "PUT" | "DELETE", cuerpo?: object, consulta = ""): Promise<Response> {
    const token = await obtenerToken();
    if (!token) throw new ErrorApiDatos(401);
    const r = await pedir(`${base}/api/datos${consulta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: AbortSignal.timeout(ESPERA_MS),
      cache: "no-store",
    });
    if (!r.ok) throw new ErrorApiDatos(r.status);
    return r;
  }

  return {
    async subirCausas(causas) {
      for (const t of enTandas(causas)) await llamar("PUT", { causas: t });
    },
    async borrarCausas(ids) {
      for (const t of enTandas(ids)) await llamar("DELETE", { causas: t });
    },
    async subirActividad(actividad) {
      for (const t of enTandas(actividad)) await llamar("PUT", { actividad: t });
    },
    async borrarActividad(ids) {
      for (const t of enTandas(ids)) await llamar("DELETE", { actividad: t });
    },
    /** Para sincronizar: la caché del dispositivo guarda solo la actividad más reciente. */
    descargar: () => descargar(`?limite=${MAX_ACTIVIDAD}`),
    /** Para exportar: todo lo guardado en el servidor. */
    descargarTodo: () => descargar(""),
  };

  async function descargar(consulta: string): Promise<DatosServidor> {
    const r = await llamar("GET", undefined, consulta);
    const datos = (await r.json()) as Partial<DatosServidor>;
    if (!Array.isArray(datos.causas) || !Array.isArray(datos.actividad)) throw new ErrorApiDatos(502);
    return { causas: datos.causas, actividad: datos.actividad };
  }
}

export interface OpcionesRemoto {
  /** Origen de la API (vacío = mismo origen). */
  base?: string;
  pedir?: typeof fetch;
}
