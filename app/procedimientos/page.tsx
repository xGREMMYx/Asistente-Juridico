import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { RutasProcesales } from "@/components/consulta/RutasProcesales";

export const metadata = { title: "Asistente procesal" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Asistente procesal" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      <Tarjeta titulo="Rutas procesales orientativas">
        <RutasProcesales />
      </Tarjeta>
    </>
  );
}
