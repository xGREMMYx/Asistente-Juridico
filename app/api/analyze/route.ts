import { ARTICULOS } from "@/lib/data/articulos";
import { SolicitudAnalisis } from "@/lib/ia/esquema";
import { construirPrompt } from "@/lib/ia/prompt";
import { crearLimitador } from "@/lib/ia/limitador";
import { generarInforme, MODELO_POR_DEFECTO } from "@/lib/ia/gemini";
import type { MotivoFallback, RespuestaAnalisis } from "@/lib/ia/tipos";

const limitar = crearLimitador({ max: 5, ventanaMs: 3_600_000 });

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

  if (!limitar(ipDe(req)).ok) return fallo(429, "limite", "Límite de análisis por hora alcanzado.");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallo(503, "sin_clave", "IA no configurada.");

  const { materia, hechos } = datos.data;
  try {
    const answer = await generarInforme(construirPrompt(materia, hechos), {
      apiKey,
      model: process.env.GEMINI_MODEL || MODELO_POR_DEFECTO,
    });
    const sources = ARTICULOS[materia].map((a) => ({ title: a.cita, url: a.url }));
    return Response.json({ answer, sources } satisfies RespuestaAnalisis);
  } catch (e) {
    if (e instanceof Error && e.name === "ErrorCuota") return fallo(503, "cuota", "Cuota de IA agotada.");
    console.error("Error al consultar Gemini:", e instanceof Error ? e.message : e);
    return fallo(502, "proveedor", "La IA no respondió correctamente.");
  }
}
