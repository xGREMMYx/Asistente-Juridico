import { createStore, type StoreApi } from "zustand/vanilla";
import { useStore } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Actividad, Audiencia, Causa, NuevaCausa } from "@/lib/types";
import { crearEjemplo } from "@/lib/ejemplo";
import { aFechaHoraISO } from "@/lib/fechas";
import { almacenamientoSeguro } from "@/lib/almacenamiento-seguro";

export const CLAVE_STORE = "lex:v1";
export const MAX_ACTIVIDAD = 50;

interface DatosLex {
  causas: Causa[];
  actividad: Actividad[];
  ejemploIntacto: boolean;
  inicializado: boolean;
}

export interface LexState extends DatosLex {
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
  restaurarEjemplo(hoy: Date): void;
  borrarTodo(): void;
}

const VACIO: DatosLex = { causas: [], actividad: [], ejemploIntacto: false, inicializado: false };

function nuevoId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function esDatosValidos(x: unknown): x is DatosLex {
  if (!x || typeof x !== "object") return false;
  const d = x as Record<string, unknown>;
  return (
    Array.isArray(d.causas) &&
    Array.isArray(d.actividad) &&
    typeof d.ejemploIntacto === "boolean" &&
    typeof d.inicializado === "boolean"
  );
}

export function crearLexStore(storage: StateStorage): StoreApi<LexState> {
  return createStore<LexState>()(
    persist(
      (set, get) => {
        const editarCausa = (id: string, fn: (c: Causa) => Causa) =>
          set((s) => ({ causas: s.causas.map((c) => (c.id === id ? fn(c) : c)), ejemploIntacto: false }));

        const cargarEjemplo = (hoy: Date) => {
          const { causas, actividad } = crearEjemplo(hoy);
          set({ causas, actividad, ejemploIntacto: true, inicializado: true });
        };

        return {
          ...VACIO,
          prepararAlCargar(hoy) {
            const s = get();
            if (!s.inicializado || s.ejemploIntacto) cargarEjemplo(hoy);
          },
          crearCausa(d) {
            const id = nuevoId();
            set((s) => ({
              causas: [{ ...d, id, plazos: [], audiencias: [] }, ...s.causas],
              ejemploIntacto: false,
              inicializado: true,
            }));
            return id;
          },
          actualizarCausa(id, cambios) {
            editarCausa(id, (c) => ({ ...c, ...cambios }));
          },
          eliminarCausa(id) {
            set((s) => ({ causas: s.causas.filter((c) => c.id !== id), ejemploIntacto: false }));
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
            }));
            return id;
          },
          restaurarEjemplo(hoy) {
            cargarEjemplo(hoy);
          },
          borrarTodo() {
            set({ causas: [], actividad: [], ejemploIntacto: false, inicializado: true });
          },
        };
      },
      {
        name: CLAVE_STORE,
        version: 1,
        storage: createJSONStorage(() => storage),
        partialize: (s): DatosLex => ({
          causas: s.causas,
          actividad: s.actividad,
          ejemploIntacto: s.ejemploIntacto,
          inicializado: s.inicializado,
        }),
        migrate: (persistido) => (esDatosValidos(persistido) ? persistido : VACIO) as LexState,
        merge: (persistido, actual) => (esDatosValidos(persistido) ? { ...actual, ...persistido } : actual),
      },
    ),
  );
}

let storeNavegador: StoreApi<LexState> | undefined;

export function obtenerStore(): StoreApi<LexState> {
  storeNavegador ??= crearLexStore(almacenamientoSeguro());
  return storeNavegador;
}

export function useLexStore<T>(selector: (s: LexState) => T): T {
  return useStore(obtenerStore(), selector);
}
