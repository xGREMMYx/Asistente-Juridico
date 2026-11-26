import type { ReactNode } from "react";

export function Etiqueta({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "aviso" | "peligro" | "ok" }) {
  const clases = {
    neutro: "bg-chip text-marino",
    aviso: "bg-aviso text-[#8a5a10]",
    peligro: "bg-peligro-fondo text-peligro",
    ok: "bg-[#ecf6ef] text-[#1f6b3a]",
  }[tono];
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${clases}`}>{children}</span>;
}
