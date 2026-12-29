import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import type { EventoChat, Mensaje, PaginaEncontrada } from "@/lib/chat/tipos";
import { responderChat } from "@/lib/ia/chat";
import { trozos } from "@/lib/ia/chat-comun";

const pagina = (p: Partial<PaginaEncontrada> = {}): PaginaEncontrada => ({
  documentoId: "d1",
  tipo: "normativa",
  titulo: "Código del Trabajo",
  organismo: "BCN",
  identificador: "DFL 1",
  fecha: "2026-07-22",
  url: "https://www.bcn.cl/x",
  pagina: 45,
  texto: "El trabajador podrá recurrir al juzgado dentro del plazo de sesenta días hábiles.",
  ...p,
});

type Bloque = { texto: string; fuentes?: string[] } | { buscar: unknown };

/** Simula las respuestas sucesivas de la API en streaming y guarda los parámetros de cada llamada. */
function clienteFalso(turnos: { bloques: Bloque[]; stop?: string }[]) {
  const llamadas: { messages: unknown[]; tool_choice: unknown }[] = [];
  const stream = vi.fn((params: { messages: unknown[]; tool_choice: unknown }) => {
    const turno = turnos[Math.min(llamadas.length, turnos.length - 1)];
    llamadas.push({ messages: structuredClone(params.messages), tool_choice: params.tool_choice });
    const eventos = turno.bloques.flatMap((b) =>
      "texto" in b
        ? [
            { type: "content_block_start" },
            { type: "content_block_delta", delta: { type: "text_delta", text: b.texto } },
            ...(b.fuentes ?? []).map((source) => ({
              type: "content_block_delta",
              delta: { type: "citations_delta", citation: { type: "search_result_location", source, cited_text: "pasaje" } },
            })),
            { type: "content_block_stop" },
          ]
        : [{ type: "content_block_start" }, { type: "content_block_stop" }],
    );
    const content = turno.bloques.map((b, i) =>
      "texto" in b ? { type: "text", text: b.texto } : { type: "tool_use", id: `t${i}`, name: "buscar_documentos", input: b.buscar },
    );
    return {
      async *[Symbol.asyncIterator]() {
        yield* eventos;
      },
      finalMessage: async () => ({ stop_reason: turno.stop ?? "end_turn", content }),
    };
  });
  return { cliente: { beta: { messages: { stream } } } as unknown as Anthropic, llamadas };
}

const pregunta: Mensaje = { rol: "usuario", texto: "¿Plazo para demandar?", fecha: "2026-12-28" };

function correr(turnos: { bloques: Bloque[]; stop?: string }[], paginas: PaginaEncontrada[] = [pagina()], mensajes = [pregunta]) {
  const { cliente, llamadas } = clienteFalso(turnos);
  const eventos: EventoChat[] = [];
  const buscar = vi.fn(async () => paginas);
  return { llamadas, eventos, buscar, resultado: responderChat(mensajes, { cliente, model: "m", buscar, emitir: (e) => eventos.push(e) }) };
}

const BUSCA = { bloques: [{ texto: "Voy a buscar." }, { buscar: { consulta: "plazo despido", tipo: "normativa" } }], stop: "tool_use" };

