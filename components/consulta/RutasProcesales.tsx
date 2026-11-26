"use client";

import { useState } from "react";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Aviso } from "@/components/ui/Aviso";
import { PAUTAS } from "@/lib/data/pautas";
import { MATERIAS, type Materia } from "@/lib/types";

export function RutasProcesales() {
  const [materia, setMateria] = useState<Materia>("Familia");
  return (
    <>
      <Campo etiqueta="Materia" className="max-w-xs">
        <select className={CLASE_CONTROL} value={materia} onChange={(e) => setMateria(e.target.value as Materia)}>
          {MATERIAS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Campo>
      <h3 id="ruta-general" className="mt-5 mb-2 text-sm font-semibold uppercase tracking-wide text-suave">
        Ruta general
      </h3>
      <ol aria-labelledby="ruta-general" className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        {PAUTAS[materia].pasos.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <Aviso className="mt-4">Las reglas, excepciones, plazos y tribunal competente requieren verificación según el caso concreto.</Aviso>
    </>
  );
}
