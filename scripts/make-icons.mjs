// Rasterize scripts/icon.svg into the PWA icons.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const buddy = readFileSync(join(root, "scripts/buddy-art/icon.png")).toString("base64");
const svg = readFileSync(join(root, "scripts/icon.svg"), "utf8").replace("buddy-art/icon.png\"", `data:image/png;base64,${buddy}"`);
// Maskable icons need the art inside the inner 80% safe zone.
const maskable = svg.replace('transform="translate(12 -34) scale(.75)"', 'transform="translate(48 16) scale(.62)"');
const out = join(root, "public/icons");
mkdirSync(out, { recursive: true });

const raster = (src, size) => new Resvg(src, { fitTo: { mode: "width", value: size } }).render().asPng();
const wrap = (png, size) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}"><image width="${size}" height="${size}" xlink:href="data:image/png;base64,${png.toString("base64")}"/></svg>`;
const render = (src, size, file) => {
  // Shrink in halves: one big step leaves jagged edges on the photo-like art.
  let at = size;
  while (at < 512) at *= 2;
  let png = raster(src, at);
  while (at > size) {
    const next = at / 2;
    png = raster(wrap(png, next), next);
    at = next;
  }
  writeFileSync(join(out, file), png);
};
render(svg, 512, "icon-512.png");
render(svg, 192, "icon-192.png");
render(svg, 180, "apple-touch-icon.png");
render(svg, 64, "favicon.png");
render(maskable, 512, "icon-maskable-512.png");
console.log("icons written to public/icons");
