/**
 * Carga documentos oficiales en la biblioteca del chat.
 * Uso: npm run documentos:cargar -- <carpeta> [--simular]
 * La carpeta contiene los PDF y un documentos.json (ver docs/biblioteca.md).
 * Se puede repetir: un PDF ya cargado solo actualiza sus datos.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { BUCKET } from "@/lib/documentos/biblioteca";
import { EntradaCatalogo, limpiarTexto, pareceEscaneado } from "@/lib/documentos/catalogo";
import { clienteAdmin } from "../cifrado/comun";

const PAGINAS_POR_TANDA = 100;

export interface DocumentoLeido {
  entrada: EntradaCatalogo;
  contenido: Buffer;
  huella: string;
  paginas: string[];
}

export async function leerCatalogo(carpeta: string): Promise<EntradaCatalogo[]> {
  const ruta = path.join(carpeta, "documentos.json");
  let crudo: unknown;
  try {
    crudo = JSON.parse(await readFile(ruta, "utf8"));
  } catch (e) {
    throw new Error(`No se pudo leer ${ruta}: ${e instanceof Error ? e.message : e}`);
  }
  const r = z.array(EntradaCatalogo).min(1).safeParse(crudo);
  if (r.success) return r.data;
  const nombre = (i: PropertyKey | undefined) =>
    (typeof i === "number" && Array.isArray(crudo) && (crudo[i] as { archivo?: string } | null)?.archivo) || `entrada ${String(i ?? "")}`;
  const detalle = r.error.issues.map((i) => `  - ${nombre(i.path[0])}: ${i.path.slice(1).join(".")} ${i.message}`);
  throw new Error(`documentos.json tiene errores; no se cargó nada:\n${detalle.join("\n")}`);
}

export async function leerDocumento(carpeta: string, entrada: EntradaCatalogo): Promise<DocumentoLeido> {
  const contenido = await readFile(path.join(carpeta, entrada.archivo));
  if (contenido.subarray(0, 5).toString("latin1") !== "%PDF-") throw new Error("no es un PDF válido");
  // Copia: pdf.js se queda con el búfer que recibe.
  const pdf = await getDocumentProxy(new Uint8Array(contenido));
  const paginas = (await extractText(pdf, { mergePages: false })).text.map(limpiarTexto);
  if (pareceEscaneado(paginas)) throw new Error("parece escaneado (sin texto). Conviértelo con OCR o descarga la versión con texto");
  return { entrada, contenido, huella: createHash("sha256").update(contenido).digest("hex"), paginas };
}

export type ResultadoCarga = "cargado" | "actualizado";

function exigir(error: { message: string } | null, accion: string) {
  if (error) throw new Error(`${accion}: ${error.message}`);
}

export async function guardarDocumento(supabase: SupabaseClient, d: DocumentoLeido): Promise<ResultadoCarga> {
  const { tipo, titulo, organismo, identificador, fecha, url } = d.entrada;
  const ficha = { tipo, titulo, organismo, identificador, fecha, url_oficial: url };

  const previo = await supabase.from("documentos").select("id").eq("huella", d.huella).maybeSingle();
  exigir(previo.error, "consultar");
  if (previo.data) {
    const { error } = await supabase.from("documentos").update(ficha).eq("id", previo.data.id);
    exigir(error, "actualizar datos");
    await marcarVigente(supabase, d.entrada);
    return "actualizado";
  }

  const id = crypto.randomUUID();
  const archivo = `${id}.pdf`;
  const subida = await supabase.storage.from(BUCKET).upload(archivo, d.contenido, { contentType: "application/pdf" });
  exigir(subida.error, "subir el PDF");
  try {
    // No vigente hasta tener todas sus páginas: una carga a medias no debe aparecer en el chat.
    const alta = await supabase.from("documentos").insert({ id, ...ficha, archivo, huella: d.huella, paginas: d.paginas.length, vigente: false });
    exigir(alta.error, "guardar la ficha");
    const filas = d.paginas.map((texto, i) => ({ documento_id: id, pagina: i + 1, texto })).filter((f) => f.texto);
    for (let i = 0; i < filas.length; i += PAGINAS_POR_TANDA) {
      const { error } = await supabase.from("documento_paginas").insert(filas.slice(i, i + PAGINAS_POR_TANDA));
      exigir(error, "guardar las páginas");
    }
    await marcarVigente(supabase, d.entrada, id);
  } catch (e) {
    // Solo se deshace lo que creó esta misma carga; las páginas se borran en cascada.
    await supabase.from("documentos").delete().eq("id", id);
    await supabase.storage.from(BUCKET).remove([archivo]);
    throw e;
  }
  return "cargado";
}

/** Una sentencia queda siempre vigente; de una norma, solo su versión más reciente. */
async function marcarVigente(supabase: SupabaseClient, e: EntradaCatalogo, idNuevo?: string) {
  if (e.tipo === "jurisprudencia") {
    if (idNuevo) exigir((await supabase.from("documentos").update({ vigente: true }).eq("id", idNuevo)).error, "activar");
    return;
  }
  const { data, error } = await supabase
    .from("documentos")
    .select("id, fecha")
    .eq("tipo", "normativa")
    .eq("identificador", e.identificador)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false });
  exigir(error, "consultar versiones");
  const [ultima, ...anteriores] = (data ?? []) as { id: string }[];
  if (!ultima) return;
  // Primero se activa la nueva, para que la norma nunca quede sin versión vigente.
  exigir((await supabase.from("documentos").update({ vigente: true }).eq("id", ultima.id)).error, "activar");
  if (anteriores.length) {
    const ids = anteriores.map((a) => a.id);
    exigir((await supabase.from("documentos").update({ vigente: false }).in("id", ids)).error, "retirar la versión anterior");
  }
}

export async function principal(args: string[]) {
  const simular = args.includes("--simular");
  const carpeta = args.find((a) => !a.startsWith("--"));
  if (!carpeta) throw new Error("Indica la carpeta: npm run documentos:cargar -- <carpeta> [--simular]");

  const catalogo = await leerCatalogo(carpeta);
  const supabase = simular ? null : clienteAdmin();
  if (simular) console.log("Modo simulación: no se escribe nada.\n");

  let fallidos = 0;
  for (const entrada of catalogo) {
    try {
      const d = await leerDocumento(carpeta, entrada);
      const vacias = d.paginas.flatMap((t, i) => (t ? [] : [i + 1]));
      const estado = supabase ? await guardarDocumento(supabase, d) : "correcto";
      console.log(`✓ ${entrada.archivo}: ${estado}, ${d.paginas.length} página(s)`);
      if (vacias.length) console.log(`  Aviso: páginas sin texto (no se podrán citar): ${vacias.join(", ")}`);
    } catch (e) {
      fallidos++;
      console.error(`✗ ${entrada.archivo}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`\n${catalogo.length - fallidos} de ${catalogo.length} documento(s) ${simular ? "listos para cargar" : "en la biblioteca"}.`);
  if (fallidos) throw new Error(`${fallidos} documento(s) con errores.`);
}
