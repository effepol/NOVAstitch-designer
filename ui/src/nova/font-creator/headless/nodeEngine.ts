// Module k: the stitch engine (WebAssembly) called directly, outside the app's worker: the
// headless «font crea» (module t) and module k's tests. The same engine the app runs.

import { initSync, exportSvg, importEmbroidery, importSvg, StitchEngine } from "../../../wasm/pkg/filum_wasm";
import type { PlanData, StitchDocument } from "../../../types";
import type { FontEngine } from "../engine";

export interface NodeEngine {
  engine: FontEngine;
  planOf(doc: StitchDocument): PlanData;
  planner: StitchEngine;
}

/** The engine from the bytes of filum_wasm_bg.wasm. */
export function nodeEngine(wasm: Uint8Array): NodeEngine {
  initSync({ module: wasm });
  const planner = new StitchEngine();
  const planOf = (doc: StitchDocument): PlanData => {
    const r = planner.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array; meta: string };
    const meta = JSON.parse(r.meta);
    return { coords: r.coords, flags: r.flags, objects: r.objects, threads: meta.threads, stats: meta.stats, basting: meta.basting ?? null, links: meta.links ?? [] };
  };
  const engine: FontEngine = {
    exportSvg: async (doc) => exportSvg(JSON.stringify(doc)),
    importSvg: async (text) => JSON.parse(importSvg(text)),
    importEmbroidery: async (bytes, name) => JSON.parse(importEmbroidery(bytes, name)),
    plan: async (doc) => planOf(doc),
    export: async (doc, format) => planner.export(JSON.stringify(doc), format, "{}"),
  };
  return { engine, planOf, planner };
}
