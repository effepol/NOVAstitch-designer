// Module m, part 2 — tests m.20 and m.21 (contract, «m parte 2», decisions of
// 01/12; since the rails rule of 02/12 on the «a» cut along its stem's flank).
// When a piece is joined to the side of another and, with the chosen start and
// end, a link would cross a satin already sewn (the «a» ending on its belly),
// since the branches (the human decision-maker, 04/12) the program parts the column at the
// joint by itself, with the T it offered in grey before; the T is not one of the
// group's lines. Covered: under a satin sewn after, or along the last stitch of
// the satin sewn just before (c); stretches under 0.3 mm do not count. A T drawn
// by hand stays on its base when the base moves, and is grey when the base is gone (m.21).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { activateDrawingTool, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { lineStatus, planSplit, splitWarnings } from "./split";
import { groupOffers } from "./group";
import { A3_CUTS, A3_HOLE, A3_OUT, shape } from "./fixtures";

// the «a» of the rails rule (02/12): its counter reaches the stem, one cut along the stem's flank
const letterA = () => shape("a", [A3_OUT, A3_HOLE]);
const A_CUTS = A3_CUTS;
import { splitLines } from "./tools";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const JUMP = 1;
const TRIM = 2;
const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("en");
const off = installSatinTools();

const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, t] = [poly[i], poly[j]];
    if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...o.paths[1].nodes.map((n) => n.p).reverse()];
const distTo = (poly: Vec2[], q: Vec2) => {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
    best = Math.min(best, Math.hypot(a[0] + e[0] * t - q[0], a[1] + e[1] * t - q[1]));
  }
  return best;
};
const inPiece = (o: DesignObject, q: Vec2) => insidePoly(outline(o), q) || distTo(outline(o), q) <= 0.05;
/** The last stitch of a satin: its last rung (the first when sewn backwards). */
function lastStitch(o: DesignObject | undefined): [Vec2, Vec2] | null {
  if (!o || o.stitch.type !== "satin") return null;
  const k = (o.stitch as { reverse?: boolean }).reverse ? 0 : o.paths[0].nodes.length - 1;
  return [o.paths[0].nodes[k].p, o.paths[1].nodes[k].p];
}
/** Length (mm) of links neither under a piece sewn after them nor along the last stitch of the satin just before. */
function uncovered(d: StitchDocument): number {
  let mm = 0;
  d.objects.forEach((o, k) => {
    if (o.stitch.type !== "running") return;
    const later = d.objects.slice(k + 1).filter((x) => x.stitch.type === "satin");
    const last = lastStitch(d.objects[k - 1]);
    const pts = o.paths[0].nodes.map((n) => n.p);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05));
      for (let j = 0; j < n; j++) {
        const q: Vec2 = [a[0] + ((b[0] - a[0]) * (j + 0.5)) / n, a[1] + ((b[1] - a[1]) * (j + 0.5)) / n];
        if (!later.some((x) => inPiece(x, q)) && !(last && distTo([last[0], last[1]], q) <= 0.1)) mm += Math.hypot(b[0] - a[0], b[1] - a[1]) / n;
      }
    }
  });
  return mm;
}
function commands(d: StitchDocument): { jumps: number; trims: number } {
  const p = engine.plan(JSON.stringify(d)) as Plan;
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (JUMP | TRIM | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (JUMP | TRIM)) first++;
  let jumps = 0;
  let trims = 0;
  for (let i = first; i < n; i++) {
    if (p.flags[i] & TRIM) trims++;
    if (p.flags[i] & JUMP && !(p.flags[i - 1] & JUMP)) jumps++;
  }
  return { jumps, trims };
}
const start = (objects: DesignObject[]) => {
  s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects });
  s().set({ toasts: [] } as never);
};

