import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Sin estas variables la app funciona solo en modo demo (como el prototipo original). */
export const supabaseConfigurado = Boolean(URL_SUPABASE && CLAVE_PUBLICA);

let cliente: SupabaseClient | undefined;

/**
 * Cliente del navegador. La sesión se guarda en localStorage, así las páginas siguen
 * siendo estáticas y la app abre sin conexión; los datos los protege Row Level Security.
 */
export function obtenerSupabase(): SupabaseClient | null {
  if (!supabaseConfigurado || typeof window === "undefined") return null;
  cliente ??= createClient(URL_SUPABASE!, CLAVE_PUBLICA!, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return cliente;
}

/** Token de acceso vigente, para llamar a las rutas /api/* que exigen sesión. */
export async function tokenDeAcceso(): Promise<string | null> {
  const supa = obtenerSupabase();
  if (!supa) return null;
  const { data } = await supa.auth.getSession();
  return data.session?.access_token ?? null;
}
