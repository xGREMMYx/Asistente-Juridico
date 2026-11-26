import Link from "next/link";
import { FileText, ScanSearch } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import type { Actividad } from "@/lib/types";
import { formatearFechaHora } from "@/lib/fechas";

export function ActividadReciente({ actividad }: { actividad: Actividad[] }) {
  const recientes = actividad.slice(0, 5);
  return (
    <Tarjeta id="actividad-reciente" titulo="Actividad reciente">
      {recientes.length === 0 ? (
        <p className="text-sm text-suave">Aún no hay análisis ni escritos.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {recientes.map((a) => {
            const Icono = a.tipo === "analisis" ? ScanSearch : FileText;
            return (
              <li key={a.id}>
                <Link href={`/actividad?id=${encodeURIComponent(a.id)}`} className="flex items-start gap-3 py-3 text-texto no-underline hover:bg-[#f8fafc]">
                  <Icono size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-suave" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{a.titulo}</span>
                    <span className="block text-xs text-suave">
                      {a.tipo === "analisis" ? `Análisis${a.modo === "ia" ? " con IA" : " local"}` : "Escrito"} · {formatearFechaHora(a.fecha)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Tarjeta>
  );
}
