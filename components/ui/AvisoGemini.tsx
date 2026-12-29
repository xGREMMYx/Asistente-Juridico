import { Aviso } from "@/components/ui/Aviso";

/** Se muestra con IA_PROVEEDOR=gemini: el nivel gratuito no sirve para datos de clientes. */
export function AvisoGemini({ className }: { className?: string }) {
  return <Aviso className={className}>Versión de prueba: usa solo casos inventados. Google puede usar y revisar lo que escribas.</Aviso>;
}
