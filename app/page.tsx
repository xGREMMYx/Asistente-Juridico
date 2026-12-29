import { Suspense } from "react";
import { Chat } from "@/components/chat/Chat";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { proveedorElegido } from "@/lib/ia/proveedor";

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto filas={3} />}>
      <Chat modoPrueba={proveedorElegido() === "gemini"} />
    </Suspense>
  );
}
