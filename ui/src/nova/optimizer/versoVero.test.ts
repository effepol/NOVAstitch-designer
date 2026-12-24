// Module r (rev 2443, human decision-maker): a trim costs the way the needle really makes, from where the engine ends a
// piece to where it starts the next, each piece in the way it is sewn; the route chooses the way of the pieces with
// their order.
// - vv.1 the case v1-02 of the bench (three columns, two fills, all trims): the way of every piece chosen with the
//   order, in the design's order and in the opposite one;
// - vv.2 a layered 3D piece and a column in the bad order: turned, the trim as short as in the good one;
// - vv.3 a running line of two paths enters the route whole, once, from the end the thread reaches; reached at its other
//   end, its paths turned and in the reverse order; no trim inside it either way;
// - vv.4 a fill that must go back over its own finished rows to be left: the judge counts it as thread over the sewing.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { stradaA } from "./stradaA";

const eng = optimizerEngine();
const make = (id: string, type: string, paths: Vec2[][], closed = false, stitch: object = {}): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { ...defaultStitch(type as "satin"), ...stitch },
     paths: paths.map((l) => ({ closed, nodes: l.map((p) => ({ p })) })) }) as unknown as DesignObject;
const doc = (objects: DesignObject[]): StitchDocument => {
  const e = emptyDoc();
  return { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
};
type Side = { trims: number; pieces: number; cutTravel: number; sight: number };
const run = (d: StitchDocument) => {
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { before: Side; after: Side; verdict: { keep: string } } };
  return { ...a.report, out: a.report.verdict.keep === "before" ? d : a.doc, kept: a.report.verdict.keep === "before" ? a.report.before : a.report.after };
};
const f1 = (v: number) => v.toFixed(2);

// vv.1
const col = (id: string, x: number) => make(id, "satin", [[[x, 20], [x, 80]], [[x + 3, 20], [x + 3, 80]]]);
const fill = (id: string, x: number) => make(id, "fill", [[[x, 20], [x + 25, 20], [x + 25, 80], [x, 80]]], true);
for (const back of [false, true]) {
  const R = [col("C1", 8), fill("F1", 15), fill("F2", 46), col("C2", 76), col("C3", 84)];
  const r = run(doc(back ? R.reverse() : R));
  check(r.after.cutTravel <= 23.05 && r.after.trims === r.before.trims && !r.after.pieces, `vv.1 ${back ? "the opposite order" : "the design's order"}: cut travel ${f1(r.before.cutTravel)} → ${f1(r.after.cutTravel)} mm, trims ${r.after.trims}`);
}

// vv.2
const A = make("A", "satin", [[[42.7, 62.3], [45.9, 62.9], [49.7, 62.6], [54.1, 61.4]], [[42.6, 67.6], [47.2, 68.8], [53.1, 67.5], [58.5, 66.7]]]);
const B = { ...make("B", "satin", [[[36, 53.3], [41, 52.7], [44.5, 50.5], [49.1, 49.6]], [[35.5, 57.5], [41.5, 61.1], [45.9, 60.4], [49.9, 57]]]) } as DesignObject;
(B as { stitch: object }).stitch = { ...B.stitch, type: "layered3d", layers: 2, underlayZigzagSpacing: 3, shrinkPerLayer: 0.6 };
const good = run(doc([B, A])), bad = run(doc([A, B]));
check(Math.abs(good.kept.cutTravel - bad.kept.cutTravel) < 0.05 && bad.kept.cutTravel < bad.before.cutTravel - 5, `vv.2 the 3D piece and the column: ${f1(good.kept.cutTravel)} mm from the good order, ${f1(bad.before.cutTravel)} → ${f1(bad.kept.cutTravel)} from the bad one`);

// vv.3
const P1: Vec2[] = [[32.2, 23], [33.5, 25.2], [34.6, 27.4], [35.6, 29.6]], P2: Vec2[] = [[36.6, 31.8], [37.6, 34], [38.6, 36.2]];
const X = make("X", "running", [P1, P2]);
for (const [name, F, from] of [["the first end", fill("F", 5), P1[0]], ["the last end", make("F", "fill", [[[40.2, 30], [60, 30], [60, 50], [40.2, 50]]], true), P2[2]]] as const) {
  const r = run(doc([F, X])), xs = r.out.objects.filter((o) => o.id === "X"), plan = planWith(eng, r.out), k = r.out.objects.findIndex((o) => o.id === "X");
  let inner = 0, seen = false, cut = false;
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & FLAG.TRIM) cut = seen;
    if (plan.flags[i] & FLAG.COMMANDS || plan.objects[i] !== k) continue;
    if (cut) inner++;
    seen = true; cut = false;
  }
  const s = xs[0]?.start;
  check(xs.length === 1 && xs[0].paths.length === 2 && !!s && Math.hypot(s[0] - from[0], s[1] - from[1]) < 1e-6 && inner === 0, `vv.3 the line of two paths near ${name}: whole, sewn from ${s?.join(", ")}, trims inside ${inner}`);
  check(r.kept.trims < r.before.trims || r.before.trims === 1, `vv.3 near ${name}: trims ${r.before.trims} → ${r.kept.trims}`);
}

// vv.4 (a column on each side of the fill: the fill in the middle of the route, left toward the second one)
const sides = [make("C", "satin", [[[31, 20], [31, 60]], [[34, 20], [34, 60]]]), make("D", "satin", [[[1, 20], [1, 60]], [[4, 20], [4, 60]]])];
const over = (tail: number) => { let asked = 0; const r = stradaA(sides, { fills: [fill("F", 5)], fillTail: () => (asked++, tail) })!; return { asked, late: r.tot.late, overNo: r.tot.overNo }; };
const no = over(0), yes = over(5);
check(no.asked > 0 && no.late === 0 && yes.late > 0, `vv.4 the way back over the fill's rows: 0 mm, faults ${no.late}; 5 mm, faults ${yes.late}`);

done("versoVero");
