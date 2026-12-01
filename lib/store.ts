import { createStore, type StoreApi } from "zustand/vanilla";
import { useStore } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { ESTADOS, MATERIAS, type Actividad, type Audiencia, type Causa, type NuevaCausa } from "@/lib/types";
import { crearEjemplo } from "@/lib/ejemplo";
import { aFechaHoraISO } from "@/lib/fechas";
import { almacenamientoSeguro } from "@/lib/almacenamiento-seguro";
import { supabaseConfigurado } from "@/lib/supabase/cliente";

/** Datos de la demo (sin cuenta). */
export const CLAVE_STORE = "lex:v1";
/** Usuario con sesión en este dispositivo: permite abrir sus datos al instante, incluso sin conexión. */
export const CLAVE_SESION = "lex:sesion";
export const claveCuenta = (usuarioId: string) => `lex:v2:${usuarioId}`;
export const MAX_ACTIVIDAD = 50;

export type Modo = "demo" | "cuenta";
export type TablaSync = "causas" | "actividad";

/** Cambio local aún no enviado al servidor. `marca` distingue ediciones sucesivas del mismo registro. */
export interface Pendiente {
  tabla: TablaSync;
  id: string;
  op: "upsert" | "delete";
  marca: string;
}

type Pendientes = Record<string, Pendiente>;

interface DatosLex {
  causas: Causa[];
  actividad: Actividad[];
  ejemploIntacto: boolean;
  inicializado: boolean;
  /** Solo en modo cuenta; clave `${tabla}:${id}`. */
  pendientes: Pendientes;
}

export interface DatosServidor {
  causas: Causa[];
  actividad: Actividad[];
}

export interface LexState extends DatosLex {
  modo: Modo;
  usuarioId: string | null;
  prepararAlCargar(hoy: Date): void;
  crearCausa(d: NuevaCausa): string;
  actualizarCausa(id: string, c: Partial<NuevaCausa>): void;
  eliminarCausa(id: string): void;
  agregarPlazo(causaId: string, p: { descripcion: string; vence: string }): void;
  alternarPlazo(causaId: string, plazoId: string): void;
  eliminarPlazo(causaId: string, plazoId: string): void;
  agregarAudiencia(causaId: string, a: Omit<Audiencia, "id">): void;
  eliminarAudiencia(causaId: string, audienciaId: string): void;
  registrarActividad(a: Omit<Actividad, "id" | "fecha">): string;
  actualizarActividad(id: string, c: Pick<Actividad, "contenido">): void;
  restaurarEjemplo(hoy: Date): void;
  borrarTodo(): void;
  /** Reemplaza la caché con lo descargado; no hace nada (y devuelve false) si quedan cambios sin enviar. */
  reemplazarDesdeServidor(d: DatosServidor): boolean;
  /** Quita de la cola lo ya enviado, salvo que se haya vuelto a editar mientras tanto. */
  confirmarPendientes(enviados: Pendiente[]): void;
  /** Agrega datos (p. ej. los de la demo) a la cuenta y los deja en cola para subir. */
  importarDatos(d: DatosServidor): void;
}

const VACIO: DatosLex = { causas: [], actividad: [], ejemploIntacto: false, inicializado: false, pendientes: {} };
const VACIO_CUENTA: DatosLex = { ...VACIO, inicializado: true };

function nuevoId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const esTexto = (x: unknown): x is string => typeof x === "string";

function esCausaValida(x: unknown): boolean {
  if (!esObjeto(x)) return false;
  return (
    esTexto(x.id) &&
    esTexto(x.caratula) &&
    esTexto(x.tribunal) &&
    esTexto(x.cliente) &&
    esTexto(x.fechaIngreso) &&
    (MATERIAS as readonly unknown[]).includes(x.materia) &&
    (ESTADOS as readonly unknown[]).includes(x.estado) &&
    Array.isArray(x.plazos) &&
    x.plazos.every((p) => esObjeto(p) && esTexto(p.id) && esTexto(p.descripcion) && esTexto(p.vence) && typeof p.cumplido === "boolean") &&
    Array.isArray(x.audiencias) &&
    x.audiencias.every((a) => esObjeto(a) && esTexto(a.id) && esTexto(a.tipo) && esTexto(a.fecha))
  );
}

function esActividadValida(x: unknown): boolean {
  return (
    esObjeto(x) &&
    esTexto(x.id) &&
    esTexto(x.titulo) &&
    esTexto(x.fecha) &&
    esTexto(x.contenido) &&
    (x.tipo === "analisis" || x.tipo === "escrito") &&
    (MATERIAS as readonly unknown[]).includes(x.materia)
  );
}

function esPendienteValido(x: unknown): boolean {
  return (
    esObjeto(x) &&
    (x.tabla === "causas" || x.tabla === "actividad") &&
    esTexto(x.id) &&
    (x.op === "upsert" || x.op === "delete") &&
    esTexto(x.marca)
  );
}

