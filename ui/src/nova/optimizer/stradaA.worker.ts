/// <reference lib="webworker" />
// Module r: strada A off the main thread, with its own engine (the same wasm as the app's worker), so the engine's
// calls it needs are sync: satinCentre for the rows, plan for the candidates (stradaAEngine.ts).
import init, { StitchEngine } from "../../wasm/pkg/filum_wasm.js";
import type { StitchDocument } from "../../types";
import type { StradaAParams } from "./stradaA";
import { optimizeDesignAWith, type StradaAEngine } from "./stradaAEngine";

let eng: StradaAEngine | null = null;
const ready = init().then(() => {
  eng = new StitchEngine() as unknown as StradaAEngine;
});

self.onmessage = async (e: MessageEvent<{ doc: StitchDocument; params: StradaAParams }>) => {
  try {
    await ready;
    const a = optimizeDesignAWith(eng!, e.data.doc, e.data.params);
    self.postMessage({ ok: true, doc: a.doc, report: { ms: a.ms, engineCalls: a.engineCalls, corners: a.corners, outside: a.outside, threads: a.threads.map((t) => ({ thread: t.thread, tot: t.tot, timing: t.timing })) } });
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
