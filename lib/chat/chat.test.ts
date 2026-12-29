import { describe, expect, it, vi } from "vitest";
import { ErrorChat, preguntar } from "@/lib/chat/cliente";
import { tituloDesde } from "@/lib/chat/esquema";
import { fragmentos, quitarMarcas, textoParaCopiar } from "@/lib/chat/marcas";
import { ordenarReferencias } from "@/lib/chat/referencias";
import type { EventoChat, Referencia } from "@/lib/chat/tipos";

const ref = (n: number, tipo: Referencia["tipo"], titulo: string, fecha: string): Referencia => ({
  n,
  documentoId: `d${n}`,
  tipo,
  titulo,
  organismo: "BCN",
  identificador: `Id ${n}`,
  fecha,
  url: "https://www.bcn.cl/x",
  citas: [{ pagina: n * 10, extracto: "" }],
});
const REFS = [
  ref(1, "normativa", "Ley 100", "2026-01-01"),
  ref(2, "jurisprudencia", "Ábaco con Soto", "2024-05-01"),
  ref(3, "normativa", "Ley 20", "2025-03-01"),
];
const ns = (...a: [Parameters<typeof ordenarReferencias>[1], Parameters<typeof ordenarReferencias>[2], Parameters<typeof ordenarReferencias>[3]]) =>
  ordenarReferencias(REFS, ...a).map((r) => r.n);

describe("ordenarReferencias", () => {
  it("filtra por tipo", () => {
    expect(ns("todos", "relevancia", "desc")).toEqual([1, 2, 3]);
    expect(ns("jurisprudencia", "relevancia", "desc")).toEqual([2]);
    expect(ns("normativa", "relevancia", "asc")).toEqual([3, 1]);
  });
  it("ordena por fecha y título en ambos sentidos", () => {
    expect(ns("todos", "fecha", "asc")).toEqual([2, 3, 1]);
    expect(ns("todos", "fecha", "desc")).toEqual([1, 3, 2]);
    // Tildes y números se comparan como los lee una persona.
    expect(ns("todos", "titulo", "asc")).toEqual([2, 3, 1]);
    expect(REFS.map((r) => r.n)).toEqual([1, 2, 3]);
  });
});

describe("marcas de cita", () => {
  it("separa texto y citas", () => {
    expect(fragmentos("A[[1:45]][[2:3]] fin")).toEqual([
      { tipo: "texto", texto: "A" },
      { tipo: "cita", n: 1, pagina: 45 },
      { tipo: "cita", n: 2, pagina: 3 },
      { tipo: "texto", texto: " fin" },
    ]);
    expect(quitarMarcas("A[[1:45]].")).toBe("A.");
  });
  it("al copiar incluye las fuentes", () => {
    const t = textoParaCopiar("A[[1:10]]", [REFS[0]]);
    expect(t).toContain("A [1, p. 10]");
    expect(t).toContain("[1] Ley 100, Id 1, BCN, 2026-01-01, p. 10. https://www.bcn.cl/x");
  });
});

it("tituloDesde resume preguntas largas", () => {
  expect(tituloDesde("  Hola\n mundo ")).toBe("Hola mundo");
  expect(tituloDesde("a".repeat(200))).toHaveLength(80);
});

describe("preguntar", () => {
  const fin: EventoChat = {
    t: "fin",
    conversacion: { id: "c", titulo: "t", fecha: "f" },
    mensaje: { rol: "asistente", texto: "ñandú", fecha: "f" },
    guardada: true,
  };
  /** Entrega los bytes en pedazos de 3 para partir líneas y caracteres de varios bytes. */
  const respuesta = (texto: string) => {
    const bytes = new TextEncoder().encode(texto);
    return new Response(
      new ReadableStream({
        start(c) {
          for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3));
          c.close();
        },
      }),
    );
  };
  const reunir = async (r: () => Promise<Response>) => {
    const salida = [];
    const pedir = vi.fn(r) as unknown as typeof fetch;
    for await (const e of preguntar({ pregunta: "hola" }, new AbortController().signal, { pedir, obtenerToken: async () => "tk" })) salida.push(e);
    return { salida, pedir };
  };

  it("reconstruye los eventos aunque lleguen partidos y envía el token", async () => {
    const { salida, pedir } = await reunir(async () => respuesta(`${JSON.stringify({ t: "texto", v: "é" })}\n${JSON.stringify(fin)}\n`));
    expect(salida).toEqual([{ t: "texto", v: "é" }, fin]);
    expect(pedir).toHaveBeenCalledWith("/api/chat", expect.objectContaining({ headers: expect.objectContaining({ authorization: "Bearer tk" }) }));
  });
  it("traduce los errores", async () => {
    const motivo = (r: () => Promise<Response>) => reunir(r).then(() => null, (e: ErrorChat) => e.motivo);
    expect(await motivo(async () => Response.json({ motivo: "cuota_usuario" }, { status: 429 }))).toBe("cuota_usuario");
    expect(await motivo(async () => respuesta('{"t":"error","motivo":"cuota"}\n'))).toBe("cuota");
    expect(await motivo(async () => respuesta('{"t":"texto","v":"a"}\n'))).toBe("proveedor");
    expect(await motivo(async () => Promise.reject(new TypeError("red")))).toBe("red");
  });
});
