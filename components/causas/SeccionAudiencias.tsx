"use client";

import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Boton } from "@/components/ui/Boton";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { obtenerStore } from "@/lib/store";
import { formatearFechaHora } from "@/lib/fechas";
import type { Causa } from "@/lib/types";

export function SeccionAudiencias({ causa }: { causa: Causa }) {
  const [tipo, setTipo] = useState("");
  const [fecha, setFecha] = useState("");
  const [tribunal, setTribunal] = useState("");
  const store = obtenerStore().getState();
  const audiencias = [...causa.audiencias].sort((a, b) => a.fecha.localeCompare(b.fecha));

  function agregar(e: FormEvent) {
    e.preventDefault();
    if (!tipo.trim() || !fecha) return;
    store.agregarAudiencia(causa.id, { tipo: tipo.trim(), fecha, tribunal: tribunal.trim() || undefined });
    setTipo("");
    setFecha("");
    setTribunal("");
  }

  return (
    <Tarjeta id="audiencias" titulo="Audiencias">
      {audiencias.length === 0 ? (
        <p className="text-sm text-suave">Sin audiencias registradas.</p>
      ) : (
        <ul className="divide-y divide-borde">
          {audiencias.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{a.tipo}</span>
                <span className="block text-xs text-suave">
                  {formatearFechaHora(a.fecha)}
                  {a.tribunal ? ` · ${a.tribunal}` : ""}
                </span>
              </span>
              <button
                type="button"
                onClick={() => store.eliminarAudiencia(causa.id, a.id)}
                aria-label={`Eliminar audiencia ${a.tipo}`}
                className="rounded p-1.5 text-suave hover:bg-chip"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={agregar} className="no-imprimir mt-4 grid gap-3 border-t border-borde pt-4 sm:grid-cols-2">
        <Campo etiqueta="Tipo de audiencia">
          <input className={CLASE_CONTROL} required value={tipo} onChange={(e) => setTipo(e.target.value)} placeholder="Ej. Audiencia preparatoria" />
        </Campo>
        <Campo etiqueta="Fecha y hora">
          <input type="datetime-local" className={CLASE_CONTROL} required value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        <Campo etiqueta="Tribunal de la audiencia (opcional)" className="sm:col-span-2">
          <input className={CLASE_CONTROL} value={tribunal} onChange={(e) => setTribunal(e.target.value)} placeholder={causa.tribunal} />
        </Campo>
        <div className="sm:col-span-2">
          <Boton type="submit" variante="secundario">
            Agregar audiencia
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