/** Valida forma completa, incluidos los elementos: un dato corrupto no debe romper la app. */
function esDatosValidos(x: unknown): x is DatosLex {
  if (!esObjeto(x)) return false;
  return (
    Array.isArray(x.causas) &&
    x.causas.every(esCausaValida) &&
    Array.isArray(x.actividad) &&
    x.actividad.every(esActividadValida) &&
    typeof x.ejemploIntacto === "boolean" &&
    typeof x.inicializado === "boolean" &&
    // Los datos guardados antes de existir la cola no la traen.
    (x.pendientes === undefined || (esObjeto(x.pendientes) && Object.values(x.pendientes).every(esPendienteValido)))
  );
}

/** Lee y valida un estado persistido directamente del almacenamiento. */
function leerDatos(storage: StateStorage, clave: string): DatosLex | null {
  try {
    const crudo = storage.getItem(clave);
    if (typeof crudo !== "string") return null;
    const estado: unknown = JSON.parse(crudo)?.state;
    return esDatosValidos(estado) ? { ...estado, pendientes: estado.pendientes ?? {} } : null;
  } catch {
    return null;
  }
}

/** En modo cuenta, agrega los cambios a la cola; en demo no hay nada que sincronizar. */
function conPendientes(s: LexState, cambios: [TablaSync, string, Pendiente["op"]][]): Partial<DatosLex> {
  if (s.modo !== "cuenta") return {};
  const pendientes = { ...s.pendientes };
  for (const [tabla, id, op] of cambios) pendientes[`${tabla}:${id}`] = { tabla, id, op, marca: nuevoId() };
  return { pendientes };
}

/** Con `usuarioId`, abre directamente la caché de esa cuenta (modo cuenta). */
export function crearLexStore(storage: StateStorage, usuarioId: string | null = null): StoreApi<LexState> {
  return createStore<LexState>()(
    persist(
      (set, get) => {
        const editarCausa = (id: string, fn: (c: Causa) => Causa) =>
          set((s) => ({
            causas: s.causas.map((c) => (c.id === id ? fn(c) : c)),
            ejemploIntacto: false,
            ...conPendientes(s, [["causas", id, "upsert"]]),
          }));

        const cargarEjemplo = (hoy: Date) => {
          const { causas, actividad } = crearEjemplo(hoy);
          set({ causas, actividad, ejemploIntacto: true, inicializado: true });
        };

        // Los datos de ejemplo y el borrado total son cosas de la demo: nunca tocan una cuenta.
        const enDemo = () => get().modo === "demo";

        return {
          ...(usuarioId ? VACIO_CUENTA : VACIO),
          modo: usuarioId ? "cuenta" : "demo",
          usuarioId,
          prepararAlCargar(hoy) {
            const s = get();
            if (enDemo() && (!s.inicializado || s.ejemploIntacto)) cargarEjemplo(hoy);
          },
          crearCausa(d) {
            const id = nuevoId();
            set((s) => ({
              causas: [{ ...d, id, plazos: [], audiencias: [] }, ...s.causas],
              ejemploIntacto: false,
              inicializado: true,
              ...conPendientes(s, [["causas", id, "upsert"]]),
            }));
            return id;
          },
          actualizarCausa(id, cambios) {
            editarCausa(id, (c) => ({ ...c, ...cambios }));
          },
          eliminarCausa(id) {
            set((s) => ({
              causas: s.causas.filter((c) => c.id !== id),
              ejemploIntacto: false,
              ...conPendientes(s, [["causas", id, "delete"]]),
            }));
          },
          agregarPlazo(causaId, p) {
            editarCausa(causaId, (c) => ({
              ...c,
              plazos: [...c.plazos, { id: nuevoId(), descripcion: p.descripcion, vence: p.vence, cumplido: false }],
            }));
          },
          alternarPlazo(causaId, plazoId) {
            editarCausa(causaId, (c) => ({
              ...c,
              plazos: c.plazos.map((p) => (p.id === plazoId ? { ...p, cumplido: !p.cumplido } : p)),
            }));
          },
          eliminarPlazo(causaId, plazoId) {
            editarCausa(causaId, (c) => ({ ...c, plazos: c.plazos.filter((p) => p.id !== plazoId) }));
          },
          agregarAudiencia(causaId, a) {
            editarCausa(causaId, (c) => ({ ...c, audiencias: [...c.audiencias, { ...a, id: nuevoId() }] }));
          },
          eliminarAudiencia(causaId, audienciaId) {
            editarCausa(causaId, (c) => ({ ...c, audiencias: c.audiencias.filter((a) => a.id !== audienciaId) }));
          },
          registrarActividad(a) {
            const id = nuevoId();
            const registro: Actividad = { ...a, id, fecha: aFechaHoraISO(new Date()) };
            set((s) => ({
              actividad: [registro, ...s.actividad].slice(0, MAX_ACTIVIDAD),
              ejemploIntacto: false,
              inicializado: true,
              ...conPendientes(s, [["actividad", id, "upsert"]]),
            }));
            return id;
          },
          actualizarActividad(id, cambios) {
            set((s) => ({
              actividad: s.actividad.map((a) => (a.id === id ? { ...a, ...cambios } : a)),
              ejemploIntacto: false,
              ...conPendientes(s, [["actividad", id, "upsert"]]),
            }));
          },
          restaurarEjemplo(hoy) {
            if (enDemo()) cargarEjemplo(hoy);
          },
          borrarTodo() {
            if (enDemo()) set({ causas: [], actividad: [], ejemploIntacto: false, inicializado: true });
          },
          reemplazarDesdeServidor(d) {
            const s = get();
            if (s.modo !== "cuenta" || Object.keys(s.pendientes).length > 0) return false;
            set({ causas: d.causas, actividad: d.actividad.slice(0, MAX_ACTIVIDAD), inicializado: true });
            return true;
          },
          confirmarPendientes(enviados) {
            set((s) => {
              const pendientes = { ...s.pendientes };
              for (const e of enviados) {
                const k = `${e.tabla}:${e.id}`;
                if (pendientes[k]?.marca === e.marca) delete pendientes[k];
              }
              return { pendientes };
            });
          },
          importarDatos(d) {
            if (get().modo !== "cuenta") return;
            set((s) => {
              const idsCausas = new Set(d.causas.map((c) => c.id));
              const idsActividad = new Set(d.actividad.map((a) => a.id));
              return {
                causas: [...d.causas, ...s.causas.filter((c) => !idsCausas.has(c.id))],
                actividad: [...d.actividad, ...s.actividad.filter((a) => !idsActividad.has(a.id))]
                  .sort((a, b) => b.fecha.localeCompare(a.fecha))
                  .slice(0, MAX_ACTIVIDAD),
                ...conPendientes(s, [
                  ...d.causas.map((c): [TablaSync, string, "upsert"] => ["causas", c.id, "upsert"]),
                  ...d.actividad.map((a): [TablaSync, string, "upsert"] => ["actividad", a.id, "upsert"]),
                ]),
              };
            });
          },
        };
      },
      {
        name: usuarioId ? claveCuenta(usuarioId) : CLAVE_STORE,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: (s): DatosLex => ({
          causas: s.causas,
          actividad: s.actividad,
          ejemploIntacto: s.ejemploIntacto,
          inicializado: s.inicializado,
          pendientes: s.pendientes,
        }),
        migrate: (persistido) => (esDatosValidos(persistido) ? persistido : VACIO) as LexState,
        merge: (persistido, actual) => (esDatosValidos(persistido) ? { ...actual, ...persistido } : actual),
      },
    ),
  );
}

