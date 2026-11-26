"use client";

import { useState, type FormEvent } from "react";
import { Boton } from "@/components/ui/Boton";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { ESTADOS, ETIQUETA_ESTADO, MATERIAS, type EstadoCausa, type Materia, type NuevaCausa } from "@/lib/types";

const VACIA: NuevaCausa = {
  caratula: "",
  rol: "",
  materia: "Familia",
  tribunal: "",
  estado: "activa",
  cliente: "",
  fechaIngreso: "",
  notas: "",
};

export function FormularioCausa({
  inicial,
  onGuardar,
  onCancelar,
}: {
  inicial?: NuevaCausa;
  onGuardar: (d: NuevaCausa) => void;
  onCancelar?: () => void;
}) {
  const [d, setD] = useState<NuevaCausa>({ ...VACIA, ...inicial });
  const cambiar = <K extends keyof NuevaCausa>(k: K, v: NuevaCausa[K]) => setD((x) => ({ ...x, [k]: v }));

  function enviar(e: FormEvent) {
    e.preventDefault();
    onGuardar({
      ...d,
      caratula: d.caratula.trim(),
      tribunal: d.tribunal.trim(),
      cliente: d.cliente.trim(),
      rol: d.rol?.trim() || undefined,
      notas: d.notas?.trim() || undefined,
    });
  }

  return (
    <form onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Carátula" className="sm:col-span-2">
        <input className={CLASE_CONTROL} required value={d.caratula} onChange={(e) => cambiar("caratula", e.target.value)} placeholder="Ej. Pérez con Soto" />
      </Campo>
      <Campo etiqueta="Rol (opcional)">
        <input className={CLASE_CONTROL} value={d.rol ?? ""} onChange={(e) => cambiar("rol", e.target.value)} placeholder="Ej. C-1234-2026" />
      </Campo>
      <Campo etiqueta="Fecha de ingreso">
        <input type="date" className={CLASE_CONTROL} required value={d.fechaIngreso} onChange={(e) => cambiar("fechaIngreso", e.target.value)} />
      </Campo>
      <Campo etiqueta="Materia">
        <select className={CLASE_CONTROL} value={d.materia} onChange={(e) => cambiar("materia", e.target.value as Materia)}>
          {MATERIAS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Estado">
        <select className={CLASE_CONTROL} value={d.estado} onChange={(e) => cambiar("estado", e.target.value as EstadoCausa)}>
          {ESTADOS.map((s) => (
            <option key={s} value={s}>
              {ETIQUETA_ESTADO[s]}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Tribunal">
        <input className={CLASE_CONTROL} required value={d.tribunal} onChange={(e) => cambiar("tribunal", e.target.value)} placeholder="Ej. Juzgado de Familia de Talca" />
      </Campo>
      <Campo etiqueta="Cliente">
        <input className={CLASE_CONTROL} required value={d.cliente} onChange={(e) => cambiar("cliente", e.target.value)} placeholder="Nombre ficticio" />
      </Campo>
      <Campo etiqueta="Notas (opcional)" className="sm:col-span-2">
        <textarea className={`${CLASE_CONTROL} min-h-24`} value={d.notas ?? ""} onChange={(e) => cambiar("notas", e.target.value)} />
      </Campo>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Boton type="submit">Guardar causa</Boton>
        {onCancelar && (
          <Boton variante="secundario" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  );
}
