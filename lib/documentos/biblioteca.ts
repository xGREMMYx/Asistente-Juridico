import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaginaEncontrada, TipoDocumento } from "@/lib/chat/tipos";

export const BUCKET = "documentos";
const PAGINAS_POR_BUSQUEDA = 6;

interface FilaBusqueda {
  documento_id: string;
  pagina: number;
  texto: string;
  tipo: TipoDocumento;
  titulo: string;
  organismo: string;
  identificador: string;
  fecha: string;
  url_oficial: string;
}

export async function buscarDocumentos(supabase: SupabaseClient, consulta: string, tipo?: TipoDocumento): Promise<PaginaEncontrada[]> {
  const { data, error } = await supabase.rpc("buscar_documentos", {
    consulta,
    filtro_tipo: tipo ?? null,
    limite: PAGINAS_POR_BUSQUEDA,
  });
  if (error) throw new Error(`Búsqueda en la biblioteca: ${error.message}`);
  return ((data ?? []) as FilaBusqueda[]).map((f) => ({
    documentoId: f.documento_id,
    tipo: f.tipo,
    titulo: f.titulo,
    organismo: f.organismo,
    identificador: f.identificador,
    fecha: f.fecha,
    url: f.url_oficial,
    pagina: f.pagina,
    texto: f.texto,
  }));
}

/** Nombre legible para el PDF descargado, sin caracteres que rompan rutas o cabeceras. */
export function nombreArchivo(titulo: string, fecha: string): string {
  const base = titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "documento"}-${fecha}.pdf`;
}
