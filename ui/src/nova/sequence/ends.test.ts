// Module b, part 3 — closed running line, cross stitch and appliqué with start (S) and
// end (E) (contract «b parte 3», 01/12): tests b.23, b.24, b.25, on the plan and the DST (b.28).
// The shape is the square from (10, 20) to (40, 50).

import { check, done } from "../core/testkit";
import { FLAG, type PlanData, type StitchDocument, type StitchParams, type Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { design, fill, obj, square } from "./corpus";
import { exportDstBytes, fullPlan, readDst } from "./dst";

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
interface Rec {
  p: Vec2;
  f: number;
}
const recs = (p: PlanData): Rec[] => [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS)).map((i) => ({ p: [p.coords[2 * i], p.coords[2 * i + 1]] as Vec2, f: p.flags[i] }));
const one = (stitch: StitchParams, se: { start?: Vec2; end?: Vec2 }): StitchDocument => design([obj("O", stitch, [square(10, 20)], se)]);
const firstLast = (dd: StitchDocument) => {
  const rs = recs(fullPlan(dd));
  return { first: rs[0].p, last: rs[rs.length - 1].p, rs };
};
/** In the DST too: the file's first and last stitch where the plan has them. */
function inDst(dd: StitchDocument, label: string) {
  const rs = recs(fullPlan(dd));
  const st = readDst(exportDstBytes(dd)).filter((r) => r.kind === "stitch");
  const ox = st[0].x - rs[0].p[0] * 10;
  const oy = st[0].y - rs[0].p[1] * 10;
  const l = st[st.length - 1];
  const want = rs[rs.length - 1].p;
  check(Math.hypot(l.x - (want[0] * 10 + ox), l.y - (want[1] * 10 + oy)) <= 2, `b.28 ${label}: the DST sews from the same first to the same last stitch`);
}

// ---- b.23 closed running line: begins at the point of the side nearest S; with E, ends at the point nearest E
{
  const S: Vec2 = [41, 35]; // just off the right side (40, 20..50)
  const E: Vec2 = [25, 19]; // just off the top side
  const a = firstLast(one(defaultStitch("running"), { start: S }));
  check(d(a.first, [40, 35]) < 0.3, `b.23 the first stitch is on the side, at the point nearest S (${d(a.first, [40, 35]).toFixed(2)} mm)`);
  const corners: Vec2[] = [
    [10, 20],
    [40, 20],
    [40, 50],
    [10, 50],
  ];
  check(corners.every((c) => a.rs.some((r) => d(r.p, c) < 0.3)) && d(a.last, [40, 35]) < 0.3, "b.23 the whole way round, back to S");
  const b = firstLast(one(defaultStitch("running"), { start: S, end: E }));
  check(d(b.first, [40, 35]) < 0.3 && d(b.last, [25, 20]) < 0.3, `b.23 with E: the last stitch at the point nearest E (${d(b.last, [25, 20]).toFixed(2)} mm)`);
  // the shorter way: from S (right side, y 35) to E (top side, x 25) over the corner (40, 20), not round the other three
  const after = b.rs.slice(a.rs.length - 1);
  check(after.every((r) => r.p[1] <= 35.3 && r.p[0] >= 24.7), "b.23 on to E the shorter way, over what is already sewn");
  inDst(one(defaultStitch("running"), { start: S, end: E }), "closed running line");
}

// ---- b.24 cross stitch: the first cross the one nearest S, the last the one nearest E
{
  const S: Vec2 = [25, 35];
  const E: Vec2 = [12, 22];
  const plain = firstLast(one(fill("cross"), {}));
  const set = firstLast(one(fill("cross"), { start: S, end: E }));
  const size = 3; // within one cross of the point
  check(d(set.first, S) < size, `b.24 the first cross is the one nearest S (${d(set.first, S).toFixed(2)} mm)`);
  check(d(set.last, E) < size, `b.24 the last cross is the one nearest E (${d(set.last, E).toFixed(2)} mm)`);
  const top = (rs: Rec[]) => rs.filter((r) => !(r.f & (FLAG.TRAVEL | FLAG.TIE))).length;
  check(Math.abs(top(set.rs) - top(plain.rs)) <= 4, `b.24 the same crosses, in another order (${top(set.rs)} and ${top(plain.rs)} stitches)`);
  inDst(one(fill("cross"), { start: S, end: E }), "cross stitch");
}

// ---- b.25 appliqué: the placement begins near S, the cover ends near E
{
  const S: Vec2 = [41, 35];
  const E: Vec2 = [25, 19];
  const plain = firstLast(one(defaultStitch("applique"), {}));
  const set = firstLast(one(defaultStitch("applique"), { start: S, end: E }));
  // the placement line runs a little inside the edge: its point nearest S is level with S, on the right side
  check(Math.abs(set.first[1] - S[1]) < 0.3 && set.first[0] > 37 && set.first[0] <= 40.01 && d(set.first, S) < d(plain.first, S), `b.25 the placement begins at its point nearest S (${set.first.map((v) => v.toFixed(2))}; before ${d(plain.first, S).toFixed(2)} mm away)`);
  check(d(set.last, E) < 3.5 && d(set.last, E) < d(plain.last, E), `b.25 the cover ends near E (${d(set.last, E).toFixed(2)} mm; before ${d(plain.last, E).toFixed(2)})`);
  inDst(one(defaultStitch("applique"), { start: S, end: E }), "appliqué");
}

done("start and end: closed line, cross stitch, appliqué (b.23–b.25)");
