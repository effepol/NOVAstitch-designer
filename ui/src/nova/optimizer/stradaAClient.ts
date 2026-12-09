// Module r: strada A in its own worker (stradaA.worker.ts), for the program: the design and the report come back
// when it is done; the worker is ended after each run (a second run starts a new one).

import type { StitchDocument } from "../../types";
import type { StradaAParams } from "./stradaA";
import { t } from "./texts";

export interface StradaAReport {
  /** On the engine's plan, measured with b's metro. */
  before: { trims: number; jumps: number; sight: number };
  after: { trims: number; jumps: number; sight: number };
  ms: number;
  engineCalls: number;
  corners: { used: string[]; banned: string[]; checks: number };
  outside: Record<string, { n: number; ms: number }>;
  threads: { thread: string; tot: Record<string, number>; timing: Record<string, number> }[];
}

/** The whole design on strada A, off the main thread, with the engine's rows and the candidates on the real plan.
 *  NOVAstitch (module 0, rev 1971): `signal` aborted (Stop in the progress window) ends the worker at once. */
export function optimizeDesignAInWorker(doc: StitchDocument, params: StradaAParams = {}, signal?: AbortSignal): Promise<{ doc: StitchDocument; report: StradaAReport }> {
  const w = new Worker(new URL("./stradaA.worker.ts", import.meta.url), { type: "module" });
  return new Promise<{ doc: StitchDocument; report: StradaAReport }>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("stopped", "AbortError"));
    signal?.addEventListener("abort", () => reject(new DOMException("stopped", "AbortError")), { once: true });
    w.onmessage = (e: MessageEvent<{ ok: true; doc: StitchDocument; report: StradaAReport } | { ok: false; error: string }>) => {
      const m = e.data;
      if (m.ok) resolve({ doc: m.doc, report: m.report });
      else reject(new Error(m.error));
    };
    w.onerror = (e) => reject(new Error(e.message || "strada A: the worker stopped"));
    w.postMessage({ doc, params });
  }).finally(() => w.terminate());
}

const mm = (x: number) => (Math.round(x * 10) / 10).toLocaleString();

/** The message after «Ottimizza disegno»: before → after on the engine's plan. */
export function stradaAText(r: StradaAReport): string {
  return t("r.done", {
    beforeTrims: r.before.trims,
    afterTrims: r.after.trims,
    beforeJumps: r.before.jumps,
    afterJumps: r.after.jumps,
    beforeSight: mm(r.before.sight),
    afterSight: mm(r.after.sight),
  });
}
