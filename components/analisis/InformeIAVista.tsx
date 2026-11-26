import { ExternalLink } from "lucide-react";
import { Aviso } from "@/components/ui/Aviso";
import { AccionesTexto } from "@/components/ui/AccionesTexto";
import type { FuenteAnalisis } from "@/lib/ia/tipos";

export function textoInformeIA(answer: string, sources: FuenteAnalisis[]): string {
  const fuentes = sources.map((s) => `- ${s.title}: ${s.url}`).join("\n");
  return `${answer}\n\nFUENTES CONSULTADAS\n${fuentes || "(sin fuentes verificables)"}`;
}

export function InformeIAVista({ answer, sources }: { answer: string; sources: FuenteAnalisis[] }) {
  return (
    <article>
      <h2 className="text-lg font-semibold">Informe jurídico asistido por IA</h2>
      <Aviso className="mt-3">Verifica cada artículo y su vigencia en la fuente enlazada. No sustituye la revisión profesional.</Aviso>
      <div className="mt-4 text-sm leading-relaxed whitespace-pre-wrap">{answer}</div>
      <h3 className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wide text-suave">Fuentes consultadas</h3>
      {sources.length === 0 ? (
        <p className="text-sm text-suave">No se recibieron fuentes verificables. No utilices citas sin comprobar.</p>
      ) : (
        <ul className="space-y-2">
          {sources.map((s) => (
            <li key={s.url + s.title} className="rounded-lg border border-borde p-3 text-sm">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-enlace">
                {s.title} <ExternalLink size={12} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
      <AccionesTexto texto={textoInformeIA(answer, sources)} etiquetaCopiar="Copiar informe" />
    </article>
  );
}