type ConPersist = StoreApi<LexState> & { persist: { setOptions(o: { name: string }): void } };

/** Pasa el store a la caché de una cuenta sin crear otra instancia (los componentes siguen suscritos). */
export function entrarCuenta(store: StoreApi<LexState>, storage: StateStorage, usuarioId: string): void {
  const s = store.getState();
  if (s.modo === "cuenta" && s.usuarioId === usuarioId) return;
  const clave = claveCuenta(usuarioId);
  const datos = leerDatos(storage, clave) ?? VACIO_CUENTA;
  // Primero se cambia la clave, para que el setState no sobrescriba la demo.
  (store as ConPersist).persist.setOptions({ name: clave });
  store.setState({ ...datos, inicializado: true, ejemploIntacto: false, modo: "cuenta", usuarioId });
  storage.setItem(CLAVE_SESION, usuarioId);
}

/** Vuelve a la demo y borra de este dispositivo la caché de la cuenta (incluidos los cambios sin enviar). */
export function salirCuenta(store: StoreApi<LexState>, storage: StateStorage): void {
  const { usuarioId } = store.getState();
  (store as ConPersist).persist.setOptions({ name: CLAVE_STORE });
  if (usuarioId) storage.removeItem(claveCuenta(usuarioId));
  storage.removeItem(CLAVE_SESION);
  store.setState({ ...(leerDatos(storage, CLAVE_STORE) ?? VACIO), pendientes: {}, modo: "demo", usuarioId: null });
}

/** Datos propios creados en la demo (no el ejemplo intacto) que se pueden subir a una cuenta nueva. */
export function datosDemoImportables(storage: StateStorage): DatosServidor | null {
  const demo = leerDatos(storage, CLAVE_STORE);
  if (!demo || demo.ejemploIntacto || demo.causas.length + demo.actividad.length === 0) return null;
  return { causas: demo.causas, actividad: demo.actividad };
}

export function descartarDatosDemo(storage: StateStorage): void {
  storage.removeItem(CLAVE_STORE);
}

let storageNavegador: StateStorage | undefined;
let storeNavegador: StoreApi<LexState> | undefined;

export function obtenerStorageNavegador(): StateStorage {
  storageNavegador ??= almacenamientoSeguro();
  return storageNavegador;
}

export function obtenerStore(): StoreApi<LexState> {
  if (!storeNavegador) {
    const storage = obtenerStorageNavegador();
    const sesion = supabaseConfigurado ? storage.getItem(CLAVE_SESION) : null;
    storeNavegador = crearLexStore(storage, typeof sesion === "string" && sesion ? sesion : null);
  }
  return storeNavegador;
}

export function useLexStore<T>(selector: (s: LexState) => T): T {
  return useStore(obtenerStore(), selector);
}
