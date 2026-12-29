import { z } from "zod";

/** Sitios oficiales desde los que se aceptan documentos (incluye sus subdominios). */
export const FUENTES_OFICIALES = [
  "bcn.cl",
  "leychile.cl",
  "diariooficial.interior.gob.cl",
  "pjud.cl",
  "tribunalconstitucional.cl",
  "tcchile.cl",
  "dt.gob.cl",
] as const;

export function esFuenteOficial(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  return FUENTES_OFICIALES.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`));
}

const texto = z.string().trim().min(1).max(300);

/** Una entrada de documentos.json. */
export const EntradaCatalogo = z
  .object({
    archivo: z.string().regex(/^[^\\/]+\.pdf$/i, "debe ser el nombre de un PDF de la misma carpeta"),
    tipo: z.enum(["jurisprudencia", "normativa"]),
    titulo: texto,
    organismo: texto,
    identificador: texto,
    fecha: z.iso.date("debe tener el formato AAAA-MM-DD"),
    url: z.string().refine(esFuenteOficial, `debe ser un enlace https de una fuente oficial (${FUENTES_OFICIALES.join(", ")})`),
  })
  .strict();

export type EntradaCatalogo = z.infer<typeof EntradaCatalogo>;

/** Menos texto que esto por página, en promedio, indica un PDF escaneado (solo imágenes). */
const MIN_CARACTERES_POR_PAGINA = 40;

export function pareceEscaneado(paginas: string[]): boolean {
  const total = paginas.reduce((s, p) => s + p.trim().length, 0);
  return total < paginas.length * MIN_CARACTERES_POR_PAGINA;
}

/** Postgres no admite el carácter nulo que traen algunos PDF; además se unen palabras cortadas al final de línea. */
export function limpiarTexto(t: string): string {
  return t
    .replace(/\u0000/g, "")
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, "$1$2")
    .replace(/[ \t]+/g, " ")
    .trim();
}
