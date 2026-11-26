/** Placeholder gris mientras se leen los datos del navegador (sin números falsos). */
export function Esqueleto({ filas = 3 }: { filas?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando" className="space-y-3">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-[#e6ebf2]" />
      ))}
    </div>
  );
}
