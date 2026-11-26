export type Materia = "Familia" | "Laboral" | "Civil" | "Penal";
export type EstadoCausa = "activa" | "en_espera" | "terminada";

export const MATERIAS: readonly Materia[] = ["Familia", "Laboral", "Civil", "Penal"];
export const ESTADOS: readonly EstadoCausa[] = ["activa", "en_espera", "terminada"];
export const ETIQUETA_ESTADO: Record<EstadoCausa, string> = {
  activa: "Activa",
  en_espera: "En espera",
  terminada: "Terminada",
};

export interface Plazo {
  id: string;
  descripcion: string;
  /** Fecha ISO YYYY-MM-DD */
  vence: string;
  cumplido: boolean;
}

export interface Audiencia {
  id: string;
  tipo: string;
  /** Fecha-hora ISO local YYYY-MM-DDTHH:mm */
  fecha: string;
  tribunal?: string;
}

export interface Causa {
  id: string;
  caratula: string;
  rol?: string;
  materia: Materia;
  tribunal: string;
  estado: EstadoCausa;
  cliente: string;
  fechaIngreso: string;
  notas?: string;
  plazos: Plazo[];
  audiencias: Audiencia[];
}

export interface Actividad {
  id: string;
  tipo: "analisis" | "escrito";
  materia: Materia;
  titulo: string;
  fecha: string;
  causaId?: string;
  modo?: "ia" | "local";
  /** Texto del informe o borrador */
  contenido: string;
}

export type NuevaCausa = Omit<Causa, "id" | "plazos" | "audiencias">;
