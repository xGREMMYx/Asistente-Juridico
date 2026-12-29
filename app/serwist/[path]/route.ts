import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Revisión de las páginas precacheadas: el commit actual (o un valor por build).
const revision =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

/** Rutas estáticas que deben funcionar sin conexión. */
const RUTAS = [
  "/",
  "/dashboard",
  "/causas",
  "/causas/nueva",
  "/causa",
  "/actividad",
  "/analizar",
  "/redactar",
  "/legislacion",
  "/procedimientos",
  "/jurisprudencia",
  "/offline",
];

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "app/sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: RUTAS.map((url) => ({ url, revision })),
});
