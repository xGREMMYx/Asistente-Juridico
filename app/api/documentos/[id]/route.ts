import { error } from "@/lib/datos/contexto";
import { BUCKET, nombreArchivo } from "@/lib/documentos/biblioteca";
import { autenticar } from "@/lib/supabase/servidor";

const VIGENCIA_S = 120;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Enlaces temporales al PDF de un documento de la biblioteca: uno para verlo y otro para descargarlo. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(req);
  if (!auth.ok) return auth.motivo === "sin_configurar" ? error(503, "Cuentas no habilitadas.") : error(401, "Inicia sesión.");
  const { id } = await params;
  if (!UUID.test(id)) return error(404, "Documento no encontrado.");

  const { data, error: e } = await auth.supabase.from("documentos").select("titulo, fecha, archivo").eq("id", id).maybeSingle();
  if (e) return error(502, "No se pudo leer el documento.");
  if (!data) return error(404, "Documento no encontrado.");

  const bucket = auth.supabase.storage.from(BUCKET);
  const [ver, descargar] = await Promise.all([
    bucket.createSignedUrl(data.archivo, VIGENCIA_S),
    bucket.createSignedUrl(data.archivo, VIGENCIA_S, { download: nombreArchivo(data.titulo, data.fecha) }),
  ]);
  if (ver.error || descargar.error) {
    console.error("No se pudo firmar el PDF:", (ver.error ?? descargar.error)?.message);
    return error(502, "El PDF no está disponible.");
  }
  return Response.json({ ver: ver.data.signedUrl, descargar: descargar.data.signedUrl }, { headers: { "cache-control": "no-store" } });
}
