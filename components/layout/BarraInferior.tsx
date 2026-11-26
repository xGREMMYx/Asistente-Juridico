"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { NAVEGACION, estaActivo } from "@/lib/navegacion";
import { HojaMas } from "@/components/layout/HojaMas";

export function BarraInferior() {
  const pathname = usePathname();
  const [mas, setMas] = useState(false);
  const secundarioActivo = NAVEGACION.some((n) => !n.principal && estaActivo(n.href, pathname));

  const clase = (activo: boolean) =>
    `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] no-underline ${activo ? "text-marino font-semibold" : "text-suave"}`;

  return (
    <>
      <nav
        aria-label="Accesos rápidos"
        className="no-imprimir fixed inset-x-0 bottom-0 z-30 flex border-t border-borde bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAVEGACION.filter((n) => n.principal).map(({ href, etiqueta, icono: Icono }) => {
          const activo = estaActivo(href, pathname);
          return (
            <Link key={href} href={href} aria-current={activo ? "page" : undefined} className={clase(activo)}>
              <Icono size={20} strokeWidth={1.75} aria-hidden />
              {etiqueta}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMas(true)} className={clase(secundarioActivo)} aria-haspopup="dialog">
          <MoreHorizontal size={20} strokeWidth={1.75} aria-hidden />
          Más
        </button>
      </nav>
      <HojaMas abierto={mas} onCerrar={() => setMas(false)} />
    </>
  );
}
