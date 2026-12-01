// Module b, part 3 — fills with start (S) and end (E) (contract «b parte 3», 01/12):
// tests b.21 (tatami with underlay) and b.22 (hilbert, stipple), on the plan and the DST (b.28).
// The shape is the square from (10, 20) to (40, 50).

import { check, done } from "../core/testkit";
import { FLAG, type FillParams, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { design, fill, obj, square } from "./corpus";
import { exportDstBytes, fullPlan, readDst } from "./dst";

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const S: Vec2 = [25, 35];
const E: Vec2 = [12, 22];
const doc = (method: FillParams["method"], extra: Partial<FillParams> = {}, se: { start?: Vec2; end?: Vec2 } = { start: S, end: E }): StitchDocument =>
  design([obj("F", fill(method, extra), [square(10, 20)], se)]);
interface Rec {
  p: Vec2;
  f: number;
}
const recs = (p: PlanData): Rec[] => [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS)).map((i) => ({ p: [p.coords[2 * i], p.coords[2 * i + 1]] as Vec2, f: p.flags[i] }));
const isTop = (r: Rec, i: number) => i > 0 && !(r.f & (FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE));
const inside = (q: Vec2) => q[0] >= 9.8 && q[0] <= 40.2 && q[1] >= 19.8 && q[1] <= 50.2;

// ---- b.21 tatami with underlay, S inside the shape
{
  const UNDER = { underlay: true, underlayAuto: false, underlayEdge: true };
  const rs = recs(fullPlan(doc("tatami", UNDER)));
  check(d(rs[0].p, S) < 0.3, `b.21 the first stitch is at S (${d(rs[0].p, S).toFixed(2)} mm)`);
  check(d(rs[rs.length - 1].p, E) < 0.5, `b.21 the last stitch is at E (${d(rs[rs.length - 1].p, E).toFixed(2)} mm)`);
  const under = rs.map((r, i) => (r.f & FLAG.UNDERLAY ? i : -1)).filter((i) => i >= 0);
  const firstTop = rs.findIndex(isTop);
  check(under.length > 0 && under[0] < firstTop && under[under.length - 1] < firstTop, "b.21 S, then the underlay, then the rows");
  check(rs.slice(0, under[0]).every((r) => inside(r.p)), "b.21 the straight stitches from S stay in the shape (under the fill)");
  // the rows begin at the row end chosen for S: where the same tatami without underlay begins
  const plain = recs(fullPlan(doc("tatami", { underlay: false, underlayAuto: false })));
  const plainTop = plain.find(isTop)!;
  const lastUnder = rs[under[under.length - 1]].p;
  check(d(rs[firstTop].p, plainTop.p) < 0.3, `b.21 the rows begin at the row end chosen for S (${d(rs[firstTop].p, plainTop.p).toFixed(2)} mm from it)`);
  check(d(rs[firstTop].p, lastUnder) > 1 || d(plainTop.p, lastUnder) <= 1, "b.21 not where the underlay ended");
}

// ---- b.22 hilbert and stipple
for (const m of ["hilbert", "stipple"] as FillParams["method"][]) {
  const rs = recs(fullPlan(doc(m)));
  check(d(rs[0].p, S) < 0.3 && d(rs[rs.length - 1].p, E) < 0.5, `b.22 ${m}: first stitch at S, last at E (${d(rs[0].p, S).toFixed(2)}, ${d(rs[rs.length - 1].p, E).toFixed(2)} mm)`);
  const firstTop = rs.findIndex(isTop);
  check(rs.slice(0, firstTop).every((r) => inside(r.p)), `b.22 ${m}: from S to the fill under it, in the shape`);
}

// ---- the other fills: first stitch at S, last at E (and S outside the shape: as before)
for (const m of ["contour", "spiral", "radial", "meander", "circular", "flow", "curved", "tartan"] as FillParams["method"][]) {
  const rs = recs(fullPlan(doc(m)));
  check(d(rs[0].p, S) < 0.3 && d(rs[rs.length - 1].p, E) < 0.5, `${m}: first stitch at S, last at E`);
}

// ---- b.28 in the DST
for (const m of ["tatami", "hilbert", "stipple"] as FillParams["method"][]) {
  const dd = doc(m);
  const rs = recs(fullPlan(dd));
  const st = readDst(exportDstBytes(dd)).filter((r) => r.kind === "stitch");
  const ox = st[0].x - rs[0].p[0] * 10;
  const oy = st[0].y - rs[0].p[1] * 10;
  const l = st[st.length - 1];
  check(Math.hypot(st[0].x - (S[0] * 10 + ox), st[0].y - (S[1] * 10 + oy)) <= 3 && Math.hypot(l.x - (E[0] * 10 + ox), l.y - (E[1] * 10 + oy)) <= 5, `b.28 ${m}: in the DST too, from S to E`);
}

done("start and end: fills (b.21, b.22)");
