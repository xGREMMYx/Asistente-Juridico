import { z } from "zod";
import { MATERIAS, type Materia } from "@/lib/types";

export const MIN_HECHOS = 15;
export const MAX_HECHOS = 4000;

export const SolicitudAnalisis = z.object({
  materia: z.enum(MATERIAS as [Materia, ...Materia[]]),
  hechos: z.string().trim().min(MIN_HECHOS).max(MAX_HECHOS),
});

export type SolicitudAnalisis = z.infer<typeof SolicitudAnalisis>;
