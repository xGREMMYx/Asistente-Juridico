// Genera los PNG de la PWA a partir de public/icons/icono.svg.
// Uso: node scripts/generar-iconos.mjs
import sharp from "sharp";
import { readFile } from "node:fs/promises";

const svg = await readFile(new URL("../public/icons/icono.svg", import.meta.url));
const salida = (n) => new URL(`../public/icons/${n}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const MARINO = { r: 0x17, g: 0x26, b: 0x3e, alpha: 1 };

for (const [nombre, tam] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  await sharp(svg).resize(tam, tam).png().toFile(salida(nombre));
}

// Maskable: el dibujo ocupa el 70 % central (zona segura) sobre fondo marino.
const interior = await sharp(svg).resize(358, 358).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: MARINO } })
  .composite([{ input: interior, gravity: "center" }])
  .png()
  .toFile(salida("icon-maskable-512.png"));

console.log("Íconos generados en public/icons/");
