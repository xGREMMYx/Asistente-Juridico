import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { FormularioAcceso } from "@/components/cuenta/FormularioAcceso";

export const metadata = { title: "Crear cuenta" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Crear cuenta" subtitulo="Guarda tus causas de forma segura y úsalas en todos tus dispositivos" />
      <FormularioAcceso modo="registro" />
    </>
  );
}
