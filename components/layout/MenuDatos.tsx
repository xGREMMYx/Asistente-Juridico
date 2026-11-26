"use client";

import { Database, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { DialogoConfirmar } from "@/components/ui/Dialogo";
import { obtenerStore } from "@/lib/store";

export function MenuDatos({ oscuro = false, onAccion }: { oscuro?: boolean; onAccion?: () => void }) {
  const [confirmar, setConfirmar] = useState<"restaurar" | "borrar" | null>(null);
  const clase = oscuro
    ? "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-[#c9d5e4] hover:bg-marino-hover"
    : "flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-chip";

  return (
    <div>
      <p className={`mb-1 flex items-center gap-2 px-3 text-xs font-semibold uppercase tracking-wide ${oscuro ? "text-[#8fa3bd]" : "text-suave"}`}>
        <Database size={13} aria-hidden /> Datos de ejemplo
      </p>
      <button type="button" className={clase} onClick={() => setConfirmar("restaurar")}>
        <RotateCcw size={15} aria-hidden />
        Restaurar datos de ejemplo
      </button>
      <button type="button" className={clase} onClick={() => setConfirmar("borrar")}>
        <Trash2 size={15} aria-hidden />
        Borrar todos los datos
      </button>

      <DialogoConfirmar
        abierto={confirmar === "restaurar"}
        titulo="Restaurar datos de ejemplo"
        mensaje="Se reemplazarán todas las causas y la actividad por los datos ficticios de demostración."
        textoConfirmar="Restaurar"
        onConfirmar={() => {
          obtenerStore().getState().restaurarEjemplo(new Date());
          onAccion?.();
        }}
        onCerrar={() => setConfirmar(null)}
      />
      <DialogoConfirmar
        abierto={confirmar === "borrar"}
        titulo="Borrar todos los datos"
        mensaje="Se eliminarán todas las causas, plazos, audiencias y la actividad guardadas en este navegador."
        textoConfirmar="Borrar todo"
        onConfirmar={() => {
          obtenerStore().getState().borrarTodo();
          onAccion?.();
        }}
        onCerrar={() => setConfirmar(null)}
      />
    </div>
  );
}
