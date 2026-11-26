import { Suspense } from "react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { Analizador } from "@/components/analisis/Analizador";

export const metadata = { title: "Analizador de casos" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Analizador de casos" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      <Suspense fallback={<Esqueleto filas={2} />}>
        <Analizador />
      </Suspense>
    </>
  );
}
