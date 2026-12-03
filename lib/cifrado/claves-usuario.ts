import type { SupabaseClient } from "@supabase/supabase-js";
import { claveAleatoria, ErrorCifrado } from "@/lib/cifrado/aes";
import type { GestorClaves } from "@/lib/cifrado/gestor";

const DURACION_CACHE_MS = 5 * 60_000;
const MAX_CACHE = 500;
const UNICIDAD_VIOLADA = "23505";

/**
 * Obtiene la clave de datos del usuario (32 bytes) y la crea la primera vez.
 * Se guarda solo envuelta en `claves_usuario`; abierta vive unos minutos en memoria del servidor
 * para no consultar al proveedor (p. ej. OpenBao) en cada petición.
 * Funciona con el cliente del usuario (RLS) o con el de administración (scripts).
 */
export function crearAlmacenClaves(gestor: GestorClaves) {
  const cache = new Map<string, { clave: Buffer; vence: number }>();

  async function leer(supabase: SupabaseClient, usuarioId: string): Promise<string | null> {
    const { data, error } = await supabase.from("claves_usuario").select("clave_envuelta").eq("user_id", usuarioId).maybeSingle();
    if (error) throw error;
    return (data?.clave_envuelta as string | undefined) ?? null;
  }

  return {
    async obtener(supabase: SupabaseClient, usuarioId: string): Promise<Buffer> {
      const enCache = cache.get(usuarioId);
      if (enCache && enCache.vence > Date.now()) return enCache.clave;

      let envuelta = await leer(supabase, usuarioId);
      if (!envuelta) {
        const nueva = await gestor.actual.envolver(claveAleatoria());
        const { error } = await supabase.from("claves_usuario").insert({ user_id: usuarioId, clave_envuelta: nueva });
        // Dos peticiones simultáneas pueden intentar crearla: gana la primera y la otra usa esa.
        if (error && error.code !== UNICIDAD_VIOLADA) throw error;
        envuelta = await leer(supabase, usuarioId);
        if (!envuelta) throw new ErrorCifrado("No se pudo crear la clave de datos del usuario.");
      }

      const clave = await gestor.desenvolver(envuelta);
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
      cache.set(usuarioId, { clave, vence: Date.now() + DURACION_CACHE_MS });
      return clave;
    },
    olvidar(usuarioId: string) {
      cache.delete(usuarioId);
    },
  };
}

export type AlmacenClaves = ReturnType<typeof crearAlmacenClaves>;
