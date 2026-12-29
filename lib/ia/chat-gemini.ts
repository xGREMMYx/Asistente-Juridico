import { FinishReason, type Content, type GenerateContentResponse, type GoogleGenAI, type Part } from "@google/genai";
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

/** Menos rondas que con Claude: cada una gasta una solicitud del cupo gratuito diario. */
const MAX_RONDAS = 2;
/** Solicitudes para la respuesta final: se repite una vez si llega vacía. */
const INTENTOS_FINALES = 2;
const ESPERA_REINTENTO_MS = 1500;

const SISTEMA = sistema(`- Cada pasaje de los documentos empieza con su identificador entre corchetes, como [F1.3]. Después de cada afirmación que se apoye en un pasaje, escribe ese identificador tal cual, p. ej.: El plazo es de 60 días hábiles [F1.3]. Si son varios: [F1.3][F2.1]. No inventes identificadores ni cites un pasaje que no respalde la frase.
- No escribas números de página ni una lista de referencias: la aplicación las agrega.`);

export interface OpcionesGemini extends OpcionesRespuesta {
  cliente: GoogleGenAI;
  model: string;
  /** Solo para pruebas. */
  esperaMs?: number;
}

type Pasaje = { pagina: PaginaEncontrada; texto: string };

const CITA = String.raw`\[\s*F\d+\.\d+(?:\s*[,;]\s*F\d+\.\d+)*\s*\]`;
const GRUPO = new RegExp(String.raw`[ \t]*(?:${CITA}[ \t]*)+`, "g");
/** Final que se retiene: espacios, citas o una cita a medias que puede completarse con el texto que sigue. */
const COLA = new RegExp(String.raw`[ \t]*(?:${CITA}[ \t]*)*(?:\[[F\d.,;\s]*)?$`);

/**
 * Gemini no entrega citas verificables: escribe identificadores de pasaje dentro del texto. Este filtro los
 * cambia por marcas a medida que llegan y descarta los que no correspondan a un pasaje entregado.
 */
export function filtroCitas(resolver: (id: string) => string | null, emitir: (v: string) => void) {
  let pendiente = "";
  const convertir = (v: string) =>
    v.replace(GRUPO, (grupo) => {
      const marcas = new Set((grupo.match(/F\d+\.\d+/g) ?? []).map(resolver).filter((m) => m !== null));
      return [...marcas].join("") + (/[ \t]$/.test(grupo) ? " " : "");
    });
  return {
    agregar(v: string) {
      pendiente += v;
      const corte = pendiente.search(COLA);
      const listo = pendiente.slice(0, corte);
      pendiente = pendiente.slice(corte);
      if (listo) emitir(convertir(listo));
    },
    terminar() {
      const resto = convertir(pendiente);
      pendiente = "";
      if (resto) emitir(resto);
    },
  };
}

const RECHAZOS = new Set<FinishReason>([
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.BLOCKLIST,
  FinishReason.SPII,
  FinishReason.RECITATION,
]);

const estado = (e: unknown) => (typeof e === "object" && e !== null && "status" in e ? (e as { status: unknown }).status : undefined);

/**
 * Igual que la versión de Claude (lib/ia/chat.ts), con las citas resueltas por el servidor.
 *
 * Tras usar una herramienta, Gemini a veces termina sin escribir nada (STOP sin texto). Por eso la respuesta
 * final, cuando ya no puede buscar o llegó vacía, se pide en limpio: sin herramientas ni sus llamadas en el
 * historial, y con los pasajes encontrados como texto junto a la pregunta.
 */
