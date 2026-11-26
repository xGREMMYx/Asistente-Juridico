const DIA_MS = 86_400_000;

const dosDigitos = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD en hora local. */
export function aFechaISO(d: Date): string {
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** YYYY-MM-DDTHH:mm en hora local. */
export function aFechaHoraISO(d: Date): string {
  return `${aFechaISO(d)}T${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
}

export function sumarDias(base: Date, n: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

/** Fecha-only se interpreta como medianoche local (no UTC). */
export function parsearFecha(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(iso);
}

function inicioDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Días calendario locales desde hoy hasta la fecha; negativo si ya pasó. */
export function diasHasta(iso: string, hoy: Date): number {
  const objetivo = inicioDelDia(parsearFecha(iso));
  return Math.round((objetivo.getTime() - inicioDelDia(hoy).getTime()) / DIA_MS);
}

export function formatearFecha(iso: string): string {
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric" }).format(
    parsearFecha(iso),
  );
}

export function formatearFechaHora(iso: string): string {
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsearFecha(iso));
}

export function formatearFechaLarga(d: Date): string {
  return new Intl.DateTimeFormat("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}
