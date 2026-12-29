// Module q (B55, PR 5): the workers of the recipes as the program runs them.
//   q.126 the worker's own file, bundled as for the program and run in a thread without a window, a document or a
//         localStorage: it loads, and gives the recipes that are computed here

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont } from "../model";
import { recipeRunner } from "./client";
import { fontRecipes } from "./fontRecipes";
import { recipeInput } from "./input";
import type { Answer } from "./recipe.worker";

(async () => {
  await wireAppEngine();
  const ui = process.cwd();
  const { build } = createRequire(path.join(ui, "package.json"))("esbuild") as { build: (o: object) => Promise<{ outputFiles: { text: string }[]; metafile: { inputs: object } }> };
  const { outputFiles, metafile } = await build({ entryPoints: [path.join(ui, "src/nova/font-creator/recipe/recipe.worker.ts")], bundle: true, write: false, metafile: true, platform: "browser", format: "cjs", logLevel: "silent", define: { "import.meta.url": JSON.stringify("http://app/x.js") } });
  const count = Object.keys(metafile.inputs).length;
  check(count < 150, `q.126 the worker carries no window with it (${count} modules)`);
  const wasm = readFileSync(path.join(ui, "src/wasm/pkg/filum_wasm_bg.wasm"));
  // what a worker of the browser has, and nothing more
  const around = `
    const { parentPort, workerData } = require("node:worker_threads");
    for (const k of ["window", "document", "localStorage", "sessionStorage", "navigator", "process"]) Object.defineProperty(globalThis, k, { value: undefined, configurable: true });
    globalThis.self = globalThis;
    // (a worker may open others: the program's engine opens its own, that the recipes never ask)
    globalThis.Worker = class { postMessage() {} terminate() {} };
    globalThis.fetch = async () => new Response(workerData, { headers: { "content-type": "application/wasm" } });
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    parentPort.on("message", (data) => globalThis.onmessage({ data }));
    (function (require, module, exports) {`;
  const open = () => {
    const w = new Worker(`${around}${outputFiles[0].text}\n})(undefined, { exports: {} }, {});`, { eval: true, workerData: wasm });
    const port = { onmessage: null as ((e: MessageEvent<Answer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null, postMessage: (m: unknown) => w.postMessage(m), terminate: () => void w.terminate() };
    w.on("message", (data) => port.onmessage?.({ data } as MessageEvent<Answer>));
    w.on("error", (e) => port.onerror?.({ message: String(e) } as ErrorEvent));
    return port;
  };
  const f = newFont();
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  f.glyphs = {
    H: { ...emptyGlyph(), objects: [satin("a", 1, 0, 1, -15, 2), satin("b", 1, -7, 8, -7, 1.5), satin("c", 8, 0, 8, -15, 2)] },
    L: { ...emptyGlyph(), objects: [satin("stem", 1, -15, 1, 0, 2), satin("foot", 1, -1, 7, -1, 2)] },
  };
  const input = recipeInput(f);
  const [got, want] = [await recipeRunner(open, () => 3)(input, {}, new AbortController().signal, () => {}).catch(String), await fontRecipes(input, optimizerEngine())];
  check(typeof got === "object" && JSON.stringify(got.steps) === JSON.stringify(want.steps) && Object.keys(want.steps).length > 0, `q.126 …and gives the same recipes (${typeof got === "string" ? got : Object.keys(got.steps).join("")})`);
  done("the recipes' worker");
})();
