import { Suspense } from "react";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { VisorActividad } from "@/components/actividad/VisorActividad";

export const metadata = { title: "Registro de actividad" };

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto filas={2} />}>
      <VisorActividad />
    </Suspense>
  );
}
