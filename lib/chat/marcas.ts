import type { Referencia } from "@/lib/chat/tipos";

/** Marca de cita dentro del texto de una respuesta: [[n:página]]. La agrega el servidor, no el modelo. */
export const marca = (n: number, pagina: number) => `[[${n}:${pagina}]]`;

const MARCA = /\[\[(\d+):(\d+)\]\]/g;

export const quitarMarcas = (texto: string) => texto.replace(MARCA, "");

export type Fragmento = { tipo: "texto"; texto: string } | { tipo: "cita"; n: number; pagina: number };

/** Separa el texto y las citas para mostrarlas como enlaces. */
export function fragmentos(texto: string): Fragmento[] {
  const salida: Fragmento[] = [];
  let desde = 0;
  for (const m of texto.matchAll(MARCA)) {
    if (m.index > desde) salida.push({ tipo: "texto", texto: texto.slice(desde, m.index) });
    salida.push({ tipo: "cita", n: Number(m[1]), pagina: Number(m[2]) });
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) salida.push({ tipo: "texto", texto: texto.slice(desde) });
  return salida;
}

/** Texto para pegar en un escrito, con la lista de fuentes al final. */
export function textoParaCopiar(texto: string, referencias: Referencia[] = []): string {
  const cuerpo = texto.replace(MARCA, (_m, n, p) => ` [${n}, p. ${p}]`);
  if (!referencias.length) return cuerpo;
  const fuentes = referencias.map(
    (r) => `[${r.n}] ${r.titulo}, ${r.identificador}, ${r.organismo}, ${r.fecha}, p. ${r.citas.map((c) => c.pagina).join(", ")}. ${r.url}`,
  );
  return `${cuerpo}\n\nReferencias\n${fuentes.join("\n")}`;
}