describe("responderChat", () => {
  it("busca, responde y arma las referencias con los datos de la biblioteca", async () => {
    const t = correr([BUSCA, { bloques: [{ texto: "Son 60 días hábiles.", fuentes: ["lex:d1:45"] }, { texto: " Verifica." }] }]);
    const r = await t.resultado;
    expect(t.buscar).toHaveBeenCalledWith("plazo despido", "normativa");
    // El preámbulo anterior a la búsqueda no forma parte de la respuesta.
    expect(r.texto).toBe("Son 60 días hábiles.[[1:45]] Verifica.");
    expect(r.referencias).toEqual([
      {
        n: 1,
        documentoId: "d1",
        tipo: "normativa",
        titulo: "Código del Trabajo",
        organismo: "BCN",
        identificador: "DFL 1",
        fecha: "2026-07-22",
        url: "https://www.bcn.cl/x",
        citas: [{ pagina: 45, extracto: "pasaje" }],
      },
    ]);
    expect(t.eventos).toContainEqual({ t: "buscando", consulta: "plazo despido" });
  });

  it("agrupa por documento varias páginas y no repite marcas ni páginas", async () => {
    const paginas = [pagina(), pagina({ pagina: 46 }), pagina({ documentoId: "d2", tipo: "jurisprudencia", titulo: "Sentencia", pagina: 3 })];
    const t = correr(
      [BUSCA, { bloques: [{ texto: "A.", fuentes: ["lex:d2:3", "lex:d2:3"] }, { texto: "B.", fuentes: ["lex:d1:46", "lex:d1:45"] }, { texto: "C.", fuentes: ["lex:d1:45"] }] }],
      paginas,
    );
    const r = await t.resultado;
    expect(r.texto).toBe("A.[[1:3]]B.[[2:46]][[2:45]]C.[[2:45]]");
    expect(r.referencias.map((x) => [x.n, x.documentoId, x.citas.map((c) => c.pagina)])).toEqual([
      [1, "d2", [3]],
      [2, "d1", [46, 45]],
    ]);
  });

  it("ignora una cita a una página que no se le entregó", async () => {
    const r = await correr([BUSCA, { bloques: [{ texto: "Dato.", fuentes: ["lex:otro:9"] }] }]).resultado;
    expect(r).toEqual({ texto: "Dato.", referencias: [] });
  });

  it("sin resultados lo informa al modelo", async () => {
    const t = correr([BUSCA, { bloques: [{ texto: "No hay respaldo." }] }], []);
    expect((await t.resultado).referencias).toEqual([]);
    expect(JSON.stringify(t.llamadas[1].messages)).toContain("Sin resultados en la biblioteca");
  });

  it("parámetros inválidos vuelven como error sin buscar", async () => {
    const t = correr([{ bloques: [{ buscar: { consulta: 5 } }], stop: "tool_use" }, { bloques: [{ texto: "Ok." }] }]);
    await t.resultado;
    expect(t.buscar).not.toHaveBeenCalled();
    expect(JSON.stringify(t.llamadas[1].messages)).toContain('"is_error":true');
  });

  it("tras cuatro rondas de búsqueda obliga a responder", async () => {
    const t = correr([BUSCA, BUSCA, BUSCA, BUSCA, { bloques: [{ texto: "Fin." }] }]);
    await t.resultado;
    expect(t.llamadas.map((l) => (l.tool_choice as { type: string }).type)).toEqual(["auto", "auto", "auto", "auto", "none"]);
  });

  it("envía el contexto sin marcas y empezando por una pregunta", async () => {
    const previos: Mensaje[] = Array.from({ length: 30 }, (_, i) => ({
      rol: i % 2 ? "asistente" : "usuario",
      texto: `m${i}${i % 2 ? "[[1:45]]" : ""}`,
      fecha: "",
    }));
    const t = correr([{ bloques: [{ texto: "Ok." }] }], [], [...previos, pregunta]);
    await t.resultado;
    const enviados = t.llamadas[0].messages as { role: string; content: string }[];
    expect(enviados).toHaveLength(21);
    expect(enviados[0]).toEqual({ role: "user", content: "m10" });
    expect(JSON.stringify(enviados)).not.toContain("[[");
  });

  it("un rechazo o una respuesta vacía son errores; una respuesta cortada lo avisa", async () => {
    await expect(correr([{ bloques: [{ texto: "x" }], stop: "refusal" }]).resultado).rejects.toMatchObject({ name: "ErrorRechazo" });
    await expect(correr([{ bloques: [] }]).resultado).rejects.toThrow("vacía");
    expect((await correr([{ bloques: [{ texto: "Parte" }], stop: "max_tokens" }]).resultado).texto).toContain("truncada");
  });
});

describe("trozos", () => {
  it("corta en frases sin perder texto ni pasar el máximo", () => {
    const texto = "Primera frase. Segunda frase; tercera parte: final.";
    const t = trozos(texto, 20);
    expect(t.every((x) => x.length <= 20)).toBe(true);
    expect(t.join(" ")).toBe(texto);
    expect(trozos("a".repeat(45), 20).join("")).toBe("a".repeat(45));
    expect(trozos("  \n ")).toEqual([]);
  });
});
