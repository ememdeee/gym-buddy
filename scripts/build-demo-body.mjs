// Turn the anatomy in scripts/demo-body/ into the small mesh file the movement demos use.
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", configFile: false, optimizeDeps: { noDiscovery: true } });
const { buildBody } = await server.ssrLoadModule("/scripts/demo-body/build.ts");
const { data, info } = buildBody();
writeFileSync("src/demos/body.bin", data);
console.log("src/demos/body.bin", data.length, "bytes, gzip", gzipSync(data).length, info);
await server.close();
