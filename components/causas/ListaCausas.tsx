"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { useLexStore } from "@/lib/store";
import { useDatosListos, useHoy } from "@/lib/use-hidratado";
import { coincide } from "@/lib/texto";
import { diasHasta, formatearFecha } from "@/lib/fechas";
import { ESTADOS, ETIQUETA_ESTADO, MATERIAS, type Causa } from "@/lib/types";

function proximoPlazo(c: Causa) {
  return c.plazos.filter((p) => !p.cumplido).sort((a, b) => a.vence.localeCompare(b.vence))[0];
}

export function ListaCausas() {
  const causas = useLexStore((s) => s.causas);
  const listos = useDatosListos(useLexStore((s) => s.inicializado));
  const hoy = useHoy();
  const [q, setQ] = useState("");
  const [materia, setMateria] = useState("");
  const [estado, setEstado] = useState("");

  const filtradas = useMemo(
    () =>
      causas.filter(
        (c) => (!materia || c.materia === materia) && (!estado || c.estado === estado) && coincide(q, [c.caratula, c.rol, c.cliente]),
      ),
    [causas, q, materia, estado],
  );

  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem_12rem]">
        <Campo etiqueta="Buscar">
          <input type="search" className={CLASE_CONTROL} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Carátula, rol o cliente" />
        </Campo>
        <Campo etiqueta="Filtrar por materia">
          <select className={CLASE_CONTROL} value={materia} onChange={(e) => setMateria(e.target.value)}>
            <option value="">Todas las materias</option>
            {MATERIAS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Filtrar por estado">
          <select className={CLASE_CONTROL} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS.map((s) => (
              <option key={s} value={s}>
                {ETIQUETA_ESTADO[s]}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      {!listos ? (
        <Esqueleto filas={4} />
      ) : filtradas.length === 0 ? (
        <p className="rounded-xl border border-borde bg-white p-6 text-center text-sm text-suave">No hay causas que coincidan.</p>
      ) : (
        <ul aria-label="Causas" className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {filtradas.map((c) => {
            const plazo = proximoPlazo(c);
            const dias = plazo && hoy ? diasHasta(plazo.vence, hoy) : null;
            return (
              <li key={c.id}>
                <Link href={`/causa?id=${encodeURIComponent(c.id)}`} className="flex items-center gap-3 px-4 py-3.5 text-texto no-underline hover:bg-[#f8fafc]">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{c.caratula}</span>
                      <Etiqueta>{c.materia}</Etiqueta>
                      <Etiqueta tono={c.estado === "terminada" ? "ok" : "neutro"}>{ETIQUETA_ESTADO[c.estado]}</Etiqueta>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-suave">
                      {[c.rol, c.tribunal, c.cliente].filter(Boolean).join(" · ")}
                    </span>
                    {plazo && c.estado !== "terminada" && (
                      <span className={`mt-1 block text-xs ${dias !== null && dias <= 2 ? "text-peligro" : "text-suave"}`}>
                        Próximo plazo: {plazo.descripcion} · {formatearFecha(plazo.vence)}
                      </span>
                    )}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-suave" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
