import { AlertTriangle } from "lucide-react";
import type { Kpis } from "@/lib/estadisticas";

function Kpi({
  id,
  etiqueta,
  valor,
  detalle,
  urgente = false,
}: {
  id: string;
  etiqueta: string;
  valor: number;
  detalle: string;
  urgente?: boolean;
}) {
  return (
    <div
      data-testid={id}
      className={`rounded-xl border bg-white p-4 shadow-[0_1px_6px_#17263e08] ${
        urgente ? "border-[#f0c7c2] border-l-4 border-l-peligro" : "border-borde"
      }`}
    >
      <p className="text-[13px] font-medium text-suave">{etiqueta}</p>
      <p data-testid="valor" className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
        {valor}
      </p>
      <p className={`mt-1 flex items-center gap-1 text-xs ${urgente ? "text-peligro" : "text-suave"}`}>
        {urgente && <AlertTriangle size={13} aria-hidden />}
        {detalle}
      </p>
    </div>
  );
}

export function TarjetasKpi({ kpis }: { kpis: Kpis }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi id="kpi-activas" etiqueta="Causas activas" valor={kpis.causasActivas} detalle="En tramitación" />
      <Kpi
        id="kpi-plazos"
        etiqueta="Plazos en 7 días"
        valor={kpis.plazos7d}
        urgente={kpis.plazoUrgente}
        detalle={kpis.plazoUrgente ? "Hay plazos vencidos o a ≤ 2 días" : "Sin plazos urgentes"}
      />
      <Kpi id="kpi-audiencias" etiqueta="Audiencias en 14 días" valor={kpis.audiencias14d} detalle="Próximas dos semanas" />
      <Kpi id="kpi-actividad" etiqueta="Análisis y escritos" valor={kpis.actividadMes} detalle="Este mes" />
    </div>
  );
}
