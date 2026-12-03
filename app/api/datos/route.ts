import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { autenticar } from "@/lib/supabase/servidor";
import { crearGestorClaves } from "@/lib/cifrado/gestor";
import { crearAlmacenClaves, type AlmacenClaves } from "@/lib/cifrado/claves-usuario";
import { BorrarDatos, SubirDatos } from "@/lib/datos/esquema";
import { cifrarActividad, cifrarCausa, descifrarActividad, descifrarCausa, type FilaCausaCifrada } from "@/lib/datos/filas-cifradas";
import type { FilaActividad } from "@/lib/datos/filas";

/**
 * Datos de la cuenta (causas y actividad). Todo pasa por aquí para que el servidor cifre antes de
 * guardar en Supabase y descifre al leer; el navegador nunca ve la clave.
 *   GET    ?limite=N   descarga (N limita la actividad; sin N, todo: exportación)
 *   PUT    { causas, actividad }   crea o actualiza
 *   DELETE { causas, actividad }   ids a borrar
 */

const COLUMNAS_CAUSA = "id, caratula, rol, materia, tribunal, estado, cliente, fecha_ingreso, notas, plazos, audiencias";
const COLUMNAS_ACTIVIDAD = "id, tipo, materia, titulo, fecha, causa_id, modo, contenido";
const MAX_LIMITE = 1_000;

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

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

type Contexto = { supabase: SupabaseClient; usuarioId: string; clave: Buffer };

/** Autentica, exige cifrado configurado y entrega la clave de datos del usuario. */
async function preparar(req: Request): Promise<Contexto | Response> {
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

async function leerCuerpo<T>(req: Request, esquema: z.ZodType<T>): Promise<T | Response> {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return error(400, "El cuerpo debe ser JSON.");
  }
  const r = esquema.safeParse(cuerpo);
  return r.success ? r.data : error(400, "Datos inválidos.");
}

export async function GET(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, usuarioId, clave } = ctx;

  const param = new URL(req.url).searchParams.get("limite");
  const limite = param ? Math.min(MAX_LIMITE, Math.max(1, Number.parseInt(param, 10) || MAX_LIMITE)) : MAX_LIMITE;

  const [c, a] = await Promise.all([
    supabase.from("causas").select(COLUMNAS_CAUSA).eq("user_id", usuarioId).order("created_at", { ascending: false }),
    supabase.from("actividad").select(COLUMNAS_ACTIVIDAD).eq("user_id", usuarioId).order("fecha", { ascending: false }).limit(limite),
  ]);
  if (c.error || a.error) {
    console.error("Error al leer datos:", (c.error ?? a.error)?.message);
    return error(502, "No se pudieron leer los datos.");
  }

  try {
    return Response.json({
      causas: (c.data as FilaCausaCifrada[]).map((f) => descifrarCausa(clave, usuarioId, f)),
      actividad: (a.data as FilaActividad[]).map((f) => descifrarActividad(clave, usuarioId, f)),
    });
  } catch (e) {
    // Falla completo en vez de omitir filas: el cliente conserva su copia local y no pierde nada.
    console.error("Dato que no se pudo descifrar:", e instanceof Error ? e.message : e);
    return error(500, "Hay datos que no se pudieron descifrar.");
  }
}

export async function PUT(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const datos = await leerCuerpo(req, SubirDatos);
  if (datos instanceof Response) return datos;
  const { supabase, usuarioId, clave } = ctx;

  const conUsuario = <T extends object>(f: T) => ({ ...f, user_id: usuarioId });
  if (datos.causas.length) {
    const filas = datos.causas.map((x) => conUsuario(cifrarCausa(clave, usuarioId, x)));
    const { error: e } = await supabase.from("causas").upsert(filas, { onConflict: "user_id,id" });
    if (e) return falloEscritura(e.message);
  }
  if (datos.actividad.length) {
    const filas = datos.actividad.map((x) => conUsuario(cifrarActividad(clave, usuarioId, x)));
    const { error: e } = await supabase.from("actividad").upsert(filas, { onConflict: "user_id,id" });
    if (e) return falloEscritura(e.message);
  }
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request) {
  const ctx = await preparar(req);
  if (ctx instanceof Response) return ctx;
  const datos = await leerCuerpo(req, BorrarDatos);
  if (datos instanceof Response) return datos;
  const { supabase, usuarioId } = ctx;

  for (const tabla of ["causas", "actividad"] as const) {
    if (!datos[tabla].length) continue;
    const { error: e } = await supabase.from(tabla).delete().eq("user_id", usuarioId).in("id", datos[tabla]);
    if (e) return falloEscritura(e.message);
  }
  return new Response(null, { status: 204 });
}

function falloEscritura(detalle: string) {
  console.error("Error al guardar datos:", detalle);
  return error(502, "No se pudieron guardar los datos.");
}
