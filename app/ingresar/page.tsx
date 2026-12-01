import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { FormularioAcceso } from "@/components/cuenta/FormularioAcceso";

export const metadata = { title: "Ingresar" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Ingresar" subtitulo="Accede a tus causas desde cualquier dispositivo" />
      <FormularioAcceso modo="ingresar" />
    </>
  );
}
