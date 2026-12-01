import { ARTICULOS } from "@/lib/data/articulos";
import { SolicitudAnalisis } from "@/lib/ia/esquema";
import { construirPrompt } from "@/lib/ia/prompt";
import { crearLimitador } from "@/lib/ia/limitador";
import { cuotaMensual } from "@/lib/ia/cuota";
import { ErrorCuota, ErrorRechazo, obtenerProveedor } from "@/lib/ia/proveedor";
import { autenticar, supabaseAdmin } from "@/lib/supabase/servidor";
import type { MotivoFallback, RespuestaAnalisis } from "@/lib/ia/tipos";

// Claude con razonamiento puede tardar; el cliente espera algo más (95 s).
export const maxDuration = 90;

/** Demo pública sin cuentas: límite por IP. */
const limitarIp = crearLimitador({ max: 5, ventanaMs: 3_600_000 });
/** Con cuentas: freno contra ráfagas; el tope real es la cuota mensual en la base de datos. */
const limitarUsuario = crearLimitador({ max: 5, ventanaMs: 60_000 });

function fallo(status: number, motivo: MotivoFallback, error: string) {
  return Response.json({ error, fallback: true, motivo } satisfies RespuestaAnalisis, { status });
}

function ipDe(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
}

export async function POST(req: Request) {
  let cuerpo: unknown;
  try {
    cuerpo = await req.json();
  } catch {
    return fallo(400, "invalido", "El cuerpo debe ser JSON.");
  }
  const datos = SolicitudAnalisis.safeParse(cuerpo);
  if (!datos.success) return fallo(400, "invalido", "Materia o relato inválidos.");

  const proveedor = await obtenerProveedor();
  if (!proveedor) return fallo(503, "sin_clave", "IA no configurada.");

  // Con Supabase configurado, la IA es solo para cuentas y cuenta contra su cuota mensual.
  const auth = await autenticar(req);
  let devolverCuota: (() => Promise<void>) | undefined;
  if (auth.ok) {
    if (!limitarUsuario(auth.usuario.id).ok) return fallo(429, "limite", "Demasiados análisis seguidos.");
    const { data: uso, error } = await auth.supabase.rpc("consumir_cuota_ia", { limite: cuotaMensual() });
    if (error) {
      console.error("Error al consumir cuota de IA:", error.message);
      return fallo(503, "proveedor", "No se pudo verificar la cuota.");
    }
    if (uso === -1) return fallo(429, "cuota_usuario", "Cuota mensual de IA agotada.");
    const uid = auth.usuario.id;
    devolverCuota = async () => {
      const { error: e } = (await supabaseAdmin()?.rpc("devolver_cuota_ia", { uid })) ?? {};
      if (e) console.error("No se pudo devolver la cuota de IA:", e.message);
    };
  } else if (auth.motivo === "sin_sesion") {
    return fallo(401, "sin_sesion", "Inicia sesión para usar la IA.");
  } else if (!limitarIp(ipDe(req)).ok) {
    return fallo(429, "limite", "Límite de análisis por hora alcanzado.");
  }

  const { materia, hechos } = datos.data;
  try {
    const answer = await proveedor.generar(construirPrompt(materia, hechos));
    const sources = ARTICULOS[materia].map((a) => ({ title: a.cita, url: a.url }));
    return Response.json({ answer, sources } satisfies RespuestaAnalisis);
  } catch (e) {
    await devolverCuota?.();
    // Por nombre y no instanceof: el proveedor se carga con import() y la clase puede venir de otra instancia del módulo.
    const nombre = e instanceof Error ? e.name : "";
    if (nombre === new ErrorCuota().name) return fallo(503, "cuota", "Cuota del proveedor de IA agotada.");
    if (nombre === new ErrorRechazo().name) return fallo(502, "proveedor", "El modelo declinó responder.");
    console.error(`Error al consultar ${proveedor.nombre}:`, e instanceof Error ? e.message : e);
    return fallo(502, "proveedor", "La IA no respondió correctamente.");
  }
}
