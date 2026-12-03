"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { COLOR_ANALISIS, COLOR_ESCRITOS } from "@/lib/colores-graficos";

interface Semana {
  inicio: string;
  etiqueta: string;
  analisis: number;
  escritos: number;
}

const SERIES = [
  { clave: "analisis", nombre: "Análisis", color: COLOR_ANALISIS },
  { clave: "escritos", nombre: "Escritos", color: COLOR_ESCRITOS },
] as const;

export function ActividadSemanal({ semanas }: { semanas: Semana[] }) {
  return (
    <Tarjeta
      id="actividad-semanal"
      titulo="Actividad de las últimas 8 semanas"
      className="lg:col-span-2"
      acciones={
        <ul className="flex gap-4 text-xs text-suave" aria-label="Leyenda">
          {SERIES.map((s) => (
            <li key={s.clave} className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
              {s.nombre}
            </li>
          ))}
        </ul>
      }
    >
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={semanas} margin={{ top: 4, right: 4, bottom: 0, left: -24 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="#edf1f6" />
            <XAxis dataKey="etiqueta" tickLine={false} axisLine={{ stroke: "#e0e6ef" }} tick={{ fontSize: 11, fill: "#607188" }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#607188" }} />
            <Tooltip
              cursor={{ fill: "#17263e0d" }}
              contentStyle={{ borderRadius: 8, border: "1px solid #e0e6ef", fontSize: 12, color: "#17263e" }}
              labelFormatter={(l) => `Semana del ${l}`}
            />
            {SERIES.map((s, i) => (
              <Bar
                key={s.clave}
                dataKey={s.clave}
                name={s.nombre}
                stackId="a"
                fill={s.color}
                stroke="#ffffff"
                strokeWidth={2}
                radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* sr-only va en un div: una <table> ignora height:1px y sobresaldría del layout, alargando la página. */}
      <div className="sr-only">
        <table>
          <caption>Análisis y escritos por semana</caption>
          <thead>
            <tr>
              <th scope="col">Semana del</th>
              <th scope="col">Análisis</th>
              <th scope="col">Escritos</th>
            </tr>
          </thead>
          <tbody>
            {semanas.map((s) => (
              <tr key={s.inicio}>
                <th scope="row">{s.etiqueta}</th>
                <td>{s.analisis}</td>
                <td>{s.escritos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  );
}
