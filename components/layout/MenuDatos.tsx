"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleUser, CloudOff, Database, LogIn, LogOut, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { DialogoConfirmar } from "@/components/ui/Dialogo";
import { obtenerStore, useLexStore } from "@/lib/store";
import { supabaseConfigurado } from "@/lib/supabase/cliente";
import { cerrarSesion, useModo, useSesion } from "@/lib/sesion";

export function MenuDatos({ oscuro = false, onAccion }: { oscuro?: boolean; onAccion?: () => void }) {
  const modo = useModo();
  const clase = oscuro
    ? "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-[#c9d5e4] no-underline hover:bg-marino-hover"
    : "flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-texto no-underline hover:bg-chip";
  const claseTitulo = `mb-1 flex items-center gap-2 px-3 text-xs font-semibold uppercase tracking-wide ${oscuro ? "text-[#8fa3bd]" : "text-suave"}`;

  return (
    <>
      {modo === "cuenta" ? (
        <MenuCuenta clase={clase} claseTitulo={claseTitulo} onAccion={onAccion} />
      ) : (
        <MenuDemo clase={clase} claseTitulo={claseTitulo} onAccion={onAccion} />
      )}
      <p className={`mt-2 px-3 text-xs ${oscuro ? "text-[#8fa3bd]" : "text-suave"}`}>
        <Link href="/terminos" className="hover:underline" onClick={onAccion}>
          Términos
        </Link>
        {" · "}
        <Link href="/privacidad" className="hover:underline" onClick={onAccion}>
          Privacidad
        </Link>
      </p>
    </>
  );
}

interface PropsMenu {
  clase: string;
  claseTitulo: string;
  onAccion?: () => void;
}

function MenuCuenta({ clase, claseTitulo, onAccion }: PropsMenu) {
  const router = useRouter();
  const sesion = useSesion();
  const pendientes = useLexStore((s) => Object.keys(s.pendientes).length);
  const [confirmar, setConfirmar] = useState(false);

  async function salir() {
    await cerrarSesion();
    onAccion?.();
    router.push("/");
  }

  return (
    <div>
      <p className={claseTitulo}>
        <CircleUser size={13} aria-hidden /> <span className="truncate normal-case">{sesion.tipo === "usuario" ? sesion.correo : "Mi cuenta"}</span>
      </p>
      {pendientes > 0 && (
        <p role="status" className="flex items-center gap-2 px-3 pb-1 text-xs text-aviso-borde">
          <CloudOff size={13} aria-hidden /> {pendientes} cambio(s) sin sincronizar
        </p>
      )}
      <Link href="/cuenta" className={clase} onClick={onAccion}>
        <CircleUser size={15} aria-hidden />
        Mi cuenta
      </Link>
      <button type="button" className={clase} onClick={() => (pendientes > 0 ? setConfirmar(true) : salir())}>
        <LogOut size={15} aria-hidden />
        Cerrar sesión
      </button>
      <DialogoConfirmar
        abierto={confirmar}
        titulo="Cerrar sesión"
        mensaje={`Hay ${pendientes} cambio(s) que aún no se guardan en el servidor (¿sin conexión?). Si cierras sesión ahora, se perderán.`}
        textoConfirmar="Cerrar sesión igual"
        onConfirmar={salir}
        onCerrar={() => setConfirmar(false)}
      />
    </div>
  );
}

function MenuDemo({ clase, claseTitulo, onAccion }: PropsMenu) {
  const [confirmar, setConfirmar] = useState<"restaurar" | "borrar" | null>(null);

  return (
    <div>
      {supabaseConfigurado && (
        <div className="mb-3">
          <Link href="/ingresar" className={clase} onClick={onAccion}>
            <LogIn size={15} aria-hidden />
            Ingresar
          </Link>
          <Link href="/registro" className={clase} onClick={onAccion}>
            <UserPlus size={15} aria-hidden />
            Crear cuenta
          </Link>
        </div>
      )}
      <p className={claseTitulo}>
        <Database size={13} aria-hidden /> Datos de ejemplo
      </p>
      <button type="button" className={clase} onClick={() => setConfirmar("restaurar")}>
        <RotateCcw size={15} aria-hidden />
        Restaurar datos de ejemplo
      </button>
      <button type="button" className={clase} onClick={() => setConfirmar("borrar")}>
        <Trash2 size={15} aria-hidden />
        Borrar todos los datos
      </button>

      <DialogoConfirmar
        abierto={confirmar === "restaurar"}
        titulo="Restaurar datos de ejemplo"
        mensaje="Se reemplazarán todas las causas y la actividad por los datos ficticios de demostración."
        textoConfirmar="Restaurar"
        onConfirmar={() => {
          obtenerStore().getState().restaurarEjemplo(new Date());
          onAccion?.();
        }}
        onCerrar={() => setConfirmar(null)}
      />
      <DialogoConfirmar
        abierto={confirmar === "borrar"}
        titulo="Borrar todos los datos"
        mensaje="Se eliminarán todas las causas, plazos, audiencias y la actividad guardadas en este navegador."
        textoConfirmar="Borrar todo"
        onConfirmar={() => {
          obtenerStore().getState().borrarTodo();
          onAccion?.();
        }}
        onCerrar={() => setConfirmar(null)}
      />
    </div>
  );
}
