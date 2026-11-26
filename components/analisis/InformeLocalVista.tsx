import { ExternalLink } from "lucide-react";
import { Aviso } from "@/components/ui/Aviso";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { AccionesTexto } from "@/components/ui/AccionesTexto";
import { informeLocalATexto, type InformeLocal } from "@/lib/analisis-local";

function Subtitulo({ children }: { children: string }) {
  return <h3 className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wide text-suave">{children}</h3>;
}

export function InformeLocalVista({ informe }: { informe: InformeLocal }) {
  return (
    <article>
      <h2 className="text-lg font-semibold">Informe preliminar · {informe.materia}</h2>
      <Aviso className="mt-3">
        Pauta de demostración. Incluye referencias legales y una ruta orientativa para alimentos cuando se detecta esa materia; no es
        análisis por IA ni verifica automáticamente vigencia o plazos.
      </Aviso>

      <Subtitulo>Posible ruta jurídica</Subtitulo>
      <p className="text-sm leading-relaxed">{informe.accion}</p>

      <Subtitulo>Pasos orientativos</Subtitulo>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
        {informe.pasos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>

      <Subtitulo>Documentos a revisar</Subtitulo>
      <ul className="space-y-1.5 text-sm">
        {informe.documentos.map((d) => (
          <li key={d}>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-marino" />
              {d}
            </label>
          </li>
        ))}
      </ul>

      <Subtitulo>Ideas de medios de prueba</Subtitulo>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {informe.prueba.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      {informe.rutaAlimentos && (
        <>
          <Subtitulo>{informe.rutaAlimentos.titulo}</Subtitulo>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            {informe.rutaAlimentos.pasos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <Subtitulo>Prueba sugerida y hecho a acreditar</Subtitulo>
          <dl className="space-y-1.5 rounded-lg border border-borde p-3 text-sm">
            {informe.rutaAlimentos.prueba.map((p) => (
              <div key={p.hecho}>
                <dt className="inline font-semibold">{p.hecho}: </dt>
                <dd className="inline">{p.medios}</dd>
              </div>
            ))}
          </dl>
          <Aviso className="mt-3">{informe.rutaAlimentos.aviso}</Aviso>
        </>
      )}

      <Subtitulo>Artículos legales para revisar</Subtitulo>
      <p className="mb-2 text-xs text-suave">
        Referencias iniciales con enlaces a fuentes oficiales. Verificar vigencia, redacción exacta y pertinencia antes de usar en un
        escrito.
      </p>
      <ul className="space-y-2">
        {informe.articulos.map((a) => (
          <li key={a.cita} className="rounded-lg border border-borde p-3 text-sm">
            <strong className="block">{a.cita}</strong>
            <span className="block text-xs text-suave">{a.descripcion}</span>
            <a
              href={a.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${a.cita}: consultar texto oficial`}
              className="mt-1 inline-flex items-center gap-1 text-xs text-enlace"
            >
              Consultar texto oficial <ExternalLink size={12} aria-hidden />
            </a>
          </li>
        ))}
      </ul>

      <Subtitulo>Otras normas para consultar</Subtitulo>
      <div className="flex flex-wrap gap-1.5">
        {informe.fuentes.map((f) => (
          <Etiqueta key={f}>{f}</Etiqueta>
        ))}
      </div>

      <Subtitulo>Preguntas pendientes</Subtitulo>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {informe.preguntas.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      <AccionesTexto texto={informeLocalATexto(informe)} etiquetaCopiar="Copiar pauta" />
    </article>
  );
}
