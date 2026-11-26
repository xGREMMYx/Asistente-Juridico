/** Ruta específica orientativa para primera fijación de alimentos (texto del original). */
export const RUTA_ALIMENTOS = {
  titulo: "Ruta específica orientativa: primera fijación de alimentos",
  pasos: [
    "Comprobar filiación mediante certificado de nacimiento y verificar si existe regulación previa.",
    "Determinar si corresponde mediación previa o concurre una excepción (Ley 19.968, art. 106).",
    "Si corresponde y se frustra, conservar el certificado para preparar la demanda.",
    "Elaborar presupuesto de necesidades del hijo y reunir antecedentes económicos del padre.",
    "Preparar demanda y evaluar alimentos provisorios (Ley 14.908, art. 4).",
    "Preparar ofrecimiento de prueba y solicitudes de diligencias para audiencia preparatoria.",
  ],
  prueba: [
    { hecho: "Filiación", medios: "certificado de nacimiento." },
    {
      hecho: "Necesidades",
      medios: "boletas, arriendo, servicios, educación, transporte, salud y presupuestos.",
    },
    {
      hecho: "Capacidad económica",
      medios: "liquidaciones, cotizaciones, información tributaria o solicitudes de oficios según proceda.",
    },
    {
      hecho: "Aportes",
      medios: "comprobantes de transferencias, mensajes lícitamente obtenidos y testigos con conocimiento directo.",
    },
  ],
  aviso:
    "Distinguir requisitos de admisibilidad de documentos útiles como prueba. La pertinencia y admisibilidad la determina el tribunal.",
};
