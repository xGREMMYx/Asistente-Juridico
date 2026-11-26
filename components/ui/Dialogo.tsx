"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** Diálogo modal nativo (<dialog>): foco atrapado y cierre con Esc. */
export function Dialogo({
  abierto,
  onCerrar,
  titulo,
  children,
  hoja = false,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  /** Se muestra como hoja inferior en móvil */
  hoja?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      onClick={(e) => {
        if (e.target === ref.current) onCerrar();
      }}
      aria-label={titulo}
      className={`no-imprimir m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-borde bg-white p-0 text-texto shadow-xl backdrop:bg-[#17263e66] ${
        hoja ? "mb-0 max-w-none rounded-b-none sm:mb-auto sm:max-w-md sm:rounded-b-xl w-full" : ""
      }`}
    >
      <div className="flex items-center justify-between border-b border-borde px-5 py-3">
        <h2 className="text-base font-semibold">{titulo}</h2>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded p-1 text-suave hover:bg-chip">
          <X size={18} />
        </button>
      </div>
      <div className="px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}

export function DialogoConfirmar({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  onConfirmar,
  onCerrar,
}: {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  onConfirmar: () => void;
  onCerrar: () => void;
}) {
  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo={titulo}>
      <p className="text-sm leading-relaxed">{mensaje}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onCerrar} className="rounded-lg bg-chip px-4 py-2 text-sm font-medium">
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirmar();
            onCerrar();
          }}
          className="rounded-lg bg-marino px-4 py-2 text-sm font-medium text-white"
        >
          {textoConfirmar}
        </button>
      </div>
    </Dialogo>
  );
}
