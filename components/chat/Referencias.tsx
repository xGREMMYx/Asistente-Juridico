"use client";

import { ArrowDown, ArrowUp, Download, ExternalLink, FileText } from "lucide-react";
import { useState } from "react";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { ErrorChat, enlacesDocumento } from "@/lib/chat/cliente";
import { ordenarReferencias, type CriterioOrden, type FiltroTipo, type Sentido } from "@/lib/chat/referencias";
import { ETIQUETA_TIPO, type Referencia } from "@/lib/chat/tipos";
import { formatearFecha } from "@/lib/fechas";

const FILTROS: { valor: FiltroTipo; etiqueta: string }[] = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "jurisprudencia", etiqueta: "Jurisprudencia" },
  { valor: "normativa", etiqueta: "Normativa" },
];

function seguirEnlace(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.click();
}

export function Referencias({
  referencias,
  filtro,
  onFiltro,
  idTarjeta,
}: {
  referencias: Referencia[];
  filtro: FiltroTipo;
  onFiltro: (f: FiltroTipo) => void;
  /** Id del elemento de cada tarjeta, para llegar a ella desde la cita en el texto. */
  idTarjeta: (n: number) => string;
}) {
  const [criterio, setCriterio] = useState<CriterioOrden>("relevancia");
  const [sentido, setSentido] = useState<Sentido>("desc");
  const visibles = ordenarReferencias(referencias, filtro, criterio, sentido);
  const total = (f: FiltroTipo) => (f === "todos" ? referencias.length : referencias.filter((r) => r.tipo === f).length);
  const IconoSentido = sentido === "asc" ? ArrowUp : ArrowDown;

  return (
    <section aria-label="Referencias" className="mt-4 border-t border-borde pt-4">
      <h3 className="text-sm font-semibold">Referencias</h3>
      <div className="no-imprimir mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Filtrar por tipo" className="flex flex-wrap gap-1">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              type="button"
              aria-pressed={filtro === f.valor}
              onClick={() => onFiltro(f.valor)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-marino ${
                filtro === f.valor ? "bg-marino text-white" : "bg-chip text-marino hover:bg-[#dde5ef]"
              }`}
            >
              {f.etiqueta} ({total(f.valor)})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-1.5 text-xs text-suave">
            Ordenar por
            <select
              value={criterio}
              onChange={(e) => setCriterio(e.target.value as CriterioOrden)}
              className="rounded-lg border border-campo bg-white px-2 py-1.5 text-xs text-texto"
            >
              <option value="relevancia">Relevancia</option>
              <option value="fecha">Fecha</option>
              <option value="titulo">Título</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setSentido(sentido === "asc" ? "desc" : "asc")}
            className="inline-flex items-center gap-1 rounded-lg border border-campo bg-white px-2 py-1.5 text-xs hover:bg-chip"
          >
            <IconoSentido size={13} aria-hidden /> {sentido === "asc" ? "Ascendente" : "Descendente"}
          </button>
        </div>
      </div>
      {visibles.length === 0 ? (
        <p className="mt-3 text-sm text-suave">Esta respuesta no usa documentos de este tipo.</p>
      ) : (
        <ul aria-label="Documentos citados" className="mt-3 grid gap-2">
          {visibles.map((r) => (
            <TarjetaReferencia key={r.documentoId} id={idTarjeta(r.n)} referencia={r} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TarjetaReferencia({ referencia: r, id }: { referencia: Referencia; id: string }) {
  const [estado, setEstado] = useState<"listo" | "abriendo" | { error: string }>("listo");

  async function abrir(pagina?: number) {
    // La pestaña se abre antes de esperar al servidor: si no, el navegador la bloquea como emergente.
    const pestana = pagina === undefined ? null : window.open("", "_blank");
    if (pestana) pestana.opener = null;
    setEstado("abriendo");
    try {
      const enlaces = await enlacesDocumento(r.documentoId);
      if (pagina === undefined) seguirEnlace(enlaces.descargar);
      else {
        const destino = `${enlaces.ver}#page=${pagina}`;
        if (pestana) pestana.location.href = destino;
        else seguirEnlace(destino);
      }
      setEstado("listo");
    } catch (e) {
      pestana?.close();
      setEstado({ error: e instanceof ErrorChat && e.motivo !== "proveedor" && e.motivo !== "no_encontrada" ? e.message : "El PDF no está disponible en este momento." });
    }
  }

  const accion = "inline-flex items-center gap-1.5 text-xs font-medium text-enlace hover:underline disabled:opacity-60";
  return (
    <li id={id} tabIndex={-1} className="scroll-mt-6 rounded-lg border border-borde p-3 focus:border-marino-claro focus:outline-none">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium">
          <span className="text-suave">[{r.n}]</span> {r.titulo}
        </p>
        <Etiqueta>{ETIQUETA_TIPO[r.tipo]}</Etiqueta>
      </div>
      <p className="mt-0.5 text-xs text-suave">
        {r.identificador} · {r.organismo} · <time dateTime={r.fecha}>{formatearFecha(r.fecha)}</time>
      </p>
      <ul className="mt-2 space-y-2">
        {r.citas.map((c) => (
          <li key={c.pagina} className="text-xs leading-relaxed">
            <button type="button" className={accion} disabled={estado === "abriendo"} onClick={() => abrir(c.pagina)}>
              <FileText size={13} aria-hidden /> Ver página {c.pagina}
            </button>
            <blockquote className="mt-0.5 line-clamp-3 border-l-2 border-borde pl-2 text-suave">{c.extracto}</blockquote>
          </li>
        ))}
      </ul>
      <div className="no-imprimir mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={estado === "abriendo"}
          onClick={() => abrir()}
          aria-label={`Descargar ${r.titulo}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-chip px-3 py-2 text-xs font-medium text-marino hover:bg-[#dde5ef] disabled:opacity-60"
        >
          <Download size={14} aria-hidden /> Descargar PDF
        </button>
        <a href={r.url} target="_blank" rel="noopener noreferrer" className={accion}>
          Fuente oficial <ExternalLink size={12} aria-hidden />
        </a>
      </div>
      {typeof estado === "object" && (
        <p role="alert" className="mt-2 text-xs text-peligro">
          {estado.error}
        </p>
      )}
    </li>
  );
}
