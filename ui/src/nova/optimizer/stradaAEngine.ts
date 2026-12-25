// Module r: strada A with the engine at hand (sync calls), as the bench runs it: the engine's centre of each column
// (satinCentre) and the engine's plan of each candidate (planOf, measured with b's metro). Used by r's worker in the
// program (stradaA.worker.ts) and by Node (tests, the bench script): the same function, the same result.

import type { PlanData, StitchDocument, Vec2 } from "../../types";
import type { EngineCentre } from "./postman";
import { optimizeDesignA, PROGRESS_SPAN, type DesignA, type ObjectTrims, type StradaAParams, type VisitStarts } from "./stradaA";
import { buried, buriedByColour, measurePlan, unsewn } from "./planMeasure";
import { netSide, neverWorse, type NetVerdict } from "./maiPeggio";
import { contradiction, inOrder } from "./vincoli";
import { machineOf, overMaxOf } from "./doc";
import { withRecordA } from "./deoptimize";
import { techReportOf } from "./techReportOf";
import { fromRecipe, withGroupRecords } from "./ricetta";
import { withoutRecipe } from "../font-creator/recipe/without";

/** The engine's calls strada A needs (wasm StitchEngine). */
export interface StradaAEngine {
  plan(docJson: string): unknown;
  satinCentre?(docJson: string, id: string): unknown;
  /** Rev 2326 point c (module 0): where a visit begins and ends, as it is and turned. */
  visitStarts?(docJson: string, id: string, exit?: number[], entry?: number[]): unknown;
  /** Rev 2443 (module 0): an object's ends and the trims inside it, for the thread arriving at `entry`. */
  objectTrims?(docJson: string, id: string, entry?: number[]): string;
}

/** The engine's visitStarts as the judge reads it (points [x, y]); absent from an older engine: undefined. */
export function visitStartsWith(eng: StradaAEngine): ((docJson: string, id: string, exit?: Vec2, entry?: Vec2) => VisitStarts | null) | undefined {
  if (typeof eng.visitStarts !== "function") return undefined;
  return (docJson, id, exit, entry) => {
    const r = eng.visitStarts!(docJson, id, exit, entry);
    const v = (typeof r === "string" ? JSON.parse(r) : r) as VisitStarts | null;
    return v ?? null;
  };
}

/** The engine's plan of a design, as the app's worker reads it. */
export function planWith(eng: StradaAEngine, doc: StitchDocument): PlanData {
  const r = eng.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array; meta: string };
  const meta = JSON.parse(r.meta);
  return { coords: r.coords, flags: r.flags, objects: r.objects, threads: meta.threads, stats: meta.stats, basting: meta.basting ?? null, links: meta.links ?? [] };
}

/** The engine's calls as optimizeDesignA takes them, all of them (board B67): the columns' centres, where a visit begins
 *  and ends, the plan. */
export const engineCalls = (eng: StradaAEngine) => ({
  centreOf: typeof eng.satinCentre === "function"
    ? (docJson: string, id: string) => {
        const r = eng.satinCentre!(docJson, id);
        return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre);
      }
    : undefined,
  visitStartsOf: visitStartsWith(eng),
  objectTrimsOf: typeof eng.objectTrims === "function" ? (docJson: string, id: string, entry?: Vec2) => JSON.parse(eng.objectTrims!(docJson, id, entry)) as ObjectTrims | null : undefined,
  planOf: (d: StitchDocument): PlanData => planWith(eng, d),
});

/** «Ottimizza disegno» on strada A with the engine: rows of the engine and up to 12 candidates checked on the real plan. */
export function optimizeDesignAWith(eng: StradaAEngine, doc: StitchDocument, p: StradaAParams = {}): DesignA {
  return optimizeDesignA(doc, { ...p, ...engineCalls(eng) });
}

/** The objects without what a font's recipe wrote on them (nova.letterPiece): sewn again by the route, it no longer holds
 *  (a letter that could not be told goes in with it; the route's visits and passages are copies of its pieces). */
export const withoutLetterPieces = (doc: StitchDocument): StitchDocument =>
  doc.objects.some((o) => o.nova?.letterPiece)
    ? { ...doc, objects: doc.objects.map((o) => {
        if (!o.nova?.letterPiece) return o;
        const { nova, ...rest } = o, { letterPiece: _, ...kept } = nova;
        void _;
        return Object.keys(kept).length ? { ...rest, nova: kept } : rest;
      }) }
    : doc;

/** What r's worker answers to { doc, params }: strada A's design and the report, with before and after on the engine's
 *  plan measured with b's metro, and the verdict of «mai peggio di oggi» (rev 1970, maiPeggio.ts): `keep` says which
 *  design stays; `doc` is strada A's design with its record. The same in the worker and in Node. */
