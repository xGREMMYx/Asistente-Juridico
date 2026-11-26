"use client";

import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Boton } from "@/components/ui/Boton";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Etiqueta } from "@/components/ui/Etiqueta";
import { textoDias } from "@/components/dashboard/ProximosVencimientos";
import { obtenerStore } from "@/lib/store";
import { diasHasta, formatearFecha } from "@/lib/fechas";
import type { Causa } from "@/lib/types";

export function SeccionPlazos({ causa, hoy }: { causa: Causa; hoy: Date }) {
  const [descripcion, setDescripcion] = useState("");
  const [vence, setVence] = useState("");
  const store = obtenerStore().getState();
  const plazos = [...causa.plazos].sort((a, b) => a.vence.localeCompare(b.vence));

  function agregar(e: FormEvent) {
    e.preventDefault();
    if (!descripcion.trim() || !vence) return;
    store.agregarPlazo(causa.id, { descripcion: descripcion.trim(), vence });
    setDescripcion("");
    setVence("");
  }

  return (
    <Tarjeta id="plazos" titulo="Plazos">
      {plazos.length === 0 ? (
        <p className="text-sm text-suave">Sin plazos registrados.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {plazos.map((p) => {
            const dias = diasHasta(p.vence, hoy);
            const tono = p.cumplido ? "ok" : dias < 0 ? "peligro" : dias <= 2 ? "aviso" : "neutro";
            return (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-marino"
                  checked={p.cumplido}
                  onChange={() => store.alternarPlazo(causa.id, p.id)}
                  aria-label={`Cumplido: ${p.descripcion}`}
                />
                <span className={`min-w-0 flex-1 ${p.cumplido ? "text-suave line-through" : ""}`}>
                  <span className="block text-sm">{p.descripcion}</span>
                  <span className="block text-xs text-suave">{formatearFecha(p.vence)}</span>
                </span>
                <Etiqueta tono={tono}>{p.cumplido ? "Cumplido" : textoDias(dias)}</Etiqueta>
                <button
                  type="button"
                  onClick={() => store.eliminarPlazo(causa.id, p.id)}
                  aria-label={`Eliminar plazo ${p.descripcion}`}
                  className="rounded p-1.5 text-suave hover:bg-chip"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={agregar} className="no-imprimir mt-4 grid gap-3 border-t border-borde pt-4 sm:grid-cols-[1fr_11rem_auto] sm:items-end">
        <Campo etiqueta="Descripción del plazo">
          <input className={CLASE_CONTROL} required value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej. Contestar demanda" />
        </Campo>
        <Campo etiqueta="Vence">
          <input type="date" className={CLASE_CONTROL} required value={vence} onChange={(e) => setVence(e.target.value)} />
        </Campo>
        <Boton type="submit" variante="secundario">
          Agregar plazo
        </Boton>
      </form>
    </Tarjeta>
  );
}
