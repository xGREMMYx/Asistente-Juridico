"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAVEGACION, estaActivo } from "@/lib/navegacion";
import { MenuDatos } from "@/components/layout/MenuDatos";
import { InstalarApp } from "@/components/pwa/InstalarApp";

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="no-imprimir sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col bg-marino px-4 py-6 text-white lg:flex">
      <Link href="/" className="px-3 text-white no-underline">
        <span className="block text-[21px] font-semibold tracking-tight">⚖ LEX Chile</span>
        <span className="mt-1 block text-xs text-[#aebed1]">Panel jurídico · Prototipo</span>
      </Link>
      <nav aria-label="Principal" className="mt-8 flex flex-col gap-0.5">
        {NAVEGACION.map(({ href, etiqueta, icono: Icono }) => {
          const activo = estaActivo(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={activo ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm no-underline transition-colors ${
                activo ? "bg-marino-hover text-white" : "text-[#e4ebf5] hover:bg-marino-hover"
              }`}
            >
              <Icono size={17} strokeWidth={1.75} aria-hidden />
              {etiqueta}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-3 border-t border-[#2b3d57] pt-4">
        <InstalarApp oscuro />
        <MenuDatos oscuro />
      </div>
    </aside>
  );
}
