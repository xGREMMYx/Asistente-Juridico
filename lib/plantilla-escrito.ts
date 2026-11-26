export type TipoEscrito = "Demanda" | "Contestación" | "Solicitud" | "Recurso" | "Escrito de mero trámite";

export const TIPOS_ESCRITO: readonly TipoEscrito[] = [
  "Demanda",
  "Contestación",
  "Solicitud",
  "Recurso",
  "Escrito de mero trámite",
];

/** Plantilla literal del original (función draft()). */
export function generarPlantilla(o: { tipo: TipoEscrito; tribunal: string; peticion: string }): string {
  const tribunal = o.tribunal.trim() || "[TRIBUNAL COMPETENTE]";
  const peticion = o.peticion.trim() || "[Indicar peticiones concretas]";
  return `EN LO PRINCIPAL: ${o.tipo.toUpperCase()}

S.J.L. ${tribunal}

[INDIVIDUALIZACIÓN DE LAS PARTES Y REPRESENTACIÓN]

I. HECHOS
[Exponer cronológicamente hechos verificables]

II. FUNDAMENTOS DE DERECHO
[Incorporar artículos y normas previamente verificados]

III. PETICIONES
${peticion}

OTROSÍ: [Documentos, prueba y solicitudes pertinentes]

[FIRMA Y PATROCINIO SEGÚN CORRESPONDA]`;
}
