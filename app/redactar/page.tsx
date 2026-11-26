import { Suspense } from "react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { Redactor } from "@/components/redactor/Redactor";

export const metadata = { title: "Redactor jurídico" };

export default function Pagina() {
  return (
    <>
      <div className="no-imprimir">
        <EncabezadoPagina titulo="Redactor jurídico" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      </div>
      <Suspense fallback={<Esqueleto filas={2} />}>
        <Redactor />
      </Suspense>
    </>
  );
}
