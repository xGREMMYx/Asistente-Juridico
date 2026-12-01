"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Download, Loader2 } from "lucide-react";
import { Boton, BotonEnlace } from "@/components/ui/Boton";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { MIN_CLAVE, mensajeError } from "@/components/cuenta/FormularioAcceso";
import { cerrarSesion, useModo, useSesion } from "@/lib/sesion";
import { obtenerSupabase, tokenDeAcceso } from "@/lib/supabase/cliente";
import { obtenerStore, useLexStore } from "@/lib/store";
import { filaAActividad, filaACausa } from "@/lib/sync/sincronizar";
import { aFechaISO } from "@/lib/fechas";

const PALABRA_CONFIRMAR = "ELIMINAR";

export function PanelCuenta() {
  const modo = useModo();
  const sesion = useSesion();

  if (modo === null) return <Esqueleto filas={3} />;
  if (modo !== "cuenta") {
    return (
      <Tarjeta>
        <p className="text-sm">No has iniciado sesión.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <BotonEnlace href="/ingresar">Ingresar</BotonEnlace>
          <BotonEnlace href="/registro" variante="secundario">
            Crear cuenta
          </BotonEnlace>
        </div>
      </Tarjeta>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Tarjeta titulo="Datos de la cuenta">
        <dl className="grid gap-2 text-sm">
          <div>
            <dt className="text-suave">Correo</dt>
            <dd className="font-medium break-all">{sesion.tipo === "usuario" ? sesion.correo : "—"}</dd>
          </div>
        </dl>
        <UsoIa />
      </Tarjeta>
      <CambiarClave />
      <Exportar />
      <EliminarCuenta />
    </div>
  );
}

function UsoIa() {
  const [uso, setUso] = useState<{ usoIa: number; cuotaIa: number } | "error" | null>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const token = await tokenDeAcceso();
        const r = await fetch("/api/cuenta", { headers: token ? { authorization: `Bearer ${token}` } : {} });
        const d = r.ok ? await r.json() : null;
        if (activo) setUso(d ?? "error");
      } catch {
        if (activo) setUso("error");
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="mt-4 text-sm">
      <p className="text-suave">Análisis con IA este mes</p>
      {uso === null ? (
        <p>Cargando…</p>
      ) : uso === "error" ? (
        <p>No disponible sin conexión.</p>
      ) : (
        <>
          <p className="font-medium">
            {uso.usoIa} de {uso.cuotaIa}
          </p>
          <div className="mt-1 h-2 rounded-full bg-chip" aria-hidden>
            <div className="h-2 rounded-full bg-marino" style={{ width: `${Math.min(100, (uso.usoIa / Math.max(1, uso.cuotaIa)) * 100)}%` }} />
          </div>
        </>
      )}
    </div>
  );
}

function CambiarClave() {
  const [clave, setClave] = useState("");
  const [estado, setEstado] = useState<{ tipo: "inicial" | "enviando" | "ok" } | { tipo: "error"; mensaje: string }>({ tipo: "inicial" });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEstado({ tipo: "enviando" });
    const { error } = (await obtenerSupabase()?.auth.updateUser({ password: clave })) ?? { error: null };
    if (error) return setEstado({ tipo: "error", mensaje: mensajeError(error) });
    setClave("");
    setEstado({ tipo: "ok" });
  }

  return (
    <Tarjeta titulo="Cambiar contraseña">
      <form onSubmit={enviar} className="grid gap-3">
        <Campo etiqueta="Nueva contraseña" ayuda={`Mínimo ${MIN_CLAVE} caracteres.`}>
          <input
            type="password"
            required
            minLength={MIN_CLAVE}
            autoComplete="new-password"
            className={CLASE_CONTROL}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        {estado.tipo === "error" && (
          <p role="alert" className="text-sm text-peligro">
            {estado.mensaje}
          </p>
        )}
        {estado.tipo === "ok" && (
          <p role="status" className="text-sm">
            Contraseña actualizada.
          </p>
        )}
        <div>
          <Boton type="submit" disabled={estado.tipo === "enviando"}>
            Guardar contraseña
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

/** Portabilidad: descarga todo lo guardado en el servidor (o la copia local si no hay conexión). */
function Exportar() {
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState("");

  async function exportar() {
    setCargando(true);
    setAviso("");
    let datos: { causas: unknown[]; actividad: unknown[] };
    const supa = obtenerSupabase();
    try {
      if (!supa) throw new Error("sin cliente");
      const [c, a] = await Promise.all([
        supa.from("causas").select("*").order("created_at", { ascending: false }),
        supa.from("actividad").select("*").order("fecha", { ascending: false }),
      ]);
      if (c.error || a.error) throw c.error ?? a.error;
      datos = { causas: c.data.map(filaACausa), actividad: a.data.map(filaAActividad) };
    } catch {
      const s = obtenerStore().getState();
      datos = { causas: s.causas, actividad: s.actividad };
      setAviso("Sin conexión: se exportó la copia guardada en este dispositivo (actividad limitada a la más reciente).");
    }
    const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), ...datos }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lex-chile-${aFechaISO(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setCargando(false);
  }

  return (
    <Tarjeta titulo="Exportar mis datos">
      <p className="text-sm text-suave">Descarga todas tus causas, plazos, audiencias y actividad en un archivo JSON.</p>
      <Boton variante="secundario" className="mt-3" onClick={exportar} disabled={cargando}>
        {cargando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />}
        Exportar (JSON)
      </Boton>
      {aviso && (
        <p role="status" className="mt-2 text-xs text-suave">
          {aviso}
        </p>
      )}
    </Tarjeta>
  );
}

function EliminarCuenta() {
  const router = useRouter();
  const pendientes = useLexStore((s) => Object.keys(s.pendientes).length);
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"inicial" | "enviando" | "error">("inicial");

  async function eliminar() {
    setEstado("enviando");
    try {
      const token = await tokenDeAcceso();
      const r = await fetch("/api/cuenta", { method: "DELETE", headers: token ? { authorization: `Bearer ${token}` } : {} });
      if (!r.ok) throw new Error(String(r.status));
      await cerrarSesion();
      router.push("/");
    } catch {
      setEstado("error");
    }
  }

  return (
    <Tarjeta titulo="Eliminar cuenta">
      <p className="text-sm text-suave">
        Borra tu cuenta y todos tus datos del servidor de forma permanente. Exporta antes lo que quieras conservar.
      </p>
      <Boton variante="peligro" className="mt-3" onClick={() => setAbierto(true)}>
        Eliminar mi cuenta
      </Boton>
      <Dialogo abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Eliminar cuenta">
        <p className="text-sm leading-relaxed">
          Esta acción no se puede deshacer. Se eliminarán tu cuenta, tus causas y tu actividad.
          {pendientes > 0 && ` Hay ${pendientes} cambio(s) sin sincronizar que también se perderán.`}
        </p>
        <Campo etiqueta={`Escribe ${PALABRA_CONFIRMAR} para confirmar`} className="mt-4">
          <input className={CLASE_CONTROL} value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        </Campo>
        {estado === "error" && (
          <p role="alert" className="mt-2 text-sm text-peligro">
            No se pudo eliminar la cuenta. Revisa tu conexión e inténtalo de nuevo.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Boton variante="secundario" onClick={() => setAbierto(false)}>
            Cancelar
          </Boton>
          <Boton variante="peligro" disabled={texto !== PALABRA_CONFIRMAR || estado === "enviando"} onClick={eliminar}>
            Eliminar definitivamente
          </Boton>
        </div>
      </Dialogo>
    </Tarjeta>
  );
}
