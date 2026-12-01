import type { ReactNode } from "react";
import { Tarjeta } from "@/components/ui/Tarjeta";

/** Contenedor de los textos legales, con el aviso de borrador visible hasta su revisión. */
export function DocumentoLegal({ actualizado, children }: { actualizado: string; children: ReactNode }) {
  return (
    <Tarjeta>
      <p role="note" className="mb-5 rounded-md border-l-4 border-peligro bg-peligro-fondo px-3 py-2.5 text-[13px] font-medium leading-relaxed">
        BORRADOR – debe revisarlo un abogado antes de publicar el servicio. Los datos entre corchetes deben completarse.
      </p>
      <div className="space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
      <p className="mt-6 text-xs text-suave">Última actualización: {actualizado}</p>
    </Tarjeta>
  );
}
