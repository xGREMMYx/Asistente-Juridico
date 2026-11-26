import type { Materia } from "@/lib/types";
import { PAUTAS } from "@/lib/data/pautas";
import { ARTICULOS, type Articulo } from "@/lib/data/articulos";
import { RUTA_ALIMENTOS } from "@/lib/data/alimentos";

export interface InformeLocal {
  materia: Materia;
  accion: string;
  pasos: string[];
  documentos: string[];
  prueba: string[];
  rutaAlimentos: typeof RUTA_ALIMENTOS | null;
  articulos: Articulo[];
  fuentes: string[];
  preguntas: string[];
}

export const PREGUNTAS_PENDIENTES = [
  "¿Qué fechas son relevantes?",
  "¿Existen actuaciones previas?",
  "¿Qué documentos se tienen?",
  "¿Hay plazos próximos a vencer?",
  "¿Cuál es el objetivo concreto del cliente?",
];

export function esCasoAlimentos(materia: Materia, hechos: string): boolean {
  return materia === "Familia" && /aliment|manutenci|pensi[oó]n/i.test(hechos);
}

export function analizarLocal(materia: Materia, hechos: string): InformeLocal {
  const p = PAUTAS[materia];
  return {
    materia,
    accion: p.accion,
    pasos: p.pasos,
    documentos: p.documentos,
    prueba: p.prueba,
    rutaAlimentos: esCasoAlimentos(materia, hechos) ? RUTA_ALIMENTOS : null,
    articulos: ARTICULOS[materia],
    fuentes: p.fuentes,
    preguntas: PREGUNTAS_PENDIENTES,
  };
}

export function informeLocalATexto(i: InformeLocal): string {
  const lista = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");
  const numerada = (xs: string[]) => xs.map((x, n) => `${n + 1}. ${x}`).join("\n");
  const partes = [
    `INFORME PRELIMINAR · ${i.materia}`,
    `Posible ruta jurídica\n${i.accion}`,
    `Pasos orientativos\n${numerada(i.pasos)}`,
    `Documentos a revisar\n${lista(i.documentos)}`,
    `Ideas de medios de prueba\n${lista(i.prueba)}`,
  ];
  if (i.rutaAlimentos) {
    partes.push(
      `${i.rutaAlimentos.titulo}\n${numerada(i.rutaAlimentos.pasos)}`,
      `Prueba sugerida y hecho a acreditar\n${i.rutaAlimentos.prueba
        .map((p) => `- ${p.hecho}: ${p.medios}`)
        .join("\n")}\n${i.rutaAlimentos.aviso}`,
    );
  }
  partes.push(
    `Artículos legales para revisar\n${i.articulos
      .map((a) => `- ${a.cita}: ${a.descripcion}\n  ${a.url}`)
      .join("\n")}`,
    `Otras normas para consultar\n${lista(i.fuentes)}`,
    `Preguntas pendientes\n${lista(i.preguntas)}`,
  );
  return partes.join("\n\n");
}
