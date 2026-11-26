import { Aviso } from "@/components/ui/Aviso";

/** Aviso del original sobre el almacenamiento local. */
export function AvisoDatos() {
  return (
    <Aviso className="mb-4">
      Los datos se guardan solo en este navegador (localStorage). No ingreses información confidencial o de causas reales.
    </Aviso>
  );
}
