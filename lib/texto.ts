/** Minúsculas y sin tildes, para búsquedas. */
export function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** true si la consulta (normalizada) aparece en alguno de los campos. */
export function coincide(consulta: string, campos: (string | undefined)[]): boolean {
  const q = normalizar(consulta);
  if (!q) return true;
  return campos.some((c) => c !== undefined && normalizar(c).includes(q));
}
