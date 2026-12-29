"use client";

import { History, Loader2, MessageSquareText, Search, SendHorizontal, Square } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Historial } from "@/components/chat/Historial";
import { Respuesta, TextoConCitas } from "@/components/chat/Respuesta";
import { Aviso } from "@/components/ui/Aviso";
import { AvisoGemini } from "@/components/ui/AvisoGemini";
import { Boton, BotonEnlace } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Esqueleto } from "@/components/ui/Esqueleto";
import { ErrorChat, MENSAJE_CHAT, listar, obtener, preguntar } from "@/lib/chat/cliente";
import { MAX_PREGUNTA, MIN_PREGUNTA } from "@/lib/chat/esquema";
import type { Mensaje, ResumenConversacion } from "@/lib/chat/tipos";
import { useModo } from "@/lib/sesion";
import { useLexStore } from "@/lib/store";
import { supabaseConfigurado } from "@/lib/supabase/cliente";

const EJEMPLOS = [
  "¿Qué plazo tiene un trabajador para demandar por despido injustificado?",
  "¿Qué debe contener una demanda en juicio ordinario civil?",
  "¿Cuándo es obligatoria la mediación previa en materia de familia?",
];

export function Chat({ modoPrueba = false }: { modoPrueba?: boolean }) {
  const modo = useModo();
  const usuarioId = useLexStore((s) => s.usuarioId);
  if (modo === null) return <Esqueleto filas={3} />;
  if (modo !== "cuenta") return <Invitacion />;
  // La clave descarta el estado en memoria si cambia el usuario.
  return <ChatCuenta modoPrueba={modoPrueba} key={usuarioId} />;
}

function Invitacion() {
  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <MessageSquareText size={34} strokeWidth={1.5} className="mx-auto text-marino-claro" aria-hidden />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Consulta con respaldo en documentos oficiales</h1>
      <p className="mt-2 text-sm leading-relaxed text-suave">
        Haz una pregunta jurídica y recibe la respuesta con la normativa y la jurisprudencia citadas, la página exacta y el PDF para descargar.
      </p>
      {supabaseConfigurado ? (
        <>
          <p className="mt-5 text-sm">El chat con IA requiere una cuenta.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <BotonEnlace href="/ingresar">Ingresar</BotonEnlace>
            <BotonEnlace href="/registro" variante="secundario">
              Crear cuenta
            </BotonEnlace>
          </div>
        </>
      ) : (
        <p className="mt-5 text-sm">El chat con IA no está disponible en esta demo.</p>
      )}
      <p className="mt-6 text-sm">
        <BotonEnlace href="/dashboard" variante="secundario">
          Ver el dashboard de ejemplo
        </BotonEnlace>
      </p>
    </div>
  );
}

/** Pregunta en curso. `para` es la conversación donde se hizo (null: una nueva). */
interface Turno {
  para: string | null;
  pregunta: Mensaje;
  texto: string;
  buscando: string | null;
}

interface Abierta {
  id: string | null;
  mensajes: Mensaje[];
  error?: string;
}

const VACIA: Abierta = { id: null, mensajes: [] };

/** Next integra pushState con useSearchParams: cambia la conversación sin pedir la página al servidor. */
const irA = (id: string | null, reemplazar = false) =>
  window.history[reemplazar ? "replaceState" : "pushState"](null, "", id ? `/?c=${encodeURIComponent(id)}` : "/");

