"use client";

import { useState } from "react";
import { Copy, Printer } from "lucide-react";
import { Boton } from "@/components/ui/Boton";

/** Botones Copiar e Imprimir para un texto. */
export function AccionesTexto({ texto, etiquetaCopiar = "Copiar" }: { texto: string; etiquetaCopiar?: string }) {
  const [mensaje, setMensaje] = useState("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setMensaje("Copiado al portapapeles.");
    } catch {
      setMensaje("Selecciona y copia el texto manualmente.");
    }
  }

  return (
    <div className="no-imprimir mt-4 flex flex-wrap items-center gap-2">
      <Boton variante="secundario" onClick={copiar}>
        <Copy size={15} aria-hidden /> {etiquetaCopiar}
      </Boton>
      <Boton variante="secundario" onClick={() => window.print()}>
        <Printer size={15} aria-hidden /> Imprimir
      </Boton>
      <span role="status" className="text-xs text-suave">
        {mensaje}
      </span>
    </div>
  );
}
