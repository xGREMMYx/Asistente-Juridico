"use client";

import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { eventosPorDia, semanasDelMes, type EventoCalendario } from "@/lib/calendario";
import { aFechaISO, formatearFechaLarga, parsearFecha } from "@/lib/fechas";
import type { Causa } from "@/lib/types";

const DIAS = [
  ["Lun", "Lunes"],
  ["Mar", "Martes"],
  ["Mié", "Miércoles"],
  ["Jue", "Jueves"],
  ["Vie", "Viernes"],
  ["Sáb", "Sábado"],
  ["Dom", "Domingo"],
] as const;

const formatoMes = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" });
const formatoDia = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long" });
const formatoHora = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit" });

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function etiquetaDia(dia: Date, eventos: EventoCalendario[]): string {
  const plazos = eventos.filter((e) => e.tipo === "plazo").length;
  const audiencias = eventos.length - plazos;
  const partes = [plazos && plural(plazos, "plazo", "plazos"), audiencias && plural(audiencias, "audiencia", "audiencias")].filter(Boolean);
  return [formatoDia.format(dia), partes.join(" y ")].filter(Boolean).join(": ");
}

export function Calendario({ causas, hoy }: { causas: Causa[]; hoy: Date }) {
  const hoyISO = aFechaISO(hoy);
  const [mes, setMes] = useState(() => ({ anio: hoy.getFullYear(), mes: hoy.getMonth() }));
  const [elegido, setElegido] = useState(hoyISO);
  const eventos = useMemo(() => eventosPorDia(causas), [causas]);
  const semanas = useMemo(() => semanasDelMes(mes.anio, mes.mes), [mes]);
  const primero = new Date(mes.anio, mes.mes, 1);

  const mover = (n: number) => {
    const d = new Date(mes.anio, mes.mes + n, 1);
    setMes({ anio: d.getFullYear(), mes: d.getMonth() });
  };
  const irAHoy = () => {
    setMes({ anio: hoy.getFullYear(), mes: hoy.getMonth() });
    setElegido(hoyISO);
  };

  const claseBoton = "rounded-lg p-2 text-marino hover:bg-chip focus-visible:outline-2 focus-visible:outline-marino";
  const delDia = eventos.get(elegido) ?? [];

  return (
    <Tarjeta
      id="calendario"
      titulo="Calendario"
      acciones={
        <div className="flex items-center gap-1">
          <button type="button" onClick={irAHoy} className={`${claseBoton} px-3 text-sm font-medium`}>
            Hoy
          </button>
          <button type="button" onClick={() => mover(-1)} className={claseBoton} aria-label="Mes anterior">
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button type="button" onClick={() => mover(1)} className={claseBoton} aria-label="Mes siguiente">
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <p aria-live="polite" className="mb-2 text-sm font-semibold first-letter:uppercase">
            {formatoMes.format(primero)}
          </p>
          <table className="w-full table-fixed border-collapse">
            <thead>
              <tr>
                {DIAS.map(([corto, largo]) => (
                  <th key={corto} scope="col" abbr={largo} className="pb-1 text-xs font-medium text-suave">
                    {corto}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {semanas.map((semana) => (
                <tr key={aFechaISO(semana[0])}>
                  {semana.map((dia) => {
                    const iso = aFechaISO(dia);
                    const lista = eventos.get(iso) ?? [];
                    const delMes = dia.getMonth() === mes.mes;
                    const activo = iso === elegido;
                    const esHoy = iso === hoyISO;
                    return (
                      <td key={iso} className="p-0.5">
                        <button
                          type="button"
                          onClick={() => setElegido(iso)}
                          aria-pressed={activo}
                          aria-current={esHoy ? "date" : undefined}
                          aria-label={etiquetaDia(dia, lista)}
                          className={`flex h-12 w-full flex-col items-center justify-center gap-1 rounded-lg border text-sm focus-visible:outline-2 focus-visible:outline-marino ${
                            activo ? "border-marino bg-marino text-white" : `hover:bg-chip ${esHoy ? "border-marino-claro font-semibold" : "border-transparent"}`
                          } ${delMes || activo ? "" : "text-[#8a99ad]"}`}
                        >
                          {dia.getDate()}
                          <span className="flex h-1.5 gap-0.5" aria-hidden>
                            {lista.slice(0, 3).map((e) => (
                              <span key={`${e.tipo}-${e.id}`} className={`size-1.5 ${colorEvento(e, iso < hoyISO, activo)}`} />
                            ))}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-aviso-borde" aria-hidden /> Plazo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-peligro" aria-hidden /> Plazo vencido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 bg-enlace" aria-hidden /> Audiencia
            </span>
          </p>
        </div>

        <div aria-live="polite" className="min-w-0 lg:border-l lg:border-borde lg:pl-5">
          <h3 className="text-sm font-semibold first-letter:uppercase">{formatearFechaLarga(parsearFecha(elegido))}</h3>
          {delDia.length === 0 ? (
            <p className="mt-2 text-sm text-suave">Sin plazos ni audiencias.</p>
          ) : (
            <ul aria-label="Eventos del día" className="mt-1 divide-y divide-borde">
              {delDia.map((e) => (
                <EventoDelDia key={`${e.tipo}-${e.id}`} evento={e} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Tarjeta>
  );
}

function colorEvento(e: EventoCalendario, pasado: boolean, activo: boolean): string {
  if (activo) return e.tipo === "audiencia" ? "bg-white" : "rounded-full bg-white";
  if (e.tipo === "audiencia") return "bg-enlace";
  if (e.cumplido) return "rounded-full bg-campo";
  return pasado ? "rounded-full bg-peligro" : "rounded-full bg-aviso-borde";
}

function EventoDelDia({ evento: e }: { evento: EventoCalendario }) {
  const Icono = e.tipo === "audiencia" ? CalendarClock : Clock;
  const detalle = e.tipo === "audiencia" ? `Audiencia, ${formatoHora.format(parsearFecha(e.fecha))}` : e.cumplido ? "Plazo cumplido" : "Plazo";
  return (
    <li>
      <Link
        href={`/causa?id=${encodeURIComponent(e.causaId)}`}
        className="flex items-start gap-2.5 rounded-md py-2.5 text-texto no-underline hover:bg-[#f8fafc]"
      >
        <Icono size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-suave" aria-hidden />
        <span className="min-w-0">
          <span className={`block text-sm font-medium ${e.cumplido ? "text-suave line-through" : ""}`}>{e.descripcion}</span>
          <span className="block text-xs text-suave">
            {detalle} · {e.caratula}
          </span>
        </span>
      </Link>
    </li>
  );
}
