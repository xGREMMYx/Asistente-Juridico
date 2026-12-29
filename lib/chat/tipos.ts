export type TipoDocumento = "jurisprudencia" | "normativa";

export const ETIQUETA_TIPO: Record<TipoDocumento, string> = { jurisprudencia: "Jurisprudencia", normativa: "Normativa" };

/** Datos de un documento de la biblioteca. Siempre vienen de la base de datos, nunca del modelo. */
export interface FichaDocumento {
  documentoId: string;
  tipo: TipoDocumento;
  titulo: string;
  organismo: string;
  /** Rol de la causa o número de la norma. */
  identificador: string;
  /** YYYY-MM-DD: fecha de la sentencia o de la versión de la norma. */
  fecha: string;
  url: string;
}

export interface PaginaEncontrada extends FichaDocumento {
  pagina: number;
  texto: string;
}

export interface Referencia extends FichaDocumento {
  /** Número con que se cita en la respuesta; sigue el orden en que la IA usó los documentos. */
  n: number;
  citas: { pagina: number; extracto: string }[];
}

export interface Mensaje {
  rol: "usuario" | "asistente";
  /** En las respuestas, las citas van como marcas [[n:página]] (ver lib/chat/marcas.ts). */
  texto: string;
  fecha: string;
  referencias?: Referencia[];
}

export interface ResumenConversacion {
  id: string;
  titulo: string;
  fecha: string;
}

export interface Conversacion extends ResumenConversacion {
  mensajes: Mensaje[];
}

export type MotivoChat =
  | "sin_clave"
  | "cuota"
  | "limite"
  | "proveedor"
  | "red"
  | "invalido"
  | "sin_sesion"
  | "cuota_usuario"
  | "no_encontrada"
  | "larga";

/** Eventos de /api/chat, uno por línea (NDJSON). */
export type EventoChat =
  | { t: "buscando"; consulta: string }
  | { t: "texto"; v: string }
  | { t: "fin"; conversacion: ResumenConversacion; mensaje: Mensaje; guardada: boolean }
  | { t: "error"; motivo: MotivoChat };