export function stradaAAnswer(eng: StradaAEngine, data: { doc: StitchDocument; params?: StradaAParams }) {
  // rev 2251 (strada R): the groups made by the «fratello minore» go in as their columns, made again from the recipe;
  // the net still compares with the design as it is, the check of the sewing with those columns (per group, not by id)
  // Rev 2523 (board B104, with module q): letters sewn by their font's recipe go in as the font alone sews them, and the
  // net compares with those: the result is the same with and without a recipe. No recipe: the same doc, nothing changes
  const letters = withoutRecipe(data.doc), clean = letters !== data.doc;
  const drawn = fromRecipe(letters);
  // the user's order rules (nova.order, rev 1904; board B81): two against each other, strada A does not start; an order
  // drawn against a rule is put right first
  const no = contradiction(drawn.objects.filter((o) => o.visible !== false));
  if (no) throw new Error(no.message);
  const kept = inOrder(drawn.objects), moved = kept !== drawn.objects;
  const src = moved ? { ...drawn, objects: kept } : drawn;
  const a0 = optimizeDesignAWith(eng, src, data.params ?? {});
  // every group's record names its objects in the result (pieceIds, linkIds): found by m's tools, kept on saving
  const a = { ...a0, doc: withoutLetterPieces(withGroupRecords(a0.doc)) };
  const t0 = Date.now();
  const pb = planWith(eng, data.doc), pa = planWith(eng, a.doc);
  const ps = src === data.doc ? pb : planWith(eng, src);
  // the net judges with the design's own limit (thresholds.overMax), the one the route was made with (rev 1987, 1989)
  const limits = { overMax: data.params?.over ?? overMaxOf(data.doc), sewThrough: data.params?.sewThrough ?? machineOf(data.doc).sewThrough };
  const before = netSide(measurePlan(data.doc.objects, pb, limits)), routed = netSide(measurePlan(a.doc.objects, pa, limits));
  const lost = unsewn({ objects: src.objects, plan: ps }, { objects: a.doc.objects, plan: pa });
  // Contract rev 2186: a column buried under a fill of its thread drawn before it and sewn after it is a red too.
  const under = buried(src.objects, { objects: a.doc.objects, plan: pa });
  // board B82: and an object sewn under another colour that was drawn under it
  const other = buriedByColour(src.objects, { objects: a.doc.objects, plan: pa });
  const reds = [...lost.filter((x) => x.missing).map((x) => x.name), ...[...under, ...other].filter((x) => x.red).map((x) => `${x.name} (sepolta)`)];
  // the design as drawn breaks a rule: the net compares with the same design in the order the rules ask, and that one is
  // applied when the route is no better (never the order drawn)
  // The same for the letters without their recipe
  const pl = !clean || moved ? ps : planWith(eng, letters);
  const fair = moved ? netSide(measurePlan(src.objects, ps, limits)) : clean ? netSide(measurePlan(letters.objects, pl, limits)) : before;
  const net = neverWorse(fair, routed, reds);
  const route = !(moved || clean) || net.keep === "after";
  const verdict: NetVerdict = moved || clean ? { keep: "after", ...(moved ? { order: true as const } : {}), ...(clean ? { letters: true as const } : {}), ...(net.by && route ? { by: net.by } : {}), reds: [] } : net;
  const after = route ? routed : fair, out = route ? a.doc : withGroupRecords(moved ? src : letters);
  const netMs = Date.now() - t0;
  // rev 2209 (with module 0): the last progress of strada A, always, at the end of «check» (0 signals «apply»)
  data.params?.onProgress?.({ phase: "check", done: 1, total: PROGRESS_SPAN.check[1] });
  // the technical report (rev 2018–2019): only what is measured above, in every case
  const tech = techReportOf({ doc: data.doc, params: data.params ?? {}, a: route ? a : { ...a, doc: out }, planBefore: pb, planAfter: route ? pa : pl, before, after, verdict, unsewn: lost, overMax: limits.overMax, netMs });
  return {
    ok: true as const,
    // with strada A's record and the design before (rev 2031), for «De-ottimizza»; the objects as strada A made them
    doc: withRecordA(data.doc, out),
    report: {
      before, after, verdict, overMax: limits.overMax, fillMax: limits.sewThrough, netMs, ms: a.ms, engineCalls: a.engineCalls + 2, corners: a.corners, outside: a.outside,
      threads: a.threads.map((t) => ({ thread: t.thread, tot: t.tot, timing: t.timing })),
      tech,
    },
  };
}
