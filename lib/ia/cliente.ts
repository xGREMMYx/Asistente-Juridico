import type { Materia } from "@/lib/types";
import type { FuenteAnalisis, MotivoFallback } from "@/lib/ia/tipos";
import { tokenDeAcceso } from "@/lib/supabase/cliente";

export type ResultadoSolicitud = { ok: true; answer: string; sources: FuenteAnalisis[] } | { ok: false; motivo: MotivoFallback };

export const MENSAJE_FALLBACK: Record<MotivoFallback, string> = {
  sin_clave: "IA no configurada en esta demo; se muestra la pauta local.",
  cuota: "El servicio de IA alcanzó su límite de uso por ahora; se muestra la pauta local.",
  limite: "Hiciste demasiados análisis con IA seguidos; espera un momento. Se muestra la pauta local.",
  red: "Sin conexión; se muestra la pauta local.",
  proveedor: "La IA no respondió correctamente; se muestra la pauta local.",
  invalido: "Revisa el relato: debe tener entre 15 y 4000 caracteres.",
  sin_sesion: "El análisis con IA requiere una cuenta: ingresa o crea una. Se muestra la pauta local.",
  cuota_usuario: "Usaste todos los análisis con IA de este mes; se muestra la pauta local.",
};

const MOTIVOS = new Set(Object.keys(MENSAJE_FALLBACK));
/** Algo más que el maxDuration de la ruta (90 s), para recibir su respuesta de error si se agota. */
const TIEMPO_MAXIMO_MS = 95_000;

export async function solicitarAnalisis(
  materia: Materia,
  hechos: string,
  f: typeof fetch = fetch,
  obtenerToken: () => Promise<string | null> = tokenDeAcceso,
): Promise<ResultadoSolicitud> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, motivo: "red" };

  let respuesta: Response;
  try {
    const token = await obtenerToken();
    respuesta = await f("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ materia, hechos }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch (e) {
    // Un proveedor colgado no debe dejar el indicador de carga indefinidamente.
    if (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError")) return { ok: false, motivo: "proveedor" };
    return { ok: false, motivo: "red" };
  }

  let datos: unknown;
  try {
    datos = await respuesta.json();
  } catch {
    return { ok: false, motivo: "proveedor" };
  }

  const d = datos as { answer?: unknown; sources?: unknown; motivo?: unknown };
  if (respuesta.ok && typeof d.answer === "string") {
    const sources = Array.isArray(d.sources)
      ? (d.sources as FuenteAnalisis[]).filter((s) => typeof s?.url === "string" && /^https:\/\//.test(s.url))
      : [];
    return { ok: true, answer: d.answer, sources };
  }
  if (typeof d.motivo === "string" && MOTIVOS.has(d.motivo)) return { ok: false, motivo: d.motivo as MotivoFallback };
  return { ok: false, motivo: "proveedor" };
}
