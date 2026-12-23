// Module r, defect 3 (rev 2300 a; rev 2275: «covered» has one definition, the metro's). The judge of strada A reads a
// move with the metro's own functions (planMeasure: coverTests for the shapes, triesInSight for the 5 tries), on the
// stitches the engine sews the passage with (passageStitches). These tests compare the two on the same stretches.
// r.2300.1 a passage across a column sewn after it and one sewn before it: the judge's reading of the line (its stitches,
//          the tries, a cover counted only when sewn after) equals the metro's sight on the plan that sews it
// r.2300.2 the metro calls triesInSight: its sight is the sum of triesInSight over its stretches
// r.2300.3 the judge's stitches of a passage: even stitches of the run length, corners over 45° kept

import { check, done } from "../core/testkit";
import { type DesignObject, type PlanData, type Vec2 } from "../../types";
import { coverTests, measurePlan, triesInSight } from "./planMeasure";
import { passageStitches } from "./stradaA";

const obj = (id: string, type: string) => ({ id, name: id, thread: "t", stitch: { type }, paths: [] }) as unknown as DesignObject;
const planOf = (q: [number, number, number, number][]) =>
  ({
    coords: new Float32Array(q.flatMap((p) => [p[0], p[1]])),
    flags: new Uint8Array(q.map((p) => p[3])),
    objects: new Uint32Array(q.map((p) => p[2])),
    threads: [],
    stats: { stitches: q.length },
  }) as unknown as PlanData;
// a column of zigzag top stitches from x0 to x1, between y0 and y1, every 0.4 mm
const column = (k: number, x0: number, x1: number, y0: number, y1: number): [number, number, number, number][] => {
  const out: [number, number, number, number][] = [];
  for (let x = x0, j = 0; x <= x1 + 1e-9; x += 0.4, j++) out.push([x, j % 2 ? y1 : y0, k, 0]);
  return out;
};
const RUN = 2.5;
const objects = [obj("B", "satin"), obj("x-rp1", "running"), obj("A", "satin")];
// the move as the judge reads it: from where B ends (its last top stitch) to where A begins (its first), across A
const bEnd: Vec2 = [5.2, 1];
const line: Vec2[] = [bEnd, [3, 2.5], [-0.5, 0.3], [0, 0]];
const st = passageStitches(line, RUN);
const pts: [number, number, number, number][] = [
  ...column(0, 4, 5.2, 0, 1), // B (its last stitch at bEnd), , sewn before the passage
  ...st.map(([, b]) => [b[0], b[1], 1, 0] as [number, number, number, number]),
  ...column(2, 0, 2, 0, 1), // A, sewn after
];
const plan = planOf(pts);
const m = measurePlan(objects, plan);
// the judge's reading: its stitches, the metro's shapes, a cover counted when sewn after the move (A, not B)
const shapes = coverTests(objects, plan);
const judge = st.reduce((t, [a, b]) => t + triesInSight(a, b, (q) => shapes.A(q)), 0);
check(Math.abs(judge - m.sight) < 1e-4 && m.sight > 0 && m.covered > 0, `r.2300.1 judge ${judge.toFixed(4)} = metro ${m.sight.toFixed(4)} (covered ${m.covered.toFixed(2)})`);
// r.2300.2: the metro's sight, stretch by stretch, from triesInSight with its own rule (a shape whose last stitch is after)
{
  const lastOf = new Map<number, number>();
  for (let i = 0; i < pts.length; i++) lastOf.set(pts[i][2], i);
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][2] !== 1) continue; // the passage's stitches (A's first is at the passage's end: no length)
    const a: Vec2 = [pts[i - 1][0], pts[i - 1][1]], b: Vec2 = [pts[i][0], pts[i][1]];
    sum += triesInSight(a, b, (q) => objects.some((o, k) => k !== 1 && (lastOf.get(k) ?? -1) > i && shapes[o.id]?.(q)));
  }
  check(Math.abs(sum - m.sight) < 1e-4, `r.2300.2 metro ${m.sight.toFixed(4)} = Σ triesInSight ${sum.toFixed(4)}`);
}
// r.2300.3
{
  const s1 = passageStitches([[0, 0], [6, 0]], RUN);
  const s2 = passageStitches([[0, 0], [3, 0], [3, 3]], RUN);
  const s3 = passageStitches([[0, 0], [3, 0], [6, 0.5]], RUN);
  const lens = (s: [Vec2, Vec2][]) => s.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  check(s1.length === 3 && lens(s1).every((l) => Math.abs(l - 2) < 1e-9), `r.2300.3 6 mm: 3 stitches of 2 (${lens(s1).map((l) => l.toFixed(2))})`);
  check(s2.length === 4 && s2.some(([, b]) => b[0] === 3 && b[1] === 0), "r.2300.3 a corner of 90°: kept, each side in its own stitches");
  check(s3.length === 3, `r.2300.3 a bend under 45°: one curve (${s3.length} stitches)`);
}
done("coperturaUnica");
