"use client";

import { useRouter } from "next/navigation";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { AvisoDatos } from "@/components/causas/AvisoDatos";
import { FormularioCausa } from "@/components/causas/FormularioCausa";
import { obtenerStore } from "@/lib/store";

export default function Pagina() {
  const router = useRouter();
  return (
    <>
      <EncabezadoPagina titulo="Nueva causa" subtitulo="Registra un expediente de práctica" />
      <AvisoDatos />
      <Tarjeta>
        <FormularioCausa
          onGuardar={(d) => {
            const id = obtenerStore().getState().crearCausa(d);
            router.push(`/causa?id=${encodeURIComponent(id)}`);
          }}
          onCancelar={() => router.push("/causas")}
        />
      </Tarjeta>
    </>
  );
}
