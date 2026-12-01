"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { BotonEnlace } from "@/components/ui/Boton";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { useSesion } from "@/lib/sesion";
import { useHidratado } from "@/lib/use-hidratado";

const ESPERA_MAXIMA_MS = 15_000;

/**
 * Destino de los enlaces del correo (confirmación y acceso sin contraseña). El cliente de Supabase
 * canjea el código de la URL al iniciar (PKCE); aquí solo se espera la sesión.
 */
export function ConfirmarAcceso() {
  const router = useRouter();
  const sesion = useSesion();
  const [agotado, setAgotado] = useState(false);
  const hidratado = useHidratado();

  useEffect(() => {
    if (sesion.tipo === "usuario") router.replace("/");
  }, [sesion.tipo, router]);

  useEffect(() => {
    const t = setTimeout(() => setAgotado(true), ESPERA_MAXIMA_MS);
    return () => clearTimeout(t);
  }, []);

  const conError = hidratado && new URLSearchParams(window.location.search).has("error");

  if (agotado || conError) {
    return (
      <Tarjeta>
        <p className="text-sm">El enlace no es válido o ya expiró. Vuelve a solicitarlo.</p>
        <BotonEnlace href="/ingresar" className="mt-4">
          Ir a ingresar
        </BotonEnlace>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta>
      <p role="status" className="flex items-center gap-2 text-sm">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Verificando tu acceso…
      </p>
    </Tarjeta>
  );
}
