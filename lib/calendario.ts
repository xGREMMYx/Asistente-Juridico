import type { Causa, Materia } from "@/lib/types";
import { aFechaISO, parsearFecha } from "@/lib/fechas";

export interface EventoCalendario {
  tipo: "plazo" | "audiencia";
  id: string;
  causaId: string;
  caratula: string;
  materia: Materia;
  descripcion: string;
  /** Fecha del plazo (YYYY-MM-DD) o fecha-hora de la audiencia. */
  fecha: string;
  cumplido: boolean;
}

/** Semanas completas (lunes a domingo) que cubren el mes. `mes` va de 0 a 11 y puede desbordar. */
export function semanasDelMes(anio: number, mes: number): Date[][] {
  const primero = new Date(anio, mes, 1);
  const desfase = (primero.getDay() + 6) % 7;
  const dias = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
  const semanas = Math.ceil((desfase + dias) / 7);
  return Array.from({ length: semanas }, (_, s) =>
    Array.from({ length: 7 }, (_, d) => new Date(primero.getFullYear(), primero.getMonth(), 1 - desfase + s * 7 + d)),
  );
}

/** Plazos y audiencias de las causas no terminadas, agrupados por día (YYYY-MM-DD). Incluye los pasados y cumplidos. */
export function eventosPorDia(causas: Causa[]): Map<string, EventoCalendario[]> {
  const dias = new Map<string, EventoCalendario[]>();
  const agregar = (e: EventoCalendario) => {
    const fecha = parsearFecha(e.fecha);
    if (Number.isNaN(fecha.getTime())) return;
    const dia = aFechaISO(fecha);
    dias.set(dia, [...(dias.get(dia) ?? []), e]);
  };
  for (const c of causas) {
    if (c.estado === "terminada") continue;
    const comun = { causaId: c.id, caratula: c.caratula, materia: c.materia };
    for (const p of c.plazos) agregar({ ...comun, tipo: "plazo", id: p.id, descripcion: p.descripcion, fecha: p.vence, cumplido: p.cumplido });
    for (const a of c.audiencias) agregar({ ...comun, tipo: "audiencia", id: a.id, descripcion: a.tipo, fecha: a.fecha, cumplido: false });
  }
  // Los plazos (sin hora) quedan antes que las audiencias, y estas por hora.
  for (const eventos of dias.values()) eventos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return dias;
}
