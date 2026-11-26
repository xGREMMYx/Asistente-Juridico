import { Plus } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { BotonEnlace } from "@/components/ui/Boton";
import { AvisoDatos } from "@/components/causas/AvisoDatos";
import { ListaCausas } from "@/components/causas/ListaCausas";

export const metadata = { title: "Causas" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina
        titulo="Gestor de causas"
        subtitulo="Expedientes de demostración con plazos y audiencias"
        acciones={
          <BotonEnlace href="/causas/nueva">
            <Plus size={16} aria-hidden /> Nueva causa
          </BotonEnlace>
        }
      />
      <AvisoDatos />
      <ListaCausas />
    </>
  );
}
