import { Suspense } from "react";
import { Chat } from "@/components/chat/Chat";
import { Esqueleto } from "@/components/ui/Esqueleto";

export default function Pagina() {
  return (
    <Suspense fallback={<Esqueleto filas={3} />}>
      <Chat />
    </Suspense>
  );
}
