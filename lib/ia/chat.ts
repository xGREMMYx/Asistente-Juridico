import Anthropic from "@anthropic-ai/sdk";
import { quitarMarcas } from "@/lib/chat/marcas";
import type { Mensaje, PaginaEncontrada, Referencia } from "@/lib/chat/tipos";
import {
  BUSQUEDA,
  buscarPaginas,
  citar,
  encabezado,
  ENTRADA_INVALIDA,
  MAX_CONTEXTO,
  sistema,
  SIN_RESULTADOS,
  trozos,
  type OpcionesRespuesta,
} from "@/lib/ia/chat-comun";
import { AVISO_TRUNCADO, ErrorCuota, ErrorRechazo } from "@/lib/ia/proveedor";

type Param = Anthropic.Beta.Messages.BetaMessageParam;
type ResultadoHerramienta = Anthropic.Beta.Messages.BetaToolResultBlockParam;

/** Rondas de búsqueda antes de exigir la respuesta: acota el costo y la espera. */
const MAX_RONDAS = 4;

const HERRAMIENTA: Anthropic.Beta.Messages.BetaTool = {
  name: BUSQUEDA.nombre,
  description: BUSQUEDA.descripcion,
  input_schema: { ...BUSQUEDA.esquema, required: [...BUSQUEDA.esquema.required] },
  eager_input_streaming: true,
};

const SISTEMA = sistema("- No escribas números de cita, páginas ni una lista de referencias: la aplicación las agrega.");

export interface OpcionesChat extends OpcionesRespuesta {
  cliente: Anthropic;
  model: string;
}

const fuente = (p: PaginaEncontrada) => `lex:${p.documentoId}:${p.pagina}`;

/**
 * Responde la última pregunta de `mensajes`. Claude busca en la biblioteca (bucle de herramientas) y
 * redacta con citas de la API; cada cita se traduce a una página que realmente se le entregó.
 */
export async function responderChat(mensajes: Mensaje[], o: OpcionesChat): Promise<{ texto: string; referencias: Referencia[] }> {
  const conversacion: Param[] = mensajes
    .slice(-(MAX_CONTEXTO + 1))
    .map((m) => ({ role: m.rol === "usuario" ? "user" : "assistant", content: quitarMarcas(m.texto) }));
  const entregadas = new Map<string, PaginaEncontrada>();

  try {
    for (let ronda = 0; ; ronda++) {
      const referencias = new Map<string, Referencia>();
      let texto = "";
      let citasBloque: { source: string; cited_text: string }[] = [];
      const agregar = (v: string) => {
        texto += v;
        o.emitir({ t: "texto", v });
      };

      const stream = o.cliente.beta.messages.stream(
        {
          model: o.model,
          max_tokens: 16000,
          system: SISTEMA,
          messages: conversacion,
          tools: [HERRAMIENTA],
          // En la última ronda ya no puede buscar: debe responder con lo que tiene.
          tool_choice: { type: ronda < MAX_RONDAS ? "auto" : "none" },
          cache_control: { type: "ephemeral" },
          output_config: { effort: "medium" },
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        },
        { signal: o.signal },
      );

      for await (const e of stream) {
        if (e.type === "content_block_start") citasBloque = [];
        else if (e.type === "content_block_delta" && e.delta.type === "text_delta") agregar(e.delta.text);
        else if (e.type === "content_block_delta" && e.delta.type === "citations_delta") {
          if (e.delta.citation.type === "search_result_location") citasBloque.push(e.delta.citation);
        } else if (e.type === "content_block_stop" && citasBloque.length) {
          const marcas = new Set<string>();
          for (const c of citasBloque) {
            const pagina = entregadas.get(c.source);
            if (pagina) marcas.add(citar(referencias, pagina, c.cited_text));
          }
          citasBloque = [];
          if (marcas.size) agregar([...marcas].join(""));
        }
      }

      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") throw new ErrorRechazo();
      if (final.stop_reason !== "tool_use") {
        if (!texto.trim()) throw new Error("Respuesta vacía de Claude");
        if (final.stop_reason === "max_tokens") agregar(AVISO_TRUNCADO);
        return { texto: texto.trim(), referencias: [...referencias.values()] };
      }

      // Lo escrito antes de buscar es un preámbulo: el cliente lo descarta al recibir «buscando».
      const llamadas = final.content.filter((b) => b.type === "tool_use");
      const resultados = await Promise.all(llamadas.map((b) => ejecutarBusqueda(b.id, b.input, o, entregadas)));
      conversacion.push({ role: "assistant", content: final.content }, { role: "user", content: resultados });
    }
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new ErrorCuota();
    throw e;
  }
}

async function ejecutarBusqueda(id: string, entrada: unknown, o: OpcionesChat, entregadas: Map<string, PaginaEncontrada>): Promise<ResultadoHerramienta> {
  const base = { type: "tool_result" as const, tool_use_id: id };
  const paginas = await buscarPaginas(entrada, o);
  if (!paginas) return { ...base, is_error: true, content: ENTRADA_INVALIDA };
  if (!paginas.length) return { ...base, content: SIN_RESULTADOS };
  for (const p of paginas) entregadas.set(fuente(p), p);
  return {
    ...base,
    content: paginas.map((p) => ({
      type: "search_result" as const,
      source: fuente(p),
      title: encabezado(p),
      content: trozos(p.texto).map((text) => ({ type: "text" as const, text })),
      citations: { enabled: true },
    })),
  };
}
