import Link from "next/link";
import { CalendarClock, Clock } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import type { Evento } from "@/lib/estadisticas";
import { formatearFecha, formatearFechaHora } from "@/lib/fechas";

export function textoDias(dias: number): string {
  if (dias < -1) return `Vencido hace ${-dias} días`;
  if (dias === -1) return "Vencido ayer";
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  return `En ${dias} días`;
}

function claseChip(e: Evento): string {
  if (e.vencido) return "bg-peligro-fondo text-peligro";
  if (e.dias <= 2) return "bg-aviso text-[#8a5a10]";
  return "bg-chip text-marino";
}

export function ProximosVencimientos({ eventos }: { eventos: Evento[] }) {
  return (
    <Tarjeta id="vencimientos" titulo="Próximos vencimientos" className="lg:col-span-2">
      {eventos.length === 0 ? (
        <p className="text-sm text-suave">No hay plazos ni audiencias pendientes.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {eventos.map((e) => {
            const Icono = e.tipo === "audiencia" ? CalendarClock : Clock;
            return (
              <li key={`${e.tipo}-${e.id}`}>
                <Link
                  href={`/causa?id=${encodeURIComponent(e.causaId)}`}
                  className="flex items-start gap-3 py-3 text-texto no-underline hover:bg-[#f8fafc]"
                >
                  <Icono size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-suave" aria-label={e.tipo === "audiencia" ? "Audiencia" : "Plazo"} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{e.descripcion}</span>
                    <span className="block truncate text-xs text-suave">
                      {e.caratula} · {e.materia} · {e.tipo === "audiencia" ? formatearFechaHora(e.fecha) : formatearFecha(e.fecha)}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${claseChip(e)}`}>
                    {textoDias(e.dias)}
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
