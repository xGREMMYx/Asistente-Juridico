"use client";

import Link from "next/link";
import { Dialogo } from "@/components/ui/Dialogo";
import { NAVEGACION } from "@/lib/navegacion";
import { MenuDatos } from "@/components/layout/MenuDatos";
import { InstalarApp } from "@/components/pwa/InstalarApp";

export function HojaMas({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo="Más módulos" hoja>
      <nav aria-label="Más módulos" className="flex flex-col">
        {NAVEGACION.filter((n) => !n.principal).map(({ href, etiqueta, icono: Icono }) => (
          <Link
            key={href}
            href={href}
            onClick={onCerrar}
            className="flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] text-texto no-underline hover:bg-chip"
          >
            <Icono size={18} strokeWidth={1.75} aria-hidden />
            {etiqueta}
          </Link>
        ))}
      </nav>
      <div className="mt-3 flex flex-col gap-3 border-t border-borde pt-3">
        <InstalarApp />
        <MenuDatos onAccion={onCerrar} />
      </div>
    </Dialogo>
  );
}
