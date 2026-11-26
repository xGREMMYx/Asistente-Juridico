import type { Materia } from "@/lib/types";

export interface Pauta {
  accion: string;
  pasos: string[];
  documentos: string[];
  prueba: string[];
  fuentes: string[];
}

export const PAUTAS: Record<Materia, Pauta> = {
  Familia: {
    accion:
      "Evaluar acción ante Juzgado de Familia, determinando si se trata de fijación, modificación o cumplimiento.",
    pasos: [
      "Verificar filiación, edad y antecedentes del grupo familiar.",
      "Determinar competencia y mediación previa cuando corresponda.",
      "Reunir documentos de gastos, ingresos y antecedentes pertinentes.",
      "Preparar solicitud o demanda y evaluar medidas provisorias.",
      "Preparar prueba y actuaciones para las audiencias.",
    ],
    documentos: [
      "Certificados de nacimiento o matrimonio pertinentes",
      "Resoluciones o acuerdos anteriores, si existen",
      "Comprobantes de gastos y necesidades",
      "Antecedentes económicos disponibles",
      "Certificado de mediación cuando sea exigible",
    ],
    prueba: [
      "Documental sobre filiación y gastos",
      "Antecedentes de ingresos y patrimonio obtenidos legalmente",
      "Testigos con conocimiento directo",
      "Oficios o exhibición de documentos, si proceden",
    ],
    fuentes: ["Ley 19.968", "Ley 14.908", "Código Civil", "Ley 21.430"],
  },
  Laboral: {
    accion: "Determinar naturaleza del vínculo, acción laboral y procedimiento aplicable.",
    pasos: [
      "Identificar relación laboral, fechas y hechos.",
      "Verificar caducidad, prescripción y eventuales gestiones administrativas.",
      "Reunir contrato, liquidaciones y comunicaciones.",
      "Definir prestaciones y peticiones.",
      "Preparar audiencia y ofrecimiento de prueba.",
    ],
    documentos: [
      "Contrato y anexos",
      "Liquidaciones y comprobantes de pago",
      "Carta de despido o comunicaciones",
      "Cotizaciones previsionales",
      "Reclamos administrativos, si existen",
    ],
    prueba: [
      "Documentos laborales y registros de asistencia",
      "Comunicaciones relevantes",
      "Testigos con conocimiento directo",
      "Oficios y exhibición pertinentes",
    ],
    fuentes: ["Código del Trabajo"],
  },
  Civil: {
    accion: "Identificar acción civil, título disponible y procedimiento declarativo o ejecutivo.",
    pasos: [
      "Precisar obligación, fechas y partes.",
      "Examinar documentos y exigibilidad.",
      "Evaluar prescripción, competencia y cuantía.",
      "Determinar procedimiento y redactar peticiones.",
      "Planificar notificación y medios de prueba.",
    ],
    documentos: [
      "Contratos y anexos",
      "Comprobantes de pago o transferencias",
      "Mensajes y requerimientos",
      "Documentos que acrediten la obligación",
    ],
    prueba: [
      "Instrumentos públicos o privados pertinentes",
      "Comprobantes y comunicaciones",
      "Testigos cuando proceda",
      "Peritajes si son necesarios",
    ],
    fuentes: ["Código Civil", "Código de Procedimiento Civil"],
  },
  Penal: {
    accion: "Evaluar calificación preliminar, denuncia o querella y medidas de protección pertinentes.",
    pasos: [
      "Precisar hechos, fechas, lugar y personas involucradas.",
      "Preservar evidencia de forma lícita.",
      "Identificar autoridades competentes y vías de denuncia.",
      "Evaluar querella y diligencias según legitimación.",
      "Dar seguimiento a la investigación y decisiones procesales.",
    ],
    documentos: [
      "Relato cronológico",
      "Comprobantes y comunicaciones",
      "Identificación de testigos",
      "Antecedentes médicos o técnicos, si existen",
    ],
    prueba: [
      "Evidencia documental o digital preservada",
      "Declaraciones de testigos",
      "Pericias y registros obtenidos legalmente",
      "Otros antecedentes útiles para la investigación",
    ],
    fuentes: ["Código Penal", "Código Procesal Penal"],
  },
};
