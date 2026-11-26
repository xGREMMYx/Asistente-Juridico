import { ExternalLink } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";

export const metadata = { title: "Jurisprudencia" };

const FUENTES = [
  { nombre: "Poder Judicial de Chile", url: "https://www.pjud.cl/" },
  { nombre: "Biblioteca del Congreso Nacional", url: "https://www.bcn.cl/leychile/" },
];

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Jurisprudencia" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      <Tarjeta titulo="Consulta de jurisprudencia">
        <p className="text-sm leading-relaxed">
          Esta primera versión no tiene un índice de sentencias conectado. Para evitar citas ficticias, utiliza las búsquedas oficiales.
        </p>
        <ul className="mt-4 space-y-2">
          {FUENTES.map((f) => (
            <li key={f.url}>
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-enlace"
              >
                {f.nombre} <ExternalLink size={14} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-suave">Próxima etapa: buscador por rol, tribunal, materia y fecha con enlaces verificables.</p>
      </Tarjeta>
    </>
  );
}
