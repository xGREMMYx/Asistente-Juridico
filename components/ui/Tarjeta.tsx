import type { ReactNode } from "react";

export function Tarjeta({
  children,
  titulo,
  acciones,
  id,
  className = "",
}: {
  children: ReactNode;
  titulo?: ReactNode;
  acciones?: ReactNode;
  /** Si se indica, la tarjeta queda como región accesible nombrada por su título. */
  id?: string;
  className?: string;
}) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section
      aria-labelledby={idTitulo}
      className={`min-w-0 rounded-xl border border-borde bg-white p-5 shadow-[0_1px_6px_#17263e08] ${className}`}
    >
      {(titulo || acciones) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {titulo && (
            <h2 id={idTitulo} className="text-base font-semibold">
              {titulo}
            </h2>
          )}
          {acciones}
        </div>
      )}
      {children}
    </section>
  );
}
