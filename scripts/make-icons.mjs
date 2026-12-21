// Rasterize scripts/icon.svg into the PWA icons.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(join(root, "scripts/icon.svg"), "utf8");
// Maskable icons need the art inside the inner 80% safe zone.
const maskable = svg.replace('transform="translate(76 96) scale(2.9)"', 'transform="translate(116 126) scale(2.3)"');
const out = join(root, "public/icons");
mkdirSync(out, { recursive: true });

const render = (src, size, file) => {
  const png = new Resvg(src, { fitTo: { mode: "width", value: size } }).render().asPng();
  writeFileSync(join(out, file), png);
};
render(svg, 512, "icon-512.png");
render(svg, 192, "icon-192.png");
render(svg, 180, "apple-touch-icon.png");
render(svg, 64, "favicon.png");
render(maskable, 512, "icon-maskable-512.png");
console.log("icons written to public/icons");
