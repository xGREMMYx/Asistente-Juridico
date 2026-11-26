import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { Aviso } from "@/components/ui/Aviso";
import { BibliotecaLegislativa } from "@/components/consulta/BibliotecaLegislativa";

export const metadata = { title: "Consulta legislativa" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Consulta legislativa" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      <Tarjeta titulo="Biblioteca legislativa">
        <Aviso className="mb-4">
          Enlaces externos a LeyChile. Verifica el texto consolidado y su vigencia en la fuente oficial antes de utilizarlo.
        </Aviso>
        <BibliotecaLegislativa />
      </Tarjeta>
    </>
  );
}
