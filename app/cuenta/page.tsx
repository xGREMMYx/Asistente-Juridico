import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { PanelCuenta } from "@/components/cuenta/PanelCuenta";

export const metadata = { title: "Mi cuenta" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Mi cuenta" subtitulo="Acceso, uso de IA y tus datos" />
      <PanelCuenta />
    </>
  );
}
