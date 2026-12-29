const CUOTA_MENSUAL_POR_DEFECTO = 100;

/** Usos de IA (análisis y preguntas del chat) por usuario y mes (IA_CUOTA_MENSUAL). Hasta que existan los planes, es igual para todos. */
export function cuotaMensual(): number {
  const n = Number(process.env.IA_CUOTA_MENSUAL);
  return process.env.IA_CUOTA_MENSUAL && Number.isInteger(n) && n >= 0 ? n : CUOTA_MENSUAL_POR_DEFECTO;
}

/** Mes de facturación 'YYYY-MM' en hora de Chile (igual que consumir_cuota_ia en la base de datos). */
export function mesActual(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit" }).formatToParts(ahora);
  const valor = (t: string) => partes.find((p) => p.type === t)?.value;
  return `${valor("year")}-${valor("month")}`;
}
