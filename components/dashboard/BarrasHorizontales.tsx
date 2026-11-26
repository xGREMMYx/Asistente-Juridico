import { Tarjeta } from "@/components/ui/Tarjeta";
import { COLOR_SERIE } from "@/lib/colores-graficos";

/** Barras horizontales de una sola serie, con el valor rotulado directamente. */
export function BarrasHorizontales({
  id,
  titulo,
  filas,
  nota,
}: {
  id: string;
  titulo: string;
  filas: { etiqueta: string; total: number }[];
  nota?: string;
}) {
  const max = Math.max(1, ...filas.map((f) => f.total));
  return (
    <Tarjeta id={id} titulo={titulo}>
      <ul className="space-y-2.5">
        {filas.map((f) => (
          <li key={f.etiqueta} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2 text-sm" title={`${f.etiqueta}: ${f.total}`}>
            <span className="truncate text-suave">{f.etiqueta}</span>
            <span className="h-2.5 rounded-full bg-[#eef2f7]">
              <span
                className="block h-full rounded-full"
                style={{ width: `${(f.total / max) * 100}%`, background: COLOR_SERIE, minWidth: f.total ? 6 : 0 }}
              />
            </span>
            <span className="text-right font-medium tabular-nums">{f.total}</span>
          </li>
        ))}
      </ul>
      {nota && <p className="mt-3 text-xs text-suave">{nota}</p>}
    </Tarjeta>
  );
}
