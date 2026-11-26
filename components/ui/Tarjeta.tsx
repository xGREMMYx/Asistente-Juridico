import type { ReactNode } from "react";

export function Tarjeta({
  children,
  titulo,
  acciones,
  className = "",
}: {
  children: ReactNode;
  titulo?: ReactNode;
  acciones?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-borde bg-white p-5 shadow-[0_1px_6px_#17263e08] ${className}`}>
      {(titulo || acciones) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="text-base font-semibold">{titulo}</h2>}
          {acciones}
        </div>
      )}
      {children}
    </section>
  );
}
