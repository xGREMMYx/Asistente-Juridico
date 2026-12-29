"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Boton } from "@/components/ui/Boton";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Dialogo, DialogoConfirmar } from "@/components/ui/Dialogo";
import { borrar, renombrar } from "@/lib/chat/cliente";
import { MAX_TITULO } from "@/lib/chat/esquema";
import type { ResumenConversacion } from "@/lib/chat/tipos";
import { formatearFecha } from "@/lib/fechas";
import { normalizar } from "@/lib/texto";

export function Historial({
  conversaciones,
  actual,
  onElegir,
  onCambio,
}: {
  /** null: cargando */
  conversaciones: ResumenConversacion[] | null | "error";
  actual: string | null;
  /** null: conversación nueva */
  onElegir: (id: string | null) => void;
  onCambio: (lista: ResumenConversacion[]) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [renombrando, setRenombrando] = useState<ResumenConversacion | null>(null);
  const [borrando, setBorrando] = useState<ResumenConversacion | null>(null);
  const [error, setError] = useState("");
  const lista = Array.isArray(conversaciones) ? conversaciones : [];
  const visibles = lista.filter((c) => normalizar(c.titulo).includes(normalizar(busqueda.trim())));

  async function eliminar(c: ResumenConversacion) {
    setError("");
    try {
      await borrar(c.id);
      onCambio(lista.filter((x) => x.id !== c.id));
      if (c.id === actual) onElegir(null);
    } catch {
      setError("No se pudo borrar la conversación.");
    }
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <Boton onClick={() => onElegir(null)}>
        <Plus size={16} aria-hidden /> Nueva conversación
      </Boton>
      <input
        type="search"
        aria-label="Buscar conversaciones"
        placeholder="Buscar conversaciones"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        className={`${CLASE_CONTROL} text-sm`}
      />
      {error && (
        <p role="alert" className="text-xs text-peligro">
          {error}
        </p>
      )}
      {conversaciones === null ? (
        <p className="px-1 text-sm text-suave">Cargando historial…</p>
      ) : conversaciones === "error" ? (
        <p className="px-1 text-sm text-suave">No se pudo cargar el historial. Revisa tu conexión.</p>
      ) : visibles.length === 0 ? (
        <p className="px-1 text-sm text-suave">{lista.length ? "Ninguna conversación coincide." : "Aquí aparecerán tus conversaciones."}</p>
      ) : (
        <ul aria-label="Conversaciones" className="-mx-1 min-h-0 space-y-0.5 overflow-y-auto px-1">
          {visibles.map((c) => (
            <li key={c.id} className={`flex items-center rounded-lg ${c.id === actual ? "bg-chip" : "hover:bg-[#e9eef5]"}`}>
              <button
                type="button"
                onClick={() => onElegir(c.id)}
                aria-current={c.id === actual ? "true" : undefined}
                className="min-w-0 flex-1 px-2.5 py-2 text-left"
              >
                <span className="block truncate text-sm">{c.titulo}</span>
                <span className="block text-xs text-suave">{formatearFecha(c.fecha)}</span>
              </button>
              <button type="button" onClick={() => setRenombrando(c)} aria-label={`Renombrar: ${c.titulo}`} className="rounded p-2 text-suave hover:text-marino">
                <Pencil size={14} aria-hidden />
              </button>
              <button type="button" onClick={() => setBorrando(c)} aria-label={`Borrar: ${c.titulo}`} className="mr-1 rounded p-2 text-suave hover:text-peligro">
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {renombrando && (
        <DialogoRenombrar
          conversacion={renombrando}
          onCerrar={() => setRenombrando(null)}
          onListo={(titulo) => {
            onCambio(lista.map((x) => (x.id === renombrando.id ? { ...x, titulo } : x)));
            setRenombrando(null);
          }}
        />
      )}
      <DialogoConfirmar
        abierto={borrando !== null}
        titulo="Borrar conversación"
        mensaje={`Se borrará «${borrando?.titulo ?? ""}» de forma permanente.`}
        textoConfirmar="Borrar"
        onConfirmar={() => borrando && eliminar(borrando)}
        onCerrar={() => setBorrando(null)}
      />
    </div>
  );
}

function DialogoRenombrar({
  conversacion,
  onCerrar,
  onListo,
}: {
  conversacion: ResumenConversacion;
  onCerrar: () => void;
  onListo: (titulo: string) => void;
}) {
  const [titulo, setTitulo] = useState(conversacion.titulo);
  const [estado, setEstado] = useState<"inicial" | "enviando" | "error">("inicial");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const limpio = titulo.trim();
    if (!limpio) return;
    setEstado("enviando");
    try {
      await renombrar(conversacion.id, limpio);
      onListo(limpio);
    } catch {
      setEstado("error");
    }
  }

  return (
    <Dialogo abierto onCerrar={onCerrar} titulo="Renombrar conversación">
      <form onSubmit={guardar}>
        <Campo etiqueta="Título">
          <input required maxLength={MAX_TITULO} value={titulo} onChange={(e) => setTitulo(e.target.value)} className={CLASE_CONTROL} />
        </Campo>
        {estado === "error" && (
          <p role="alert" className="mt-2 text-sm text-peligro">
            No se pudo guardar el título.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={estado === "enviando"}>
            Guardar título
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}
