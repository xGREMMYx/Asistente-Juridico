"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Copy, Download, Printer } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/Aviso";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { obtenerStore, useLexStore } from "@/lib/store";
import { generarPlantilla, TIPOS_ESCRITO, type TipoEscrito } from "@/lib/plantilla-escrito";
import { MATERIAS, type Materia } from "@/lib/types";

export const NOMBRE_ARCHIVO = "LEX_Chile_borrador.txt";

function descargarTexto(texto: string) {
  const blob = new Blob([texto], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = NOMBRE_ARCHIVO;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Redactor() {
  const causaParam = useSearchParams().get("causa") ?? "";
  const causas = useLexStore((s) => s.causas);
  const inicial = obtenerStore().getState().causas.find((c) => c.id === causaParam);

  const [tipo, setTipo] = useState<TipoEscrito>("Demanda");
  const [causaId, setCausaId] = useState(inicial?.id ?? "");
  const [tribunal, setTribunal] = useState(inicial?.tribunal ?? "");
  const [materia, setMateria] = useState<Materia>(inicial?.materia ?? "Familia");
  const [peticion, setPeticion] = useState("");
  const [borrador, setBorrador] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [idRegistro, setIdRegistro] = useState<string | null>(null);

  /** El registro de actividad guarda el borrador tal como quedó editado. */
  function guardarEdicion() {
    if (idRegistro && borrador !== null) obtenerStore().getState().actualizarActividad(idRegistro, { contenido: borrador });
  }

  function generar(e: FormEvent) {
    e.preventDefault();
    const texto = generarPlantilla({ tipo, tribunal, peticion });
    setBorrador(texto);
    setMensaje("");
    const id = obtenerStore()
      .getState()
      .registrarActividad({
        tipo: "escrito",
        materia,
        causaId: causaId || undefined,
        titulo: `${tipo} · ${tribunal.trim() || "Sin tribunal"}`,
        contenido: texto,
      });
    setIdRegistro(id);
  }

  async function copiar() {
    guardarEdicion();
    try {
      await navigator.clipboard.writeText(borrador ?? "");
      setMensaje("Copiado al portapapeles.");
    } catch {
      setMensaje("Selecciona y copia el texto manualmente.");
    }
  }

  return (
    <div className="space-y-4">
      <Tarjeta titulo="Plantilla de escrito jurídico" className="no-imprimir">
        <Aviso className="mb-4">Generador de estructura editable: no redacta hechos ni fundamentos legales automáticamente.</Aviso>
        <form onSubmit={generar} className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Tipo de escrito">
            <select className={CLASE_CONTROL} value={tipo} onChange={(e) => setTipo(e.target.value as TipoEscrito)}>
              {TIPOS_ESCRITO.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Causa asociada (opcional)">
            <select
              className={CLASE_CONTROL}
              value={causaId}
              onChange={(e) => {
                setCausaId(e.target.value);
                const c = causas.find((x) => x.id === e.target.value);
                if (c) {
                  setTribunal(c.tribunal);
                  setMateria(c.materia);
                }
              }}
            >
              <option value="">Sin causa asociada</option>
              {causas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caratula}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Tribunal">
            <input className={CLASE_CONTROL} value={tribunal} onChange={(e) => setTribunal(e.target.value)} placeholder="Ej. Juzgado de Familia de..." />
          </Campo>
          <Campo etiqueta="Materia">
            <select className={CLASE_CONTROL} value={materia} onChange={(e) => setMateria(e.target.value as Materia)}>
              {MATERIAS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Materia y petición" className="sm:col-span-2">
            <textarea
              className={`${CLASE_CONTROL} min-h-32 resize-y`}
              value={peticion}
              onChange={(e) => setPeticion(e.target.value)}
              placeholder="Indica lo solicitado, sin datos sensibles"
            />
          </Campo>
          <div className="sm:col-span-2">
            <Boton type="submit">Generar plantilla</Boton>
          </div>
        </form>
      </Tarjeta>

      {borrador !== null && (
        <Tarjeta>
          <Campo etiqueta="Borrador editable" className="no-imprimir">
            <textarea
              className={`${CLASE_CONTROL} min-h-[360px] resize-y font-mono text-[13px] leading-relaxed`}
              value={borrador}
              onChange={(e) => setBorrador(e.target.value)}
              onBlur={guardarEdicion}
            />
          </Campo>
          <pre className="hidden font-serif text-[12pt] leading-relaxed whitespace-pre-wrap print:block">{borrador}</pre>
          <div className="no-imprimir mt-4 flex flex-wrap items-center gap-2">
            <Boton variante="secundario" onClick={copiar}>
              <Copy size={15} aria-hidden /> Copiar
            </Boton>
            <Boton variante="secundario" onClick={() => {
                guardarEdicion();
                descargarTexto(borrador);
              }}>
              <Download size={15} aria-hidden /> Descargar TXT
            </Boton>
            <Boton
              variante="secundario"
              onClick={() => {
                guardarEdicion();
                window.print();
              }}
            >
              <Printer size={15} aria-hidden /> Imprimir
            </Boton>
            <span role="status" className="text-xs text-suave">
              {mensaje}
            </span>
          </div>
        </Tarjeta>
      )}
    </div>
  );
}
