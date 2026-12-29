import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { nombreArchivo } from "@/lib/documentos/biblioteca";
import { esFuenteOficial, limpiarTexto, type EntradaCatalogo } from "@/lib/documentos/catalogo";
import { supabaseFalso } from "@/lib/test/supabase-falso";
import { guardarDocumento, leerCatalogo, leerDocumento } from "./cargar";

const LARGO = "El plazo para demandar por despido injustificado es de sesenta dias habiles.";

/** PDF mínimo con una línea de texto por página. */
function pdf(paginas: string[]): Buffer {
  const objetos = [
    "<</Type/Catalog/Pages 2 0 R>>",
    `<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}]>>`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    ...paginas.flatMap((t, i) => {
      const flujo = t ? `BT /F1 10 Tf 20 700 Td (${t}) Tj ET` : "";
      return [
        `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`,
        `<</Length ${flujo.length}>>stream\n${flujo}\nendstream`,
      ];
    }),
  ];
  let s = "%PDF-1.4\n";
  const posiciones = objetos.map((o, i) => {
    const p = s.length;
    s += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return p;
  });
  const xref = s.length;
  s += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  return Buffer.from(`${s}trailer<</Size ${objetos.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`, "latin1");
}

const entrada = (c: Partial<EntradaCatalogo> = {}): EntradaCatalogo => ({
  archivo: "ley.pdf",
  tipo: "normativa",
  titulo: "Código del Trabajo",
  organismo: "Biblioteca del Congreso Nacional",
  identificador: "DFL 1",
  fecha: "2026-01-01",
  url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
  ...c,
});

let carpeta: string;
beforeAll(async () => {
  carpeta = await mkdtemp(path.join(tmpdir(), "lex-docs-"));
  await Promise.all([
    writeFile(path.join(carpeta, "ley.pdf"), pdf([LARGO, `Articulo 168. ${LARGO}`])),
    writeFile(path.join(carpeta, "nueva.pdf"), pdf([`Version nueva. ${LARGO}`])),
    writeFile(path.join(carpeta, "escaneado.pdf"), pdf(["", ""])),
    writeFile(path.join(carpeta, "falso.pdf"), "hola"),
  ]);
});
afterAll(() => rm(carpeta, { recursive: true, force: true }));

function conStorage() {
  const db = supabaseFalso();
  const archivos = new Set<string>();
  const from = () => ({
    upload: vi.fn(async (r: string) => (archivos.add(r), { error: null })),
    remove: vi.fn(async (rs: string[]) => (rs.forEach((r) => archivos.delete(r)), { error: null })),
  });
  return { ...db, archivos, cliente: Object.assign(db.cliente, { storage: { from } }) as unknown as SupabaseClient };
}

describe("catálogo", () => {
  it("solo acepta sitios oficiales por https", () => {
    for (const u of ["https://www.bcn.cl/leychile/x", "https://juris.pjud.cl/busqueda", "https://dt.gob.cl/a"]) expect(esFuenteOficial(u), u).toBe(true);
    for (const u of ["http://www.bcn.cl/x", "https://bcn.cl.malo.com/", "https://falsobcn.cl/", "https://bcn.cl@malo.com/", "javascript:alert(1)", ""])
      expect(esFuenteOficial(u), u).toBe(false);
  });

  it("informa todos los errores de documentos.json con el nombre del archivo", async () => {
    await writeFile(path.join(carpeta, "documentos.json"), JSON.stringify([entrada(), entrada({ archivo: "b.pdf", url: "https://blog.com", fecha: "2026-13-01" })]));
    const e = await leerCatalogo(carpeta).then(() => "", (x: Error) => x.message);
    expect(e).toMatch(/b\.pdf: fecha/);
    expect(e).toMatch(/b\.pdf: url .*fuente oficial/);
    expect(e).not.toContain("ley.pdf");
  });

  it("limpia el texto extraído y arma nombres de archivo seguros", () => {
    expect(limpiarTexto("indem-\nnización\u0000  por")).toBe("indemnización por");
    expect(nombreArchivo("Pérez / Soto: «Rol 1-2024»", "2024-05-01")).toBe("Perez-Soto-Rol-1-2024-2024-05-01.pdf");
  });
});

describe("carga de documentos", () => {
  it("extrae el texto por página", async () => {
    const d = await leerDocumento(carpeta, entrada());
    expect(d.paginas).toEqual([LARGO, `Articulo 168. ${LARGO}`]);
    expect(d.contenido.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("rechaza escaneados y archivos que no son PDF", async () => {
    await expect(leerDocumento(carpeta, entrada({ archivo: "escaneado.pdf" }))).rejects.toThrow("escaneado");
    await expect(leerDocumento(carpeta, entrada({ archivo: "falso.pdf" }))).rejects.toThrow("no es un PDF");
  });

  it("guarda una vez, y una versión nueva retira la anterior", async () => {
    const db = conStorage();
    const vieja = await leerDocumento(carpeta, entrada());
    expect(await guardarDocumento(db.cliente, vieja)).toBe("cargado");
    expect(await guardarDocumento(db.cliente, { ...vieja, entrada: entrada({ titulo: "Corregido" }) })).toBe("actualizado");
    expect(db.tablas("documentos")).toHaveLength(1);
    expect(db.tablas("documentos")[0]).toMatchObject({ titulo: "Corregido", vigente: true, paginas: 2 });
    expect(db.tablas("documento_paginas").map((p) => p.pagina)).toEqual([1, 2]);

    await guardarDocumento(db.cliente, await leerDocumento(carpeta, entrada({ archivo: "nueva.pdf", fecha: "2026-06-01" })));
    expect(db.tablas("documentos").map((d) => [d.fecha, d.vigente])).toEqual([
      ["2026-01-01", false],
      ["2026-06-01", true],
    ]);
  });

  it("si falla a medias, deshace la ficha y el PDF", async () => {
    const db = conStorage();
    const original = db.cliente.from.bind(db.cliente);
    vi.spyOn(db.cliente, "from").mockImplementation(((t: string) =>
      t === "documento_paginas" ? { insert: async () => ({ error: { message: "sin espacio" } }) } : original(t)) as never);
    await expect(guardarDocumento(db.cliente, await leerDocumento(carpeta, entrada()))).rejects.toThrow("sin espacio");
    expect(db.tablas("documentos")).toHaveLength(0);
    expect(db.archivos.size).toBe(0);
  });
});
