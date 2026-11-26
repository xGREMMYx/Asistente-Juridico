export type MotivoFallback = "sin_clave" | "cuota" | "limite" | "proveedor" | "red" | "invalido";

export interface FuenteAnalisis {
  title: string;
  url: string;
}

export type RespuestaAnalisis =
  | { answer: string; sources: FuenteAnalisis[] }
  | { error: string; fallback: true; motivo: MotivoFallback };
