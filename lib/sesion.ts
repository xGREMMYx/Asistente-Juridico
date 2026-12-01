"use client";

import { useSyncExternalStore } from "react";
import { obtenerSupabase, supabaseConfigurado } from "@/lib/supabase/cliente";
import { obtenerStorageNavegador, obtenerStore, salirCuenta, useLexStore, type Modo } from "@/lib/store";
import { useHidratado } from "@/lib/use-hidratado";

export type EstadoSesion =
  | { tipo: "sin_configurar" }
  | { tipo: "cargando" }
  | { tipo: "anonimo" }
  | { tipo: "usuario"; id: string; correo: string | null };

const INICIAL: EstadoSesion = supabaseConfigurado ? { tipo: "cargando" } : { tipo: "sin_configurar" };
let actual: EstadoSesion = INICIAL;
const oyentes = new Set<() => void>();
let escuchando = false;

function escuchar() {
  if (escuchando) return;
  const supa = obtenerSupabase();
  if (!supa) return;
  escuchando = true;
  // Emite INITIAL_SESSION al suscribirse; la sesión sale de localStorage, así funciona sin conexión.
  supa.auth.onAuthStateChange((_evento, sesion) => {
    const u = sesion?.user;
    const siguiente: EstadoSesion = u ? { tipo: "usuario", id: u.id, correo: u.email ?? null } : { tipo: "anonimo" };
    // Renovar el token no cambia al usuario: se conserva la referencia para no re-renderizar.
    if (siguiente.tipo === actual.tipo && (siguiente.tipo !== "usuario" || (actual.tipo === "usuario" && actual.id === siguiente.id && actual.correo === siguiente.correo))) return;
    actual = siguiente;
    oyentes.forEach((f) => f());
  });
}

function suscribir(f: () => void) {
  escuchar();
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

export function useSesion(): EstadoSesion {
  return useSyncExternalStore(
    suscribir,
    () => actual,
    () => INICIAL,
  );
}

/** Modo del store, o null hasta hidratar (el servidor no sabe si hay una cuenta abierta). */
export function useModo(): Modo | null {
  const hidratado = useHidratado();
  const modo = useLexStore((s) => s.modo);
  return hidratado ? modo : null;
}

/** Cierra la sesión en este dispositivo y borra la caché local de la cuenta. */
export async function cerrarSesion(): Promise<void> {
  try {
    await obtenerSupabase()?.auth.signOut({ scope: "local" });
  } catch {
    // Sin conexión o cuenta ya eliminada: igual se limpia este dispositivo.
  }
  salirCuenta(obtenerStore(), obtenerStorageNavegador());
}
