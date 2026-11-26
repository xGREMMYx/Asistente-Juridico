/**
 * Límite de tasa en memoria por clave (ventana deslizante).
 * Best-effort: en serverless cada instancia lleva su propia cuenta.
 */
export function crearLimitador(o: { max: number; ventanaMs: number }) {
  const registros = new Map<string, number[]>();

  return function verificar(clave: string, ahora = Date.now()): { ok: boolean; reintentarEnMs: number } {
    const vigentes = (registros.get(clave) ?? []).filter((t) => ahora - t < o.ventanaMs);
    if (vigentes.length >= o.max) {
      registros.set(clave, vigentes);
      return { ok: false, reintentarEnMs: o.ventanaMs - (ahora - vigentes[0]) };
    }
    vigentes.push(ahora);
    registros.set(clave, vigentes);
    // Evita crecer sin límite si hay muchas IP distintas.
    if (registros.size > 5000) {
      for (const [k, v] of registros) if (v.every((t) => ahora - t >= o.ventanaMs)) registros.delete(k);
    }
    return { ok: true, reintentarEnMs: 0 };
  };
}
