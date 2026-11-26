import type { ReactNode } from "react";

export function Aviso({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p role="note" className={`rounded-md border-l-4 border-aviso-borde bg-aviso px-3 py-2.5 text-[13px] leading-relaxed ${className}`}>
      {children}
    </p>
  );
}
