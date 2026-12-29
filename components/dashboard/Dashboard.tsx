"use client";

import { useMemo } from "react";
import { FilePlus2, ScanSearch } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { BotonEnlace } from "@/components/ui/Boton";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { TarjetasKpi } from "@/components/dashboard/TarjetasKpi";
import { Calendario } from "@/components/dashboard/Calendario";
import { ProximosVencimientos } from "@/components/dashboard/ProximosVencimientos";
import { BarrasHorizontales } from "@/components/dashboard/BarrasHorizontales";
import { ActividadSemanal } from "@/components/dashboard/ActividadSemanal";
import { ActividadReciente } from "@/components/dashboard/ActividadReciente";
import { EstadoVacio } from "@/components/dashboard/EstadoVacio";
import { useLexStore } from "@/lib/store";
import { useDatosListos, useHoy } from "@/lib/use-hidratado";
import { actividadSemanal, kpis, porEstado, porMateria, proximosEventos } from "@/lib/estadisticas";
import { formatearFechaLarga } from "@/lib/fechas";
import { ETIQUETA_ESTADO } from "@/lib/types";

export function Dashboard() {
  const causas = useLexStore((s) => s.causas);
  const actividad = useLexStore((s) => s.actividad);
  const hoy = useHoy();
  const listos = useDatosListos(useLexStore((s) => s.inicializado)) && hoy !== null;

  const datos = useMemo(() => {
    if (!hoy) return null;
    return {
      kpis: kpis(causas, actividad, hoy),
      eventos: proximosEventos(causas, hoy),
      materias: porMateria(causas).map((m) => ({ etiqueta: m.materia, total: m.total })),
      estados: porEstado(causas).map((e) => ({ etiqueta: ETIQUETA_ESTADO[e.estado], total: e.total })),
      semanas: actividadSemanal(actividad, hoy),
    };
  }, [causas, actividad, hoy]);

  const vacio = causas.length === 0 && actividad.length === 0;

  return (
    <>
      <EncabezadoPagina
        titulo="Dashboard"
        subtitulo={listos && hoy ? `Resumen de trabajo · ${formatearFechaLarga(hoy)}` : "Resumen de trabajo"}
        acciones={
          <>
            <BotonEnlace href="/causas/nueva" variante="secundario">
              <FilePlus2 size={16} aria-hidden /> Nueva causa
            </BotonEnlace>
            <BotonEnlace href="/analizar">
              <ScanSearch size={16} aria-hidden /> Analizar caso
            </BotonEnlace>
          </>
        }
      />
      {!listos || !datos ? (
        <Esqueleto filas={3} />
      ) : vacio ? (
        <EstadoVacio />
      ) : (
        <div className="space-y-4">
          <TarjetasKpi kpis={datos.kpis} />
          <Calendario causas={causas} hoy={hoy} />
          <div className="grid gap-4 lg:grid-cols-3">
            <ProximosVencimientos eventos={datos.eventos} />
            <div className="grid gap-4">
              <BarrasHorizontales id="por-materia" titulo="Causas vigentes por materia" filas={datos.materias} nota="Excluye causas terminadas." />
              <BarrasHorizontales id="por-estado" titulo="Causas por estado" filas={datos.estados} />
            </div>
            <ActividadSemanal semanas={datos.semanas} />
            <ActividadReciente actividad={actividad} />
          </div>
        </div>
      )}
    </>
  );
}
