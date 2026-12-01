"use client";

import { Inbox } from "lucide-react";
import { Boton, BotonEnlace } from "@/components/ui/Boton";
import { obtenerStore } from "@/lib/store";
import { useModo } from "@/lib/sesion";

export function EstadoVacio() {
  const enCuenta = useModo() === "cuenta";
  return (
    <div className="rounded-xl border border-dashed border-campo bg-white px-6 py-12 text-center">
      <Inbox size={32} strokeWidth={1.5} className="mx-auto text-suave" aria-hidden />
      <h2 className="mt-3 text-lg font-semibold">No hay datos todavía</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-suave">
        {enCuenta
          ? "Crea tu primera causa para empezar a ver plazos, audiencias y estadísticas."
          : "Crea tu primera causa o carga los datos ficticios de demostración para ver el panel completo."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {!enCuenta && <Boton onClick={() => obtenerStore().getState().restaurarEjemplo(new Date())}>Cargar datos de ejemplo</Boton>}
        <BotonEnlace href="/causas/nueva" variante="secundario">
          Nueva causa
        </BotonEnlace>
      </div>
    </div>
  );
}
