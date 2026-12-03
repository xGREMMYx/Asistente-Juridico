"use client";

import { useEffect, useState } from "react";
import { Dialogo } from "@/components/ui/Dialogo";
import { Boton } from "@/components/ui/Boton";
import { obtenerSupabase, tokenDeAcceso } from "@/lib/supabase/cliente";
import { useModo, useSesion } from "@/lib/sesion";
import {
  datosDemoImportables,
  descartarDatosDemo,
  entrarCuenta,
  obtenerStorageNavegador,
  obtenerStore,
  salirCuenta,
  useLexStore,
} from "@/lib/store";
import { sincronizar } from "@/lib/sync/sincronizar";
import { remotoApi } from "@/lib/sync/remoto-api";

const RETRASO_TRAS_CAMBIO_MS = 1500;
const MAX_ESPERA_REINTENTO_MS = 60_000;

/**
 * Conecta la sesión de Supabase con el store: abre la caché de la cuenta, sincroniza
 * (al iniciar, tras cada cambio, al volver la conexión y al volver a la app) y vuelve a la demo al salir.
 */
export function ControladorSesion() {
  const sesion = useSesion();
  const usuarioId = sesion.tipo === "usuario" ? sesion.id : null;

  useEffect(() => {
    const store = obtenerStore();
    const storage = obtenerStorageNavegador();
    if (sesion.tipo === "anonimo" && store.getState().modo === "cuenta") salirCuenta(store, storage);
  }, [sesion.tipo]);

  useEffect(() => {
    if (!usuarioId || !obtenerSupabase()) return;
    const store = obtenerStore();
    entrarCuenta(store, obtenerStorageNavegador(), usuarioId);
    // Vía /api/datos: el servidor cifra antes de guardar en Supabase.
    const remoto = remotoApi(tokenDeAcceso);

    let temporizador: ReturnType<typeof setTimeout> | undefined;
    let enCurso = false;
    let repetir = false;
    let fallos = 0;
    let activo = true;

    const programar = (ms: number) => {
      clearTimeout(temporizador);
      temporizador = setTimeout(ejecutar, ms);
    };

    async function ejecutar() {
      if (!activo || navigator.onLine === false) return;
      if (enCurso) {
        repetir = true;
        return;
      }
      enCurso = true;
      const r = await sincronizar(store, remoto);
      enCurso = false;
      if (!activo) return;
      if (!r.ok) {
        console.warn("No se pudo sincronizar; se reintentará.", r.error);
        fallos++;
        programar(Math.min(MAX_ESPERA_REINTENTO_MS, 2000 * 2 ** fallos));
      } else {
        fallos = 0;
        if (repetir) programar(0);
      }
      repetir = false;
    }

    programar(0);
    const desuscribir = store.subscribe((s, previo) => {
      if (s.pendientes !== previo.pendientes && Object.keys(s.pendientes).length > 0) programar(RETRASO_TRAS_CAMBIO_MS);
    });
    const alConectar = () => programar(0);
    const alVolver = () => {
      if (document.visibilityState === "visible") programar(0);
    };
    window.addEventListener("online", alConectar);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      activo = false;
      clearTimeout(temporizador);
      desuscribir();
      window.removeEventListener("online", alConectar);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [usuarioId]);

  return <ImportarDemo />;
}

/** Al abrir una cuenta en un navegador con datos propios de la demo, ofrece subirlos. */
function ImportarDemo() {
  const modo = useModo();
  const usuarioId = useLexStore((s) => s.usuarioId);
  if (modo !== "cuenta" || !usuarioId) return null;
  return <DialogoImportar key={usuarioId} />;
}

function DialogoImportar() {
  const [datos, setDatos] = useState(() => datosDemoImportables(obtenerStorageNavegador()));
  if (!datos) return null;

  const cerrar = () => {
    descartarDatosDemo(obtenerStorageNavegador());
    setDatos(null);
  };

  return (
    <Dialogo abierto onCerrar={() => setDatos(null)} titulo="Datos de la demo en este navegador">
      <p className="text-sm leading-relaxed">
        Este navegador tiene {datos.causas.length} causa(s) y {datos.actividad.length} registro(s) de actividad creados en el modo demo. Puedes
        subirlos a tu cuenta o descartarlos. Si modificaste los datos de ejemplo, también se incluirán.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Boton variante="secundario" onClick={cerrar}>
          Descartar
        </Boton>
        <Boton
          onClick={() => {
            obtenerStore().getState().importarDatos(datos);
            cerrar();
          }}
        >
          Subir a mi cuenta
        </Boton>
      </div>
    </Dialogo>
  );
}
