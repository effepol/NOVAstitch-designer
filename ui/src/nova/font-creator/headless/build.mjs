// Module k: the bundle of «novastitch font crea» for the command line (crates/cli, module 0).
//
//   node ui/src/nova/font-creator/headless/build.mjs [--out <folder>]     (default: target/font-crea)
//
// Writes <out>/font-crea.cjs (the Font Creator's code and what it uses, one file for Node ≥ 20) and
// <out>/filum_wasm_bg.wasm (the stitch engine, beside it: font-crea.cjs looks for it there). The engine
// must be built first (npm run wasm). Then: node <out>/font-crea.cjs --sorgente … --uscita …
import { build } from "esbuild";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ui = path.resolve(here, "../../../..");
const root = path.resolve(ui, "..");
const i = process.argv.indexOf("--out");
const out = path.resolve(i >= 0 ? process.argv[i + 1] : path.join(root, "target", "font-crea"));
const wasm = path.join(ui, "src", "wasm", "pkg", "filum_wasm_bg.wasm");
if (!existsSync(wasm)) {
  console.error(`${wasm}: missing; build the engine first (npm run wasm)`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });
await build({
  entryPoints: [path.join(here, "main.ts")],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  outfile: path.join(out, "font-crea.cjs"),
  logLevel: "error",
  // the app's engine client builds its worker's URL from import.meta.url when the store loads
  define: { "import.meta.url": JSON.stringify("file:///") },
});
copyFileSync(wasm, path.join(out, "filum_wasm_bg.wasm"));
console.log(`font crea: ${path.join(out, "font-crea.cjs")} + filum_wasm_bg.wasm`);
