import { Suspense } from "react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { Analizador } from "@/components/analisis/Analizador";
import { AvisoGemini } from "@/components/ui/AvisoGemini";
import { proveedorElegido } from "@/lib/ia/proveedor";

export const metadata = { title: "Analizador de casos" };

export default function Pagina() {
  return (
    <>
      <EncabezadoPagina titulo="Analizador de casos" subtitulo="Prototipo para revisión por un profesional del Derecho" />
      {proveedorElegido() === "gemini" && <AvisoGemini className="mb-4" />}
      <Suspense fallback={<Esqueleto filas={2} />}>
        <Analizador />
      </Suspense>
    </>
  );
}
