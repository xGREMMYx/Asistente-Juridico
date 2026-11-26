import { ESTADOS, MATERIAS, type Actividad, type Causa, type EstadoCausa, type Materia } from "@/lib/types";
import { aFechaISO, diasHasta, parsearFecha, sumarDias } from "@/lib/fechas";

export interface Kpis {
  causasActivas: number;
  plazos7d: number;
  plazoUrgente: boolean;
  audiencias14d: number;
  actividadMes: number;
}

export interface Evento {
  tipo: "plazo" | "audiencia";
  id: string;
  causaId: string;
  caratula: string;
  materia: Materia;
  descripcion: string;
  fecha: string;
  dias: number;
  vencido: boolean;
}

const vigentes = (causas: Causa[]) => causas.filter((c) => c.estado !== "terminada");
const enRango = (d: number, min: number, max: number) => d >= min && d <= max;

export function kpis(causas: Causa[], actividad: Actividad[], hoy: Date): Kpis {
  const abiertas = vigentes(causas);
  const diasPlazos = abiertas.flatMap((c) => c.plazos.filter((p) => !p.cumplido).map((p) => diasHasta(p.vence, hoy)));
  const diasAudiencias = abiertas.flatMap((c) => c.audiencias.map((a) => diasHasta(a.fecha, hoy)));
  return {
    causasActivas: causas.filter((c) => c.estado === "activa").length,
    plazos7d: diasPlazos.filter((d) => enRango(d, 0, 7)).length,
    plazoUrgente: diasPlazos.some((d) => d <= 2),
    audiencias14d: diasAudiencias.filter((d) => enRango(d, 0, 14)).length,
    actividadMes: actividad.filter((a) => {
      const f = parsearFecha(a.fecha);
      return f.getFullYear() === hoy.getFullYear() && f.getMonth() === hoy.getMonth();
    }).length,
  };
}

export function proximosEventos(causas: Causa[], hoy: Date, limite = 8): Evento[] {
  const eventos: Evento[] = [];
  for (const c of vigentes(causas)) {
    const comun = { causaId: c.id, caratula: c.caratula, materia: c.materia };
    for (const p of c.plazos) {
      if (p.cumplido) continue;
      const dias = diasHasta(p.vence, hoy);
      eventos.push({ ...comun, tipo: "plazo", id: p.id, descripcion: p.descripcion, fecha: p.vence, dias, vencido: dias < 0 });
    }
    for (const a of c.audiencias) {
      const dias = diasHasta(a.fecha, hoy);
      if (dias < 0) continue;
      eventos.push({ ...comun, tipo: "audiencia", id: a.id, descripcion: a.tipo, fecha: a.fecha, dias, vencido: false });
    }
  }
  return eventos
    .sort((x, y) => parsearFecha(x.fecha).getTime() - parsearFecha(y.fecha).getTime())
    .slice(0, limite);
}

export function porMateria(causas: Causa[]): { materia: Materia; total: number }[] {
  const abiertas = vigentes(causas);
  return MATERIAS.map((materia) => ({ materia, total: abiertas.filter((c) => c.materia === materia).length }));
}

export function porEstado(causas: Causa[]): { estado: EstadoCausa; total: number }[] {
  return ESTADOS.map((estado) => ({ estado, total: causas.filter((c) => c.estado === estado).length }));
}

export function actividadSemanal(
  actividad: Actividad[],
  hoy: Date,
): { inicio: string; etiqueta: string; analisis: number; escritos: number }[] {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const lunesActual = sumarDias(base, -((base.getDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, i) => {
    const lunes = sumarDias(lunesActual, (i - 7) * 7);
    const inicio = aFechaISO(lunes);
    const desde = diasHasta(inicio, base);
    const enSemana = actividad.filter((a) => enRango(diasHasta(a.fecha, base), desde, desde + 6));
    return {
      inicio,
      etiqueta: `${String(lunes.getDate()).padStart(2, "0")}/${String(lunes.getMonth() + 1).padStart(2, "0")}`,
      analisis: enSemana.filter((a) => a.tipo === "analisis").length,
      escritos: enSemana.filter((a) => a.tipo === "escrito").length,
    };
  });
}
