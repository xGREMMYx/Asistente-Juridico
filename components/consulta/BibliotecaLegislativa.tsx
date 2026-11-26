"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { LEYES } from "@/lib/data/leyes";
import { coincide } from "@/lib/texto";

export function BibliotecaLegislativa() {
  const [q, setQ] = useState("");
  const leyes = LEYES.filter((l) => coincide(q, [l.nombre]));
  return (
    <>
      <Campo etiqueta="Buscar ley o código">
        <input type="search" className={CLASE_CONTROL} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. Código del Trabajo" />
      </Campo>
      {leyes.length === 0 ? (
        <p className="mt-4 text-sm text-suave">No se encontraron coincidencias.</p>
      ) : (
        <ul aria-label="Normas" className="mt-4 space-y-2">
          {leyes.map((l) => (
            <li key={l.url}>
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-lg border border-borde px-4 py-3 text-sm text-enlace hover:border-marino-claro"
              >
                {l.nombre}
                <ExternalLink size={14} className="shrink-0" aria-label="(se abre en LeyChile)" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
