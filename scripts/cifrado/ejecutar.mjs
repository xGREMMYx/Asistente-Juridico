// Ejecuta un script de mantenimiento escrito en TypeScript (usa el mismo código que la app).
// Uso: node scripts/cifrado/ejecutar.mjs <cifrar-existentes|reenvolver-claves|cargar-documentos> [opciones]
// Lee .env.local y .env; las variables ya definidas en el entorno tienen prioridad.
import { build } from "esbuild";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPTS = {
  "cifrar-existentes": "cifrado/cifrar-existentes.ts",
  "reenvolver-claves": "cifrado/reenvolver-claves.ts",
  "cargar-documentos": "documentos/cargar.ts",
};
const nombre = process.argv[2];

if (!Object.hasOwn(SCRIPTS, nombre ?? "")) {
  console.error(`Uso: node scripts/cifrado/ejecutar.mjs <${Object.keys(SCRIPTS).join("|")}> [opciones]`);
  process.exit(1);
}

for (const archivo of [".env.local", ".env"]) {
  const ruta = path.join(raiz, archivo);
  if (existsSync(ruta)) process.loadEnvFile(ruta);
}

// Dentro de node_modules para que las dependencias externas se resuelvan desde el proyecto.
const salida = path.join(raiz, "node_modules", ".cache", "lex-scripts", `${nombre}.mjs`);
await build({
  entryPoints: [path.join(raiz, "scripts", SCRIPTS[nombre])],
  outfile: salida,
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  tsconfig: path.join(raiz, "tsconfig.json"),
  logLevel: "warning",
});

const { principal } = await import(pathToFileURL(salida).href);
try {
  await principal(process.argv.slice(3));
} catch (e) {
  console.error(`\n✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
