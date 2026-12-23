// Operazioni fra forme, the whole design after «Ottimizza disegno» (rev 2288): the parts apart an operation leaves are
// objects of their own, joined by Ottimizza's normal rules (a passage hidden under an object sewn later, rev 2090; a
// trim otherwise, rev 2224); no jump, no passage over the sewing. Measured as «Ottimizza disegno» judges a design
// (planMeasure on the engine's real plan), after the «fratello minore» on the groups as in the app.
//   o.1 a fill cut in two by A, A sewn after B / before B;
//   o.2 a running stitch cut in two, A after / before;
//   o.3 a satin cut in two (two groups), A after / before;
//   o.4 the tribal «sua» bitten on its outline: no worse than the same design without the operation.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync, StitchEngine, visitStarts } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { setLanguage } from "../core/i18n";
import { runCommandAsync } from "../core/commands";
import { setConfirmWholeOpener } from "../core/confirmWhole";
import { stradaAAnswer, type StradaAEngine } from "../optimizer/stradaAEngine";
import { install } from "../optimizer/install";
import { designOptimized } from "../optimizer/deoptimize";
import "./texts";
import { shapeOp } from "./forme";
import { brotherDoc, groupMeasure } from "./fratello";
import { applySplit, type Line } from "./split";
import tribal from "./tribal.json";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];
// rev 2326 point c: the engine's visitStarts next to its methods, as the app's worker (stradaA.worker.ts)
const eng = Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts });
// «Ottimizza disegno» runs in a worker: here its own function on Node's engine (as comandiA.test.ts)
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object }) {
    setTimeout(() => this.onmessage?.({ data: stradaAAnswer(eng, data) }), 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
useStore.setState({ toast: () => undefined } as never);
setConfirmWholeOpener(async () => "confirmed");
install();

const st = () => useStore.getState();
const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const sq = (x: number, y: number, w: number, h = w) =>
  ring([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true };
const obj = (id: string, paths: SubPath[], stitch: object): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: stitch as DesignObject["stitch"], trimAfter: false, stopAfter: false });
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
const bar = () => obj("A", [sq(18, -5, 6, 40)], FILL);

/**
 * The operation (none: an empty selection), the brother on every group (as fratelloWatch), «Ottimizza disegno» (a
 * design with the brother's route counts as optimized: «De-ottimizza» first, as the app asks); the whole design measured.
 */
async function measured(doc: StitchDocument, selection: string[]): Promise<{ trims: number; jumps: number; over: number; objects: number }> {
  useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [] } as never);
  if (selection.length) await shapeOp("minusFront");
  let d = st().doc;
  for (const g of d.nova?.splitGroups ?? []) d = brotherDoc(d, g.id, eng) ?? d;
  st().setDoc(d);
  // a group with the brother's route counts as optimized already: «De-ottimizza» first, as the app asks
  if (designOptimized(d)) await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  d = st().doc;
  const m = groupMeasure(d, d.objects, eng);
  return { trims: m.trims, jumps: m.jumps, over: m.pieces, objects: d.objects.length };
}
const text = (m: { trims: number; jumps: number; over: number }) => `tagli ${m.trims}, salti ${m.jumps}, sopra ${m.over}`;

async function main(): Promise<void> {
  const fillB = () => obj("F", [sq(0, 0, 40, 30)], FILL);
  const runB = () => obj("R", [{ closed: false, nodes: [{ p: [0, 15] }, { p: [40, 15] }] }], { type: "running", length: 2.5, repeats: 1 });
  const satB = () => obj("S", [{ closed: false, nodes: [{ p: [0, 10] }, { p: [40, 10] }] }, { closed: false, nodes: [{ p: [0, 16] }, { p: [40, 16] }] }], { type: "satin", density: 0.4, underlay: true });
  for (const [k, name, b] of [
    ["o.1", "fill", fillB],
    ["o.2", "running stitch", runB],
    ["o.3", "satin", satB],
  ] as const) {
    // A sewn after B: the two parts joined by a passage hidden under A (rev 2090), Ottimizza's work (r): measured and
    // reported; here no jump and no passage over
    const after = await measured(docOf([b(), bar()]), ["A", b().id]);
    check(after.jumps === 0 && after.over === 0, `${k} ${name} cut in two, A sewn after: ${text(after)}`);
    // A sewn before B: a trim between the parts (rev 2224), no jump, no passage over
    const before = await measured(docOf([bar(), b()]), ["A", b().id]);
    check(before.jumps === 0 && before.over === 0, `${k} ${name} cut in two, A sewn before: ${text(before)}`);
  }
  // o.4 the tribal bitten on its outline (one part: one group, as before)
  const T = tribal as unknown as { paths: DesignObject["paths"]; sua: { cuts: Line[]; directions: Line[] } };
  const tri = applySplit(docOf([obj("tri", T.paths, FILL)]), { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions });
  const p0 = T.paths[0].nodes[0].p;
  const A = obj("A", [sq(p0[0] - 1, p0[1] - 1, 2)], FILL);
  const t = await measured({ ...tri, objects: [...tri.objects, A] }, ["A", ...tri.objects.map((o) => o.id)]);
  // the reference: the same design with A and no operation, through the same steps (Ottimizza's passages over on the
  // tribal are its own: 6 with or without the bite)
  const ref = await measured({ ...tri, objects: [...tri.objects, A] }, []);
  check(t.jumps === 0 && t.over <= ref.over && t.trims <= ref.trims, `o.4 the tribal bitten by A, the whole design: ${text(t)} (without the operation: ${text(ref)})`);
  done("forme — the whole design after Ottimizza");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
