import type { GoogleGenAI, Part } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EventoChat, Mensaje, PaginaEncontrada } from "@/lib/chat/tipos";
import { filtroCitas, responderChatGemini } from "@/lib/ia/chat-gemini";
import { obtenerResponder } from "@/lib/ia/chat-proveedor";

const pagina = (p: Partial<PaginaEncontrada> = {}): PaginaEncontrada => ({
  documentoId: "d1",
  tipo: "normativa",
  titulo: "Código del Trabajo",
  organismo: "BCN",
  identificador: "DFL 1",
  fecha: "2026-07-22",
  url: "https://www.bcn.cl/x",
  pagina: 45,
  texto: "El plazo es de sesenta días hábiles.",
  ...p,
});
const pregunta: Mensaje = { rol: "usuario", texto: "¿Plazo?", fecha: "" };

type Turno = { partes: Part[]; fin?: string } | { status: number };
type Llamada = { contents: { role: string; parts: Part[] }[]; config: { tools?: unknown[] } };

function correr(turnos: Turno[], paginas = [pagina()], mensajes = [pregunta]) {
  const llamadas: Llamada[] = [];
  const generateContentStream = vi.fn(async (p: Llamada) => {
    const turno = turnos[Math.min(llamadas.length, turnos.length - 1)];
    llamadas.push(structuredClone({ contents: p.contents, config: { tools: p.config.tools } }));
    if ("status" in turno) throw Object.assign(new Error("api"), { status: turno.status });
    return (async function* () {
      for (const parte of turno.partes) yield { candidates: [{ content: { parts: [parte] } }] };
      yield { candidates: [{ finishReason: turno.fin ?? "STOP" }] };
    })();
  });
  const eventos: EventoChat[] = [];
  const buscar = vi.fn(async () => paginas);
  const cliente = { models: { generateContentStream } } as unknown as GoogleGenAI;
  return { llamadas, eventos, buscar, resultado: responderChatGemini(mensajes, { cliente, model: "m", buscar, emitir: (e) => eventos.push(e), esperaMs: 0 }) };
}

const BUSCA: Turno = { partes: [{ functionCall: { id: "a", name: "buscar_documentos", args: { consulta: "plazo despido" } }, thoughtSignature: "firma" }] };