// --- m.20: the «a» ending on its belly ------------------------------------------------
// Since the branches (the human decision-maker, 04/12) the program parts the stem at the joint by itself:
// nothing left uncovered, nothing offered, and the T is not one of the group's lines.
const S: Vec2 = [9, 0.5];
const E: Vec2 = [3, 3.5];
const docA = (): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "R", color: "#c00", brand: "", code: "" }], objects: [letterA()] });
const plan = planSplit(docA(), { id: "a", cuts: A_CUTS, directions: [], start: S, end: E })!;
check(uncovered(plan.doc) < 0.3 && plan.uncovered === 0 && plan.proposals.length === 0, `m.20: the «a» ending on its belly: every link under a satin sewn after or along the last stitch of the satin just sewn (${uncovered(plan.doc).toFixed(2)} mm left), nothing offered`);
check(!splitWarnings(plan, "studio").includes("m.split.uncovered"), "m.20: …and no warning");
// (and the belly cut at E, which lies in its middle: the human decision-maker, 04/12)
check(plan.parts === 4, `m.20: the stem parted at the joint, the belly at E (${plan.parts} columns)`);
check(groups(plan.doc)[0].cuts.length === A_CUTS.length, "m.20: the program's T is not one of the group's lines");
const c = commands(plan.doc);
check(c.jumps === 0 && c.trims === 0, `m.20: …no trim and no jump (${c.jumps} jumps, ${c.trims} trims)`);
const onSeg = (q: Vec2, c: [Vec2, Vec2]) => distTo([c[0], c[1]], q) < 1e-5;
// a T drawn by hand across the stem, onto the cut towards the belly (for m.21)
const prop: [Vec2, Vec2] = [
  [10, 1.5],
  [8, 1.5],
];

// on the canvas: the tool shows only the user's lines
start([letterA()]);
runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: S, end: E });
const g = groups()[0];
check(groupOffers(doc(), g).proposals.length === 0 && groupOffers(doc(), g).uncovered === 0, "m.20: the tool and the panel have nothing to warn of or offer");
s().select([g.pieceIds[0]]);
s().setTool("m.split" as never);
activateDrawingTool("select");
activateDrawingTool("m.split");
const ev = (kind: ToolPointerEvent["kind"], p: Vec2): ToolPointerEvent => ({ kind, p, button: 0, shift: false, alt: false, ctrl: false, scale: 10 });
toolPointer("m.split", ev("move", [20, 20]));
check(splitLines().length === A_CUTS.length, "m.20: the group shows its own lines only");
activateDrawingTool("select");

// --- m.21: the T stays on its base when the base moves; grey when the base is gone -----
start([letterA()]);
runCommand("m.split.apply", { id: "a", cuts: [...A_CUTS, prop], directions: [], start: S, end: E });
s().select([groups()[0].pieceIds[0]]);
activateDrawingTool("select");
activateDrawingTool("m.split");
toolPointer("m.split", ev("move", [20, 20]));
check(splitLines().length === 2, "m.21: the group shows its cut and the T");
// drag the base's upper end (the cut along the stem's flank) a little up the flank
const base = A_CUTS[0];
toolPointer("m.split", ev("down", base[1]));
toolPointer("m.split", ev("move", [7.9, 7.5]));
toolPointer("m.split", ev("up", [7.9, 7.5]));
const gl = groups()[0];
const movedBase = gl.cuts[0];
const tee = gl.cuts[1];
check(JSON.stringify(movedBase) !== JSON.stringify(base), "m.21: the base cut moved");
check(onSeg(tee[1], movedBase), `m.21: the T's end slid along with it, still on its base (${tee[1].map((x) => x.toFixed(3)).join(",")})`);
check(lineStatus(gl.source, { cuts: gl.cuts, directions: [] }).cuts[1], "m.21: the T still counts");
activateDrawingTool("select");
// the base gone: the T is grey and changes nothing
const withoutBase = [gl.cuts[1]];
check(!lineStatus(gl.source, { cuts: withoutBase, directions: [] }).cuts[0], "m.21: without its base the T is grey");
const p1 = planSplit({ ...emptyDoc(), threads: [{ id: "T1", name: "R", color: "#c00", brand: "", code: "" }], objects: [letterA()] }, { id: "a", cuts: withoutBase, directions: [], start: S, end: E })!;
const p2 = planSplit({ ...emptyDoc(), threads: [{ id: "T1", name: "R", color: "#c00", brand: "", code: "" }], objects: [letterA()] }, { id: "a", cuts: [], directions: [], start: S, end: E })!;
const sat = (d: StitchDocument) => JSON.stringify(d.objects.filter((o) => o.stitch.type === "satin").map((o) => o.paths));
check(sat(p1.doc) === sat(p2.doc), "m.21: …and changes nothing (the same pieces as without it)");
// a base that becomes grey (moved out of the shape) greys the T too
const greyBase: [Vec2, Vec2] = [
  [11, 1],
  [11, 5],
];
check(!lineStatus(gl.source, { cuts: [greyBase, gl.cuts[1]], directions: [] }).cuts[1], "m.21: with its base grey, the T is grey too");

off();
done("module m — uncovered stretch");
