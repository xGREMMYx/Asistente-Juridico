import { Suspense } from "react";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { DetalleCausa } from "@/components/causas/DetalleCausa";

export const metadata = { title: "Causa" };

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto filas={3} />}>
      <DetalleCausa />
    </Suspense>
  );
}
