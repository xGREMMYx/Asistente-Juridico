import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { crearGestorClaves, type GestorClaves } from "@/lib/cifrado/gestor";

/** Cliente con la clave secreta (salta RLS): los scripts recorren los datos de todos los usuarios. */
export function clienteAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secreta) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.");
  return createClient(url, secreta, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function gestorObligatorio(): GestorClaves {
  const gestor = crearGestorClaves();
  if (!gestor) throw new Error("Cifrado no configurado: define CIFRADO_CLAVE_MAESTRA (o CIFRADO_PROVEEDOR=openbao y OPENBAO_*).");
  return gestor;
}

/** Recorre una tabla completa en páginas, con orden estable. */
export async function* paginas<T>(supabase: SupabaseClient, tabla: string, columnas: string, orden: string[], tamano = 500) {
  for (let desde = 0; ; desde += tamano) {
    let q = supabase.from(tabla).select(columnas);
    for (const o of orden) q = q.order(o, { ascending: true });
    const { data, error } = await q.range(desde, desde + tamano - 1);
    if (error) throw new Error(`No se pudo leer ${tabla}: ${error.message}`);
    if (!data?.length) return;
    yield data as T[];
    if (data.length < tamano) return;
  }
}
