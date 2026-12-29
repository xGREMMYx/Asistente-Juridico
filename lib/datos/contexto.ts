import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { autenticar } from "@/lib/supabase/servidor";
import { crearGestorClaves } from "@/lib/cifrado/gestor";
import { crearAlmacenClaves, type AlmacenClaves } from "@/lib/cifrado/claves-usuario";

/** Lo común a las rutas que guardan datos cifrados del usuario. Solo servidor. */

let almacen: AlmacenClaves | null | undefined;

/** Se crea al primer uso (no al importar), para que un error de configuración responda 503 y no tumbe el build. */
function obtenerAlmacen(): AlmacenClaves | null {
  if (almacen === undefined) {
    try {
      const gestor = crearGestorClaves();
      almacen = gestor ? crearAlmacenClaves(gestor) : null;
    } catch (e) {
      console.error("Configuración de cifrado inválida:", e instanceof Error ? e.message : e);
      almacen = null;
    }
  }
  return almacen;
}

export const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

export type Contexto = { supabase: SupabaseClient; usuarioId: string; clave: Buffer };

/** Autentica, exige cifrado configurado y entrega la clave de datos del usuario. */
export async function preparar(req: Request): Promise<Contexto | Response> {
  const auth = await autenticar(req);
  if (!auth.ok) return auth.motivo === "sin_configurar" ? error(503, "Cuentas no habilitadas.") : error(401, "Inicia sesión.");
  const alm = obtenerAlmacen();
  if (!alm) return error(503, "Cifrado no configurado en el servidor.");
  try {
    return { supabase: auth.supabase, usuarioId: auth.usuario.id, clave: await alm.obtener(auth.supabase, auth.usuario.id) };
  } catch (e) {
    console.error("No se pudo obtener la clave de datos:", e instanceof Error ? e.message : e);
    return error(503, "Servicio de cifrado no disponible.");
  }
}

export async function leerCuerpo<T>(req: Request, esquema: z.ZodType<T>): Promise<T | Response> {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return error(400, "El cuerpo debe ser JSON.");
  }
  const r = esquema.safeParse(cuerpo);
  return r.success ? r.data : error(400, "Datos inválidos.");
}