function ChatCuenta({ modoPrueba }: { modoPrueba: boolean }) {
  const id = useSearchParams().get("c");
  const [historial, setHistorial] = useState<ResumenConversacion[] | null | "error">(null);
  const [abierta, setAbierta] = useState<Abierta>(VACIA);
  const [turno, setTurno] = useState<Turno | null>(null);
  const [borrador, setBorrador] = useState("");
  const [aviso, setAviso] = useState("");
  const [verHistorial, setVerHistorial] = useState(false);
  const control = useRef<AbortController | null>(null);
  const idVisible = useRef(id);
  const montado = useRef(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    idVisible.current = id;
  }, [id]);

  useEffect(() => {
    montado.current = true;
    return () => {
      // No se cancela la pregunta: el servidor termina la respuesta y queda en el historial.
      montado.current = false;
    };
  }, []);

  const cargarHistorial = useCallback(async () => {
    try {
      setHistorial(await listar());
    } catch {
      setHistorial((h) => (Array.isArray(h) ? h : "error"));
    }
  }, []);

  useEffect(() => {
    let activo = true;
    listar().then(
      (l) => activo && setHistorial(l),
      () => activo && setHistorial("error"),
    );
    return () => {
      activo = false;
    };
  }, []);

  const cargando = id !== null && abierta.id !== id;
  useEffect(() => {
    if (!cargando || !id) return;
    let activo = true;
    obtener(id).then(
      (c) => activo && setAbierta({ id, mensajes: c.mensajes }),
      (e) => activo && setAbierta({ id, mensajes: [], error: e instanceof ErrorChat ? e.message : MENSAJE_CHAT.proveedor }),
    );
    return () => {
      activo = false;
    };
  }, [cargando, id]);

  const mensajes = abierta.id === id ? abierta.mensajes : [];
  const enCurso = turno && turno.para === id ? turno : null;

  useEffect(() => {
    if (enCurso?.pregunta) fin.current?.scrollIntoView({ block: "end" });
  }, [enCurso?.pregunta]);

  function elegir(nuevo: string | null) {
    setVerHistorial(false);
    setAviso("");
    if (nuevo === null) setAbierta(VACIA);
    if (nuevo !== id) irA(nuevo);
  }

  async function enviar(texto: string) {
    const pregunta = texto.trim();
    if (turno || cargando) return;
    if (pregunta.length < MIN_PREGUNTA) return setAviso(MENSAJE_CHAT.invalido);
    if (navigator.onLine === false) return setAviso(MENSAJE_CHAT.red);

    const para = id;
    const previos = mensajes;
    const abort = new AbortController();
    control.current = abort;
    const mensaje: Mensaje = { rol: "usuario", texto: pregunta, fecha: new Date().toISOString() };
    setAviso("");
    setBorrador("");
    setTurno({ para, pregunta: mensaje, texto: "", buscando: null });
    try {
      for await (const e of preguntar({ pregunta, ...(para ? { conversacionId: para } : {}) }, abort.signal)) {
        if (e.t === "texto") setTurno((t) => t && { ...t, texto: t.texto + e.v, buscando: null });
        else if (e.t === "buscando") setTurno((t) => t && { ...t, texto: "", buscando: e.consulta });
        else {
          const sigueAqui = montado.current && idVisible.current === para;
          if (sigueAqui) {
            // Si no se guardó, la conversación nueva no existe en el servidor: no se enlaza.
            const nuevoId = e.guardada ? e.conversacion.id : para;
            setAbierta({ id: nuevoId, mensajes: [...previos, mensaje, e.mensaje] });
            if (nuevoId !== para) irA(nuevoId, true);
          } else if (para) {
            // La copia en memoria quedó sin esta respuesta: se vuelve a leer al regresar.
            setAbierta((a) => (a.id === para ? VACIA : a));
          }
          if (!e.guardada) setAviso("La respuesta no se pudo guardar en el historial. Cópiala si la necesitas.");
          cargarHistorial();
        }
      }
    } catch (e) {
      if (montado.current && idVisible.current === para) setBorrador((b) => b || pregunta);
      if (!abort.signal.aborted) setAviso(e instanceof ErrorChat ? e.message : MENSAJE_CHAT.proveedor);
    } finally {
      control.current = null;
    }
    setTurno(null);
  }

  const panel = (
    <Historial conversaciones={historial} actual={id} onElegir={elegir} onCambio={setHistorial} />
  );
  const vacio = !cargando && !enCurso && mensajes.length === 0 && !(id && abierta.error);

  return (
    <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
      <aside aria-label="Historial" className="no-imprimir sticky top-8 hidden max-h-[calc(100dvh-4rem)] self-start lg:flex lg:flex-col">
        {panel}
      </aside>
      <div className="flex min-h-[calc(100dvh-10rem)] flex-col lg:min-h-[calc(100dvh-4.5rem)]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className={vacio ? "sr-only" : "min-w-0 truncate text-base font-semibold"}>
            {(id && Array.isArray(historial) && historial.find((c) => c.id === id)?.titulo) || "Chat jurídico"}
          </h1>
          <Boton variante="secundario" className="ml-auto lg:hidden" onClick={() => setVerHistorial(true)}>
            <History size={16} aria-hidden /> Historial
          </Boton>
        </div>

        {cargando && <Esqueleto filas={2} />}
        {id && !cargando && abierta.error && <Aviso>{abierta.error}</Aviso>}
        {vacio && <Bienvenida onEjemplo={enviar} />}

        <div className="space-y-4">
          {mensajes.map((m, i) => (m.rol === "usuario" ? <Pregunta key={`${id}-${i}`} texto={m.texto} /> : <Respuesta key={`${id}-${i}`} mensaje={m} />))}
          {enCurso && (
            <>
              <Pregunta texto={enCurso.pregunta.texto} />
              {enCurso.texto ? (
                <div className="rounded-xl border border-borde bg-white p-4 sm:p-5">
                  <TextoConCitas texto={enCurso.texto} />
                </div>
              ) : (
                <p role="status" className="flex items-center gap-2 px-1 text-sm text-suave">
                  {enCurso.buscando ? <Search size={15} aria-hidden /> : <Loader2 size={15} className="animate-spin" aria-hidden />}
                  {enCurso.buscando ? `Buscando en la biblioteca: ${enCurso.buscando}` : "Analizando la consulta…"}
                </p>
              )}
            </>
          )}
        </div>
        <div ref={fin} className="h-4 scroll-mb-40" />

        {modoPrueba && <AvisoGemini className="mb-2" />}
        <Compositor
          valor={borrador}
          onCambio={setBorrador}
          onEnviar={() => enviar(borrador)}
          onDetener={() => control.current?.abort()}
          ocupado={turno !== null}
          bloqueado={cargando}
          aviso={aviso}
        />
      </div>
      <Dialogo abierto={verHistorial} onCerrar={() => setVerHistorial(false)} titulo="Historial" hoja>
        {verHistorial && panel}
      </Dialogo>
    </div>
  );
}