describe("responderChatGemini", () => {
  it("convierte los identificadores en citas con el pasaje de la biblioteca", async () => {
    const t = correr([BUSCA, { partes: [{ text: "pensando", thought: true }, { text: "Son 60 días [F" }, { text: "1.1]. Verifica [F9.9]." }] }]);
    const r = await t.resultado;
    expect(r.texto).toBe("Son 60 días[[1:45]]. Verifica.");
    expect(r.referencias).toMatchObject([{ n: 1, documentoId: "d1", titulo: "Código del Trabajo", citas: [{ pagina: 45, extracto: pagina().texto }] }]);
    expect(t.buscar).toHaveBeenCalledWith("plazo despido", undefined);
    const transmitido = t.eventos.map((e) => (e.t === "texto" ? e.v : "")).join("");
    expect(transmitido).toBe(r.texto);
  });

  it("devuelve a Gemini la llamada con su firma y los pasajes rotulados", async () => {
    const t = correr([BUSCA, { partes: [{ text: "Ok." }] }]);
    await t.resultado;
    const [, modelo, respuesta] = t.llamadas[1].contents;
    expect(modelo.parts[0].thoughtSignature).toBe("firma");
    expect(respuesta.parts[0].functionResponse).toMatchObject({ id: "a", name: "buscar_documentos" });
    expect(JSON.stringify(respuesta)).toContain("[F1.1] El plazo es de sesenta");
  });

  it("la misma página conserva su identificador entre búsquedas", async () => {
    const t = correr([BUSCA, BUSCA, { partes: [{ text: "A [F1.1]. B [F2.1]." }] }], [pagina(), pagina({ documentoId: "d2", pagina: 3 })]);
    expect((await t.resultado).texto).toBe("A[[1:45]]. B[[2:3]].");
  });

  it("tras dos rondas pide la respuesta en limpio, con los pasajes como texto", async () => {
    const t = correr([BUSCA, BUSCA, { partes: [{ text: "Fin [F1.1]." }] }]);
    expect((await t.resultado).texto).toBe("Fin[[1:45]].");
    expect(t.llamadas.map((l) => Boolean(l.config.tools))).toEqual([true, true, false]);
    expect(t.llamadas[2].contents).toHaveLength(1);
    const final = JSON.stringify(t.llamadas[2].contents);
    expect(final).not.toMatch(/functionCall|functionResponse/);
    expect(final.match(/\[F1\.1\] El plazo/g)).toHaveLength(1);
  });

  it("si Gemini termina sin texto tras buscar, igual obtiene la respuesta", async () => {
    // Caso real: biblioteca vacía y STOP sin contenido.
    const t = correr([BUSCA, { partes: [] }, { partes: [{ text: "No hay documentos que lo respalden." }] }], []);
    expect((await t.resultado).texto).toBe("No hay documentos que lo respalden.");
    expect(t.llamadas[2].config.tools).toBeUndefined();
    expect(JSON.stringify(t.llamadas[2].contents)).toContain("Sin resultados en la biblioteca");
    // También si el modelo insiste en buscar cuando ya no puede, o la primera respuesta llega vacía.
    expect((await correr([BUSCA, BUSCA, BUSCA, { partes: [{ text: "Ok." }] }]).resultado).texto).toBe("Ok.");
    expect((await correr([{ partes: [{ text: "" }] }, { partes: [{ text: "Hola." }] }]).resultado).texto).toBe("Hola.");
  });

  it("no insiste sin límite si todo llega vacío", async () => {
    const t = correr([BUSCA, BUSCA, { partes: [] }]);
    await expect(t.resultado).rejects.toThrow("vacía");
    expect(t.llamadas).toHaveLength(4);
  });

  it("informa a Gemini si no hay resultados o los parámetros son inválidos", async () => {
    const vacio = correr([BUSCA, { partes: [{ text: "No hay respaldo." }] }], []);
    expect((await vacio.resultado).referencias).toEqual([]);
    expect(JSON.stringify(vacio.llamadas[1].contents)).toContain("Sin resultados");
    const malo = correr([{ partes: [{ functionCall: { name: "buscar_documentos", args: { consulta: 5 } } }] }, { partes: [{ text: "Ok." }] }]);
    await malo.resultado;
    expect(malo.buscar).not.toHaveBeenCalled();
    expect(JSON.stringify(malo.llamadas[1].contents)).toContain("Parámetros inválidos");
  });

  it("envía el historial sin marcas y con los roles de Gemini", async () => {
    const t = correr([{ partes: [{ text: "Ok." }] }], [], [pregunta, { rol: "asistente", texto: "Sí.[[1:45]]", fecha: "" }, pregunta]);
    await t.resultado;
    expect(t.llamadas[0].contents.map((c) => [c.role, c.parts[0].text])).toEqual([["user", "¿Plazo?"], ["model", "Sí."], ["user", "¿Plazo?"]]);
  });

  it("traduce los errores y reintenta una vez si está saturado", async () => {
    await expect(correr([{ status: 429 }]).resultado).rejects.toMatchObject({ name: "ErrorCuota" });
    await expect(correr([{ partes: [{ text: "x" }], fin: "SAFETY" }]).resultado).rejects.toMatchObject({ name: "ErrorRechazo" });
    await expect(correr([{ partes: [] }]).resultado).rejects.toThrow("vacía");
    expect((await correr([{ partes: [{ text: "Parte" }], fin: "MAX_TOKENS" }]).resultado).texto).toContain("truncada");
    expect((await correr([{ status: 503 }, { partes: [{ text: "Ok." }] }]).resultado).texto).toBe("Ok.");
    const caido = correr([{ status: 503 }]);
    await expect(caido.resultado).rejects.toThrow("api");
    expect(caido.llamadas).toHaveLength(2);
  });
});

describe("filtroCitas", () => {
  const TEXTO = "Uno [F1.1][F2.1]. Dos [F1.1, F1.2] sigue [sic] y [F7.7] fin\n- lista [F2.1]\n- otra (art. 5) [1]";
  const ESPERADO = "Uno<F1><F2>. Dos<F1> sigue [sic] y fin\n- lista<F2>\n- otra (art. 5) [1]";
  it("da el mismo resultado sin importar cómo se corte el texto", () => {
    for (let n = 1; n <= TEXTO.length; n++) {
      let salida = "";
      const f = filtroCitas((id) => (id.startsWith("F7") ? null : `<${id.split(".")[0]}>`), (v) => (salida += v));
      for (let i = 0; i < TEXTO.length; i += n) f.agregar(TEXTO.slice(i, i + n));
      f.terminar();
      expect(salida, `cortes de ${n}`).toBe(ESPERADO);
    }
  });
});

describe("obtenerResponder", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("exige la clave del proveedor elegido", async () => {
    const con = async (IA_PROVEEDOR: string, ANTHROPIC_API_KEY: string, GEMINI_API_KEY: string) => {
      for (const [k, v] of Object.entries({ IA_PROVEEDOR, ANTHROPIC_API_KEY, GEMINI_API_KEY })) vi.stubEnv(k, v);
      return (await obtenerResponder()) !== null;
    };
    expect(await con("gemini", "", "g")).toBe(true);
    expect(await con("gemini", "a", "")).toBe(false);
    expect(await con("", "a", "")).toBe(true);
    // Sin elegir gemini, su clave no basta: nunca se envían datos a Google por accidente.
    expect(await con("", "", "g")).toBe(false);
  });
});
