import { autenticar, supabaseAdmin } from "@/lib/supabase/servidor";
import { cuotaMensual, mesActual } from "@/lib/ia/cuota";

function noAutorizado(motivo: "sin_configurar" | "sin_sesion") {
  return motivo === "sin_configurar"
    ? Response.json({ error: "Cuentas no habilitadas." }, { status: 503 })
    : Response.json({ error: "Inicia sesión." }, { status: 401 });
}

/** Uso de IA del mes y cuota del usuario. */
export async function GET(req: Request) {
  const auth = await autenticar(req);
  if (!auth.ok) return noAutorizado(auth.motivo);
  const { data, error } = await auth.supabase.from("uso_ia").select("cantidad").eq("mes", mesActual()).maybeSingle();
  if (error) return Response.json({ error: "No se pudo leer el uso." }, { status: 502 });
  return Response.json({ usoIa: data?.cantidad ?? 0, cuotaIa: cuotaMensual() });
}

/** Elimina la cuenta y, en cascada, todos sus datos (derecho de supresión). */
export async function DELETE(req: Request) {
  const auth = await autenticar(req);
  if (!auth.ok) return noAutorizado(auth.motivo);
  const admin = supabaseAdmin();
  if (!admin) return Response.json({ error: "Eliminación de cuentas no configurada (falta SUPABASE_SECRET_KEY)." }, { status: 503 });
  const { error } = await admin.auth.admin.deleteUser(auth.usuario.id);
  if (error) {
    console.error("No se pudo eliminar la cuenta:", error.message);
    return Response.json({ error: "No se pudo eliminar la cuenta." }, { status: 502 });
  }
  return new Response(null, { status: 204 });
}
