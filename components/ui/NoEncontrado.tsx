import { SearchX } from "lucide-react";
import { BotonEnlace } from "@/components/ui/Boton";

export function NoEncontrado({ titulo, texto, href, enlace }: { titulo: string; texto: string; href: string; enlace: string }) {
  return (
    <div className="rounded-xl border border-borde bg-white px-6 py-12 text-center">
      <SearchX size={32} strokeWidth={1.5} className="mx-auto text-suave" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">{titulo}</h1>
      <p className="mx-auto mt-1 max-w-md text-sm text-suave">{texto}</p>
      <div className="mt-5">
        <BotonEnlace href={href} variante="secundario">
          {enlace}
        </BotonEnlace>
      </div>
    </div>
  );
}
