import { WifiOff } from "lucide-react";
import { BotonEnlace } from "@/components/ui/Boton";

export const metadata = { title: "Sin conexión" };

export default function Pagina() {
  return (
    <div className="rounded-xl border border-borde bg-white px-6 py-12 text-center">
      <WifiOff size={32} strokeWidth={1.5} className="mx-auto text-suave" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">Sin conexión</h1>
      <p className="mx-auto mt-1 max-w-md text-sm text-suave">
        Los módulos ya visitados siguen disponibles. El chat y el análisis con IA requieren conexión.
      </p>
      <div className="mt-5">
        <BotonEnlace href="/dashboard" variante="secundario">
          Ir al Dashboard
        </BotonEnlace>
      </div>
    </div>
  );
}
