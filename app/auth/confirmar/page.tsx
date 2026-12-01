import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { ConfirmarAcceso } from "@/components/cuenta/ConfirmarAcceso";

export const metadata = { title: "Confirmando acceso" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Confirmando acceso" />
      <ConfirmarAcceso />
    </>
  );
}
