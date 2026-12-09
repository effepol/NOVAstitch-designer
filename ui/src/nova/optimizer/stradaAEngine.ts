// Module r: strada A with the engine at hand (sync calls), as the bench runs it: the engine's centre of each column
// (satinCentre) and the engine's plan of each candidate (planOf, measured with b's metro). Used by r's worker in the
// program (stradaA.worker.ts) and by Node (tests, the bench script): the same function, the same result.

import type { PlanData, StitchDocument } from "../../types";
import type { EngineCentre } from "./postman";
import { optimizeDesignA, type DesignA, type StradaAParams } from "./stradaA";
import { measurePlan } from "./planMeasure";

/** The engine's calls strada A needs (wasm StitchEngine). */
export interface StradaAEngine {
  plan(docJson: string): unknown;
  satinCentre?(docJson: string, id: string): unknown;
}

/** The engine's plan of a design, as the app's worker reads it. */
export function planWith(eng: StradaAEngine, doc: StitchDocument): PlanData {
  const r = eng.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array; meta: string };
  const meta = JSON.parse(r.meta);
  return { coords: r.coords, flags: r.flags, objects: r.objects, threads: meta.threads, stats: meta.stats, basting: meta.basting ?? null, links: meta.links ?? [] };
}

/** «Ottimizza disegno» on strada A with the engine: rows of the engine and up to 12 candidates checked on the real plan. */
export function optimizeDesignAWith(eng: StradaAEngine, doc: StitchDocument, p: StradaAParams = {}): DesignA {
  const centreOf =
    typeof eng.satinCentre === "function"
      ? (docJson: string, id: string) => {
          const r = eng.satinCentre!(docJson, id);
          return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre);
        }
      : undefined;
  return optimizeDesignA(doc, { ...p, centreOf, planOf: (d) => planWith(eng, d) });
}

/** What r's worker answers to { doc, params }: the design on strada A and the report, with before and after on the
 *  engine's plan measured with b's metro (for the message). The same in the worker and in Node's tests. */
export function stradaAAnswer(eng: StradaAEngine, data: { doc: StitchDocument; params?: StradaAParams }) {
  const a = optimizeDesignAWith(eng, data.doc, data.params ?? {});
  const num = (d: StitchDocument) => { const m = measurePlan(d.objects, planWith(eng, d)); return { trims: m.trims, jumps: m.jumps.length, sight: m.sight }; };
  return {
    ok: true as const,
    doc: a.doc,
    report: {
      before: num(data.doc), after: num(a.doc), ms: a.ms, engineCalls: a.engineCalls, corners: a.corners, outside: a.outside,
      threads: a.threads.map((t) => ({ thread: t.thread, tot: t.tot, timing: t.timing })),
    },
  };
}
