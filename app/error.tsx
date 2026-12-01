"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { obtenerStore, useLexStore } from "@/lib/store";

/** Red de seguridad: un error de render no deja la app sin salida ni en inglés. */
export default function ErrorDePagina({ error, retry }: { error: unknown; retry: () => void }) {
  // En una cuenta no se ofrece restablecer: borraría datos reales.
  const enDemo = useLexStore((s) => s.modo) === "demo";
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="rounded-xl border border-borde bg-white px-6 py-12 text-center">
      <AlertTriangle size={32} strokeWidth={1.5} className="mx-auto text-peligro" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">Algo salió mal</h1>
      <p className="mx-auto mt-1 max-w-md text-sm text-suave">
        {enDemo
          ? "No se pudo mostrar esta página. Puedes reintentar o restablecer los datos de ejemplo guardados en este navegador."
          : "No se pudo mostrar esta página. Reintenta; si el problema sigue, recarga la aplicación."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => retry()} className="rounded-lg bg-chip px-4 py-2.5 text-sm font-medium text-marino">
          Reintentar
        </button>
        {enDemo && (
          <button
            type="button"
            onClick={() => {
              obtenerStore().getState().restaurarEjemplo(new Date());
              retry();
            }}
            className="rounded-lg bg-marino px-4 py-2.5 text-sm font-medium text-white"
          >
            Restablecer datos de ejemplo
          </button>
        )}
      </div>
    </div>
  );
}
