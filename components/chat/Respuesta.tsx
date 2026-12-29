"use client";

import { Check, Copy } from "lucide-react";
import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { Referencias } from "@/components/chat/Referencias";
import { Aviso } from "@/components/ui/Aviso";
import { fragmentos, textoParaCopiar } from "@/lib/chat/marcas";
import type { FiltroTipo } from "@/lib/chat/referencias";
import type { Mensaje } from "@/lib/chat/tipos";

export function Respuesta({ mensaje }: { mensaje: Mensaje }) {
  const base = useId();
  const [filtro, setFiltro] = useState<FiltroTipo>("todos");
  const [copiado, setCopiado] = useState(false);
  const referencias = mensaje.referencias ?? [];
  const idTarjeta = (n: number) => `${base}-ref-${n}`;

  function irAReferencia(n: number) {
    // El filtro puede estar ocultando la tarjeta citada.
    flushSync(() => setFiltro("todos"));
    const tarjeta = document.getElementById(idTarjeta(n));
    tarjeta?.scrollIntoView({ block: "center" });
    tarjeta?.focus({ preventScroll: true });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(mensaje.texto, referencias));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <article aria-label="Respuesta" className="rounded-xl border border-borde bg-white p-4 sm:p-5">
      <TextoConCitas texto={mensaje.texto} citables={new Map(referencias.map((r) => [r.n, r.titulo]))} onCita={irAReferencia} />
      <button
        type="button"
        onClick={copiar}
        className="no-imprimir mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-suave hover:bg-chip"
      >
        {copiado ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copiado ? "Copiado" : "Copiar respuesta"}
      </button>
      {referencias.length > 0 ? (
        <Referencias referencias={referencias} filtro={filtro} onFiltro={setFiltro} idTarjeta={idTarjeta} />
      ) : (
        <Aviso className="mt-3">Esta respuesta no cita documentos de la biblioteca. Verifícala en las fuentes oficiales antes de usarla.</Aviso>
      )}
    </article>
  );
}

/** Texto plano (sin HTML ni Markdown) con las citas como botones. */
export function TextoConCitas({ texto, citables, onCita }: { texto: string; citables?: Map<number, string>; onCita?: (n: number) => void }) {
  return (
    <div className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
      {fragmentos(texto).map((f, i) => {
        if (f.tipo === "texto") return <span key={i}>{f.texto}</span>;
        const titulo = citables?.get(f.n);
        // Mientras llega la respuesta aún no hay tarjetas a las que ir.
        if (!titulo || !onCita) return <span key={i} className="text-xs text-suave">{` [${f.n}, p. ${f.pagina}]`}</span>;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onCita(f.n)}
            aria-label={`Ver referencia ${f.n}: ${titulo}, página ${f.pagina}`}
            className="ml-1 rounded bg-chip px-1.5 text-xs font-medium whitespace-nowrap text-enlace hover:bg-[#dde5ef]"
          >
            {f.n}, p. {f.pagina}
          </button>
        );
      })}
    </div>
  );
}
