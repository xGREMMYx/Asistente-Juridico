"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/Aviso";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { InformeLocalVista } from "@/components/analisis/InformeLocalVista";
import { InformeIAVista, textoInformeIA } from "@/components/analisis/InformeIAVista";
import { obtenerStore, useLexStore } from "@/lib/store";
import { analizarLocal, informeLocalATexto, type InformeLocal } from "@/lib/analisis-local";
import { MENSAJE_FALLBACK, solicitarAnalisis } from "@/lib/ia/cliente";
import { MAX_HECHOS, MIN_HECHOS } from "@/lib/ia/esquema";
import type { FuenteAnalisis, MotivoFallback } from "@/lib/ia/tipos";
import { MATERIAS, type Materia } from "@/lib/types";
import { supabaseConfigurado } from "@/lib/supabase/cliente";
import { useModo } from "@/lib/sesion";

type Resultado =
  | { tipo: "ia"; answer: string; sources: FuenteAnalisis[] }
  | { tipo: "local"; informe: InformeLocal; motivo?: MotivoFallback };

export function Analizador() {
  const causaParam = useSearchParams().get("causa") ?? "";
  const causas = useLexStore((s) => s.causas);
  const [causaId, setCausaId] = useState(() =>
    obtenerStore().getState().causas.some((c) => c.id === causaParam) ? causaParam : "",
  );
  const [materia, setMateria] = useState<Materia>(
    () => obtenerStore().getState().causas.find((c) => c.id === causaParam)?.materia ?? "Familia",
  );
  const [hechos, setHechos] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const enCuenta = useModo() === "cuenta";

  function registrar(r: Resultado) {
    setResultado(r);
    obtenerStore()
      .getState()
      .registrarActividad({
        tipo: "analisis",
        materia,
        modo: r.tipo,
        causaId: causaId || undefined,
        titulo: `Análisis ${materia}: ${hechos.trim().slice(0, 40)}…`,
        contenido: r.tipo === "ia" ? textoInformeIA(r.answer, r.sources) : informeLocalATexto(r.informe),
      });
  }

  function validar(): boolean {
    const n = hechos.trim().length;
    if (n < MIN_HECHOS) {
      setError(`Describe el caso con al menos ${MIN_HECHOS} caracteres.`);
      return false;
    }
    if (n > MAX_HECHOS) {
      setError(`El relato no puede superar ${MAX_HECHOS} caracteres.`);
      return false;
    }
    setError("");
    return true;
  }

  async function analizarConIA(e: FormEvent) {
    e.preventDefault();
    if (!validar()) return;
    // Con cuentas habilitadas, la IA es solo para usuarios registrados: la demo usa la pauta local.
    if (supabaseConfigurado && obtenerStore().getState().modo !== "cuenta") {
      registrar({ tipo: "local", informe: analizarLocal(materia, hechos), motivo: "sin_sesion" });
      return;
    }
    setCargando(true);
    setResultado(null);
    const r = await solicitarAnalisis(materia, hechos.trim());
    setCargando(false);
    registrar(r.ok ? { tipo: "ia", answer: r.answer, sources: r.sources } : { tipo: "local", informe: analizarLocal(materia, hechos), motivo: r.motivo });
  }

  function usarLocal() {
    if (!validar()) return;
    registrar({ tipo: "local", informe: analizarLocal(materia, hechos) });
  }

  return (
    <div className="space-y-4">
      <Tarjeta titulo="Consulta profesional de un caso" className="no-imprimir">
        <p className="mb-4 text-sm text-suave">
          {enCuenta
            ? "Describe los hechos relevantes, evitando datos personales innecesarios (nombres, RUT). El resultado es una pauta preliminar de trabajo, no un dictamen."
            : "Ingresa los hechos sin datos personales sensibles. El resultado será una pauta general de demostración, no un dictamen automático."}
        </p>
        <form onSubmit={analizarConIA} className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Materia">
            <select className={CLASE_CONTROL} value={materia} onChange={(e) => setMateria(e.target.value as Materia)}>
              {MATERIAS.map((m) => (
                <option key={m}>{m}</option>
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
                if (c) setMateria(c.materia);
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
          <Campo
            etiqueta="Relato del caso"
            className="sm:col-span-2"
            ayuda={
              <span className="flex justify-between gap-2">
                <span>{enCuenta ? "Evita nombres y RUT: no son necesarios para el análisis." : "No introduzcas datos confidenciales en esta prueba."}</span>
                <span className={hechos.length > MAX_HECHOS ? "text-peligro" : ""}>
                  {hechos.length}/{MAX_HECHOS}
                </span>
              </span>
            }
          >
            <textarea
              className={`${CLASE_CONTROL} min-h-36 resize-y`}
              value={hechos}
              maxLength={MAX_HECHOS}
              onChange={(e) => setHechos(e.target.value)}
              placeholder="Ejemplo: Una madre quiere fijar por primera vez una pensión de alimentos..."
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "error-relato" : undefined}
            />
          </Campo>
          {error && (
            <p id="error-relato" role="alert" className="text-sm text-peligro sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Boton type="submit" disabled={cargando}>
              {cargando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
              Analizar con IA y citar artículos
            </Boton>
            <Boton variante="secundario" onClick={usarLocal} disabled={cargando}>
              Usar pauta local
            </Boton>
          </div>
        </form>
      </Tarjeta>

      {cargando && (
        <Tarjeta>
          <p className="font-medium">Consultando legislación y preparando informe…</p>
          <p className="text-sm text-suave">Puede tardar algunos segundos.</p>
        </Tarjeta>
      )}

      {resultado && (
        <Tarjeta>
          {resultado.tipo === "ia" ? (
            <InformeIAVista answer={resultado.answer} sources={resultado.sources} />
          ) : (
            <>
              {resultado.motivo && <Aviso className="mb-4">{MENSAJE_FALLBACK[resultado.motivo]}</Aviso>}
              <InformeLocalVista informe={resultado.informe} />
            </>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
