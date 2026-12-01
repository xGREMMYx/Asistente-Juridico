"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/Aviso";
import { Campo, CLASE_CONTROL } from "@/components/ui/Campo";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { obtenerSupabase, supabaseConfigurado } from "@/lib/supabase/cliente";

export const MIN_CLAVE = 8;

type Estado = { tipo: "inicial" } | { tipo: "enviando" } | { tipo: "error"; mensaje: string } | { tipo: "revisa_correo"; mensaje: string };

/** Traduce los errores habituales de Supabase Auth; el resto queda genérico. */
export function mensajeError(e: { message?: string; code?: string } | null): string {
  const codigo = e?.code ?? "";
  if (codigo === "invalid_credentials") return "Correo o contraseña incorrectos.";
  if (codigo === "email_not_confirmed") return "Confirma tu correo antes de ingresar (revisa tu bandeja de entrada).";
  if (codigo === "user_already_exists") return "Ya existe una cuenta con ese correo. Ingresa o usa el enlace de acceso.";
  if (codigo === "weak_password") return `La contraseña es muy débil: usa al menos ${MIN_CLAVE} caracteres combinando letras y números.`;
  if (codigo === "over_email_send_rate_limit" || codigo === "over_request_rate_limit") return "Demasiados intentos. Espera unos minutos.";
  return "No se pudo completar la operación. Revisa tu conexión e inténtalo de nuevo.";
}

const redireccion = () => `${window.location.origin}/auth/confirmar`;

export function FormularioAcceso({ modo }: { modo: "ingresar" | "registro" }) {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [estado, setEstado] = useState<Estado>({ tipo: "inicial" });

  if (!supabaseConfigurado) {
    return (
      <Tarjeta>
        <p className="text-sm">Las cuentas de usuario no están habilitadas en esta instalación. Puedes seguir usando la demo.</p>
      </Tarjeta>
    );
  }

  const enviando = estado.tipo === "enviando";

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const supa = obtenerSupabase();
    if (!supa) return;
    if (modo === "registro" && !acepta) {
      setEstado({ tipo: "error", mensaje: "Debes aceptar los términos y la política de privacidad." });
      return;
    }
    setEstado({ tipo: "enviando" });
    if (modo === "ingresar") {
      const { error } = await supa.auth.signInWithPassword({ email: correo.trim(), password: clave });
      if (error) return setEstado({ tipo: "error", mensaje: mensajeError(error) });
      router.push("/");
      return;
    }
    const { data, error } = await supa.auth.signUp({
      email: correo.trim(),
      password: clave,
      options: { emailRedirectTo: redireccion() },
    });
    if (error) return setEstado({ tipo: "error", mensaje: mensajeError(error) });
    if (data.session) {
      router.push("/");
      return;
    }
    setEstado({ tipo: "revisa_correo", mensaje: "Te enviamos un correo para confirmar la cuenta. Abre el enlace para empezar." });
  }

  async function enlaceAcceso() {
    const supa = obtenerSupabase();
    if (!supa) return;
    if (!correo.trim()) return setEstado({ tipo: "error", mensaje: "Escribe tu correo para enviarte el enlace." });
    setEstado({ tipo: "enviando" });
    const { error } = await supa.auth.signInWithOtp({
      email: correo.trim(),
      options: { emailRedirectTo: redireccion(), shouldCreateUser: false },
    });
    if (error) return setEstado({ tipo: "error", mensaje: mensajeError(error) });
    setEstado({ tipo: "revisa_correo", mensaje: "Si el correo tiene una cuenta, te llegará un enlace para ingresar sin contraseña." });
  }

  if (estado.tipo === "revisa_correo") {
    return (
      <Tarjeta>
        <p role="status" className="text-sm leading-relaxed">
          {estado.mensaje}
        </p>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta className="max-w-md">
      <form onSubmit={enviar} className="grid gap-4">
        <Campo etiqueta="Correo electrónico">
          <input
            type="email"
            required
            autoComplete="email"
            className={CLASE_CONTROL}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda={modo === "registro" ? `Mínimo ${MIN_CLAVE} caracteres.` : undefined}>
          <input
            type="password"
            required
            minLength={modo === "registro" ? MIN_CLAVE : undefined}
            autoComplete={modo === "registro" ? "new-password" : "current-password"}
            className={CLASE_CONTROL}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        {modo === "registro" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
            <span>
              Acepto los{" "}
              <Link href="/terminos" className="text-enlace" target="_blank">
                términos de uso
              </Link>{" "}
              y la{" "}
              <Link href="/privacidad" className="text-enlace" target="_blank">
                política de privacidad
              </Link>
              .
            </span>
          </label>
        )}
        {estado.tipo === "error" && (
          <p role="alert" className="text-sm text-peligro">
            {estado.mensaje}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Boton type="submit" disabled={enviando}>
            {enviando ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            {modo === "ingresar" ? "Ingresar" : "Crear cuenta"}
          </Boton>
          {modo === "ingresar" && (
            <Boton variante="secundario" onClick={enlaceAcceso} disabled={enviando}>
              Enviarme un enlace de acceso
            </Boton>
          )}
        </div>
      </form>
      <p className="mt-4 text-sm text-suave">
        {modo === "ingresar" ? (
          <>
            ¿No tienes cuenta?{" "}
            <Link href="/registro" className="text-enlace">
              Crear una
            </Link>
            . ¿Olvidaste la contraseña? Usa el enlace de acceso y cámbiala en «Mi cuenta».
          </>
        ) : (
          <>
            ¿Ya tienes cuenta?{" "}
            <Link href="/ingresar" className="text-enlace">
              Ingresar
            </Link>
          </>
        )}
      </p>
      {modo === "registro" && (
        <Aviso className="mt-4">Tus causas se guardan en tu cuenta y se sincronizan entre tus dispositivos.</Aviso>
      )}
    </Tarjeta>
  );
}
