"use client";

import Link from "next/link";
import { Aviso } from "@/components/ui/Aviso";
import { supabaseConfigurado } from "@/lib/supabase/cliente";
import { useModo } from "@/lib/sesion";

/** Solo en la demo: los datos viven en este navegador. Con cuenta se guardan en el servidor. */
export function AvisoDatos() {
  if (useModo() !== "demo") return null;
  return (
    <Aviso className="mb-4">
      Modo demo: los datos se guardan solo en este navegador. No ingreses información confidencial o de causas reales.
      {supabaseConfigurado && (
        <>
          {" "}
          <Link href="/registro" className="font-medium text-enlace">
            Crea una cuenta
          </Link>{" "}
          para guardar tus causas de forma segura.
        </>
      )}
    </Aviso>
  );
}
