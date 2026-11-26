"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FileText, Pencil, ScanSearch, Trash2 } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Boton, BotonEnlace } from "@/components/ui/Boton";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { NoEncontrado } from "@/components/ui/NoEncontrado";
import { DialogoConfirmar } from "@/components/ui/Dialogo";
import { AvisoDatos } from "@/components/causas/AvisoDatos";
import { FormularioCausa } from "@/components/causas/FormularioCausa";
import { SeccionPlazos } from "@/components/causas/SeccionPlazos";
import { SeccionAudiencias } from "@/components/causas/SeccionAudiencias";
import { obtenerStore, useLexStore } from "@/lib/store";
import { useDatosListos, useHoy } from "@/lib/use-hidratado";
import { formatearFecha, formatearFechaHora } from "@/lib/fechas";
import { ETIQUETA_ESTADO } from "@/lib/types";

export function DetalleCausa() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const causa = useLexStore((s) => s.causas.find((c) => c.id === id));
  const todaActividad = useLexStore((s) => s.actividad);
  const listos = useDatosListos(useLexStore((s) => s.inicializado));
  const hoy = useHoy();
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  if (!listos || !hoy) return <Esqueleto filas={3} />;
  if (!causa) {
    return (
      <NoEncontrado
        titulo="Causa no encontrada"
        texto="Puede haber sido eliminada o los datos de este navegador se borraron."
        href="/causas"
        enlace="Volver a causas"
      />
    );
  }

  const actividad = todaActividad.filter((a) => a.causaId === causa.id);
  const consulta = `?causa=${encodeURIComponent(causa.id)}`;

  return (
    <>
      <EncabezadoPagina
        titulo={causa.caratula}
        subtitulo={[causa.rol, causa.tribunal].filter(Boolean).join(" · ")}
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setEditando(true)}>
              <Pencil size={15} aria-hidden /> Editar
            </Boton>
            <BotonEnlace href={`/analizar${consulta}`} variante="secundario">
              <ScanSearch size={15} aria-hidden /> Analizar esta causa
            </BotonEnlace>
            <BotonEnlace href={`/redactar${consulta}`} variante="secundario">
              <FileText size={15} aria-hidden /> Redactar escrito
            </BotonEnlace>
            <Boton variante="secundario" onClick={() => setConfirmar(true)} aria-label="Eliminar causa">
              <Trash2 size={15} aria-hidden /> Eliminar
            </Boton>
          </>
        }
      />
      <AvisoDatos />

      {editando ? (
        <Tarjeta titulo="Editar causa" className="mb-4">
          <FormularioCausa
            inicial={causa}
            onGuardar={(d) => {
              obtenerStore().getState().actualizarCausa(causa.id, d);
              setEditando(false);
            }}
            onCancelar={() => setEditando(false)}
          />
        </Tarjeta>
      ) : (
        <Tarjeta titulo="Datos de la causa" className="mb-4">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Materia", <Etiqueta key="m">{causa.materia}</Etiqueta>],
              ["Estado", <Etiqueta key="e" tono={causa.estado === "terminada" ? "ok" : "neutro"}>{ETIQUETA_ESTADO[causa.estado]}</Etiqueta>],
              ["Cliente", causa.cliente],
              ["Tribunal", causa.tribunal],
              ["Rol", causa.rol || "—"],
              ["Fecha de ingreso", formatearFecha(causa.fechaIngreso)],
            ].map(([dt, dd]) => (
              <div key={dt as string}>
                <dt className="text-xs font-medium text-suave">{dt}</dt>
                <dd className="mt-0.5">{dd}</dd>
              </div>
            ))}
            {causa.notas && (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs font-medium text-suave">Notas</dt>
                <dd className="mt-0.5 whitespace-pre-wrap">{causa.notas}</dd>
              </div>
            )}
          </dl>
        </Tarjeta>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SeccionPlazos causa={causa} hoy={hoy} />
        <SeccionAudiencias causa={causa} />
      </div>

      <Tarjeta id="actividad-causa" titulo="Análisis y escritos de esta causa" className="mt-4">
        {actividad.length === 0 ? (
          <p className="text-sm text-suave">Todavía no hay análisis ni escritos asociados.</p>
        ) : (
          <ul className="divide-y divide-borde">
            {actividad.map((a) => (
              <li key={a.id}>
                <Link href={`/actividad?id=${encodeURIComponent(a.id)}`} className="block py-2.5 text-texto no-underline hover:bg-[#f8fafc]">
                  <span className="block text-sm font-medium">{a.titulo}</span>
                  <span className="block text-xs text-suave">{formatearFechaHora(a.fecha)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <DialogoConfirmar
        abierto={confirmar}
        titulo="Eliminar causa"
        mensaje={`Se eliminará "${causa.caratula}" con sus plazos y audiencias. Los análisis y escritos guardados se conservan.`}
        textoConfirmar="Eliminar"
        onConfirmar={() => {
          obtenerStore().getState().eliminarCausa(causa.id);
          router.push("/causas");
        }}
        onCerrar={() => setConfirmar(false)}
      />
    </>
  );
}
