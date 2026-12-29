"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { NoEncontrado } from "@/components/ui/NoEncontrado";
import { AccionesTexto } from "@/components/ui/AccionesTexto";
import { useLexStore } from "@/lib/store";
import { useDatosListos } from "@/lib/use-hidratado";
import { formatearFechaHora } from "@/lib/fechas";

export function VisorActividad() {
  const id = useSearchParams().get("id") ?? "";
  const registro = useLexStore((s) => s.actividad.find((a) => a.id === id));
  const causa = useLexStore((s) => s.causas.find((c) => c.id === registro?.causaId));
  const listos = useDatosListos(useLexStore((s) => s.inicializado));

  if (!listos) return <Esqueleto filas={2} />;
  if (!registro) {
    return (
      <NoEncontrado
        titulo="Registro no encontrado"
        texto="Solo se conservan los últimos 50 análisis y escritos de este navegador."
        href="/dashboard"
        enlace="Volver al dashboard"
      />
    );
  }

  const tipo = registro.tipo === "analisis" ? `Análisis ${registro.modo === "ia" ? "con IA" : "local"}` : "Escrito";

  return (
    <>
      <EncabezadoPagina titulo={registro.titulo} subtitulo={`${tipo} · ${formatearFechaHora(registro.fecha)}`} />
      <Tarjeta>
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <Etiqueta>{registro.materia}</Etiqueta>
          {causa ? (
            <Link href={`/causa?id=${encodeURIComponent(causa.id)}`} className="text-enlace">
              {causa.caratula}
            </Link>
          ) : (
            <span className="text-suave">Sin causa asociada</span>
          )}
        </div>
        <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap">{registro.contenido}</pre>
        <AccionesTexto texto={registro.contenido} />
      </Tarjeta>
    </>
  );
}
