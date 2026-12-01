import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const opcionesServidor = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

function tokenDe(req: Request): string | null {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  return m?.[1]?.trim() || null;
}

export type ResultadoAutenticacion =
  | { ok: true; usuario: User; supabase: SupabaseClient }
  | { ok: false; motivo: "sin_configurar" | "sin_sesion" };

/**
 * Valida el token `Authorization: Bearer` contra Supabase y devuelve un cliente que actúa
 * como ese usuario (Row Level Security aplica igual que en el navegador).
 */
export async function autenticar(req: Request): Promise<ResultadoAutenticacion> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) return { ok: false, motivo: "sin_configurar" };

  const token = tokenDe(req);
  if (!token) return { ok: false, motivo: "sin_sesion" };

  const supabase = createClient(url, clave, {
    ...opcionesServidor,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return { ok: false, motivo: "sin_sesion" };
  return { ok: true, usuario: data.user, supabase };
}

/** Cliente con la clave secreta: solo para tareas de administración (eliminar cuentas). Nunca en el navegador. */
export function supabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secreta) return null;
  return createClient(url, secreta, opcionesServidor);
}