function Pregunta({ texto }: { texto: string }) {
  return (
    <div className="ml-auto w-fit max-w-[85%] rounded-xl bg-marino px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-white">
      <span className="sr-only">Tu pregunta: </span>
      {texto}
    </div>
  );
}

function Bienvenida({ onEjemplo }: { onEjemplo: (t: string) => void }) {
  return (
    <div className="my-auto py-6">
      <h2 className="text-2xl font-semibold tracking-tight">¿Qué necesitas consultar?</h2>
      <p className="mt-1 text-sm text-suave">Cada respuesta muestra los documentos oficiales en que se basa, con su página y fecha.</p>
      <ul className="mt-5 grid gap-2">
        {EJEMPLOS.map((e) => (
          <li key={e}>
            <button
              type="button"
              onClick={() => onEjemplo(e)}
              className="w-full rounded-lg border border-borde bg-white px-4 py-3 text-left text-sm hover:border-marino-claro"
            >
              {e}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Compositor({
  valor,
  onCambio,
  onEnviar,
  onDetener,
  ocupado,
  bloqueado,
  aviso,
}: {
  valor: string;
  onCambio: (v: string) => void;
  onEnviar: () => void;
  onDetener: () => void;
  ocupado: boolean;
  bloqueado: boolean;
  aviso: string;
}) {
  function alEnviar(e: FormEvent) {
    e.preventDefault();
    onEnviar();
  }
  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: Enter que confirma un acento o sugerencia del teclado no envía.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!ocupado) onEnviar();
    }
  }
  return (
    <form
      onSubmit={alEnviar}
      className="no-imprimir sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] mt-auto bg-fondo pb-2 lg:bottom-0 lg:pb-4"
    >
      {aviso && (
        <p role="alert" className="mb-2 rounded-lg bg-peligro-fondo px-3 py-2 text-sm text-peligro">
          {aviso}
        </p>
      )}
      <div className="flex items-end gap-2 rounded-xl border border-campo bg-white p-2 focus-within:border-marino-claro">
        <textarea
          aria-label="Escribe tu consulta"
          placeholder="Escribe tu consulta jurídica"
          rows={2}
          maxLength={MAX_PREGUNTA}
          value={valor}
          onChange={(e) => onCambio(e.target.value)}
          onKeyDown={alTeclear}
          className="field-sizing-content max-h-48 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] placeholder:text-[#8a99ad] focus:outline-none"
        />
        {/* Las claves evitan reutilizar el mismo botón: al detener pasaría a ser «submit» y reenviaría la pregunta. */}
        {ocupado ? (
          <Boton key="detener" variante="secundario" onClick={onDetener}>
            <Square size={14} aria-hidden /> Detener
          </Boton>
        ) : (
          <Boton key="enviar" type="submit" disabled={bloqueado || !valor.trim()} aria-label="Enviar consulta">
            <SendHorizontal size={16} aria-hidden />
          </Boton>
        )}
      </div>
      <p className="mt-1.5 px-1 text-xs text-suave">La IA puede equivocarse: revisa las fuentes. Evita incluir nombres o RUT de clientes.</p>
    </form>
  );
}