export async function responderChatGemini(mensajes: Mensaje[], o: OpcionesGemini): Promise<{ texto: string; referencias: Referencia[] }> {
  const inicial: Content[] = mensajes
    .slice(-(MAX_CONTEXTO + 1))
    .map((m) => ({ role: m.rol === "usuario" ? "user" : "model", parts: [{ text: quitarMarcas(m.texto) }] }));
  const conversacion = [...inicial];
  const hallazgos = new Map<string, string>();
  const pasajes = new Map<string, Pasaje>();
  const paginas = new Map<string, string>();

  try {
    let ronda = 0;
    let finales = 0;
    let buscado = false;
    for (;;) {
      const puedeBuscar = ronda < MAX_RONDAS;
      ronda++;
      if (!puedeBuscar) finales++;
      const referencias = new Map<string, Referencia>();
      let texto = "";
      const agregar = (v: string) => {
        texto += v;
        o.emitir({ t: "texto", v });
      };
      const filtro = filtroCitas((id) => {
        const p = pasajes.get(id);
        return p ? citar(referencias, p.pagina, p.texto) : null;
      }, agregar);

      // Se devuelven intactas a la API: incluyen las firmas de razonamiento que Gemini exige.
      const partes: Part[] = [];
      let fin: FinishReason | undefined;
      for await (const r of await abrir(puedeBuscar ? conversacion : (buscado ? cerrar(inicial, hallazgos) : inicial), puedeBuscar, o)) {
        if (r.promptFeedback?.blockReason) throw new ErrorRechazo();
        const candidato = r.candidates?.[0];
        fin = candidato?.finishReason ?? fin;
        for (const parte of candidato?.content?.parts ?? []) {
          partes.push(parte);
          if (parte.text && !parte.thought) filtro.agregar(parte.text);
        }
      }
      o.signal?.throwIfAborted();
      if (fin && RECHAZOS.has(fin)) throw new ErrorRechazo();

      const llamadas = puedeBuscar ? partes.flatMap((p) => p.functionCall ?? []) : [];
      if (!llamadas.length) {
        filtro.terminar();
        if (!quitarMarcas(texto).trim()) {
          if (finales >= INTENTOS_FINALES) throw new Error(`Respuesta vacía de Gemini (${fin ?? "sin motivo"})`);
          ronda = MAX_RONDAS;
          continue;
        }
        if (fin === FinishReason.MAX_TOKENS) agregar(AVISO_TRUNCADO);
        return { texto: texto.trim(), referencias: [...referencias.values()] };
      }

      buscado = true;
      const encontradas = await Promise.all(llamadas.map((l) => buscarPaginas(l.args, o)));
      const respuestas = llamadas.map((l, i): Part => {
        const r = encontradas[i];
        const response =
          r === null
            ? { error: ENTRADA_INVALIDA }
            : { output: r.length ? r.map((p) => rotular(p, paginas, pasajes, hallazgos)).join("\n\n") : SIN_RESULTADOS };
        return { functionResponse: { id: l.id, name: l.name, response } };
      });
      conversacion.push({ role: "model", parts: partes }, { role: "user", parts: respuestas });
    }
  } catch (e) {
    if (estado(e) === 429) throw new ErrorCuota();
    throw e;
  }
}

/** La conversación original, con lo encontrado agregado al último mensaje del usuario. */
function cerrar(inicial: Content[], hallazgos: Map<string, string>): Content[] {
  const encontrado = hallazgos.size ? [...hallazgos.values()].join("\n\n") : SIN_RESULTADOS;
  const text = `[Resultado de la búsqueda en la biblioteca]\n${encontrado}\n\nYa no puedes buscar más. Responde ahora la pregunta.`;
  const ultimo = inicial[inicial.length - 1];
  return [...inicial.slice(0, -1), { ...ultimo, parts: [...(ultimo.parts ?? []), { text }] }];
}

/** Texto de una página con un identificador por pasaje. La misma página conserva el suyo entre búsquedas. */
function rotular(p: PaginaEncontrada, paginas: Map<string, string>, pasajes: Map<string, Pasaje>, hallazgos: Map<string, string>): string {
  const clave = `${p.documentoId}:${p.pagina}`;
  const id = paginas.get(clave) ?? `F${paginas.size + 1}`;
  paginas.set(clave, id);
  const cuerpo = trozos(p.texto).map((texto, i) => {
    pasajes.set(`${id}.${i + 1}`, { pagina: p, texto });
    return `[${id}.${i + 1}] ${texto}`;
  });
  const rotulada = [encabezado(p), ...cuerpo].join("\n");
  hallazgos.set(id, rotulada);
  return rotulada;
}

/** Abre el streaming; reintenta una vez si Gemini está saturado (5xx). */
async function abrir(contents: Content[], puedeBuscar: boolean, o: OpcionesGemini): Promise<AsyncGenerator<GenerateContentResponse>> {
  const pedir = () =>
    o.cliente.models.generateContentStream({
      model: o.model,
      contents,
      config: {
        systemInstruction: SISTEMA,
        // Los tokens de razonamiento cuentan contra este límite.
        maxOutputTokens: 16000,
        tools: puedeBuscar
          ? [{ functionDeclarations: [{ name: BUSQUEDA.nombre, description: BUSQUEDA.descripcion, parametersJsonSchema: BUSQUEDA.esquema }] }]
          : undefined,
        abortSignal: o.signal,
      },
    });
  try {
    return await pedir();
  } catch (e) {
    const s = estado(e);
    if (typeof s !== "number" || s < 500) throw e;
    await new Promise((ok) => setTimeout(ok, o.esperaMs ?? ESPERA_REINTENTO_MS));
    o.signal?.throwIfAborted();
    return pedir();
  }
}
