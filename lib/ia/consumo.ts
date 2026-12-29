import type { SupabaseClient } from "@supabase/supabase-js";
import { cuotaMensual } from "@/lib/ia/cuota";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export type ResultadoConsumo =
  /** `devolver` deshace el consumo si la IA falla, para no cobrarle al usuario un error ajeno. */
  { ok: true; devolver: () => Promise<void> } | { ok: false; motivo: "sin_verificar" | "agotada" };

/** Descuenta un uso de IA de la cuota mensual del usuario (análisis y preguntas del chat comparten cuota). */
export async function consumirCuota(supabase: SupabaseClient, usuarioId: string): Promise<ResultadoConsumo> {
  const { data: uso, error } = await supabase.rpc("consumir_cuota_ia", { limite: cuotaMensual() });
  if (error) {
    console.error("Error al consumir cuota de IA:", error.message);
    return { ok: false, motivo: "sin_verificar" };
  }
  if (uso === -1) return { ok: false, motivo: "agotada" };
  return {
    ok: true,
    async devolver() {
      const { error: e } = (await supabaseAdmin()?.rpc("devolver_cuota_ia", { uid: usuarioId })) ?? {};
      if (e) console.error("No se pudo devolver la cuota de IA:", e.message);
    },
  };
}
