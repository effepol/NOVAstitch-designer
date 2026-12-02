// Module b, part 4 — lines with start (S) and end (E) in the middle (contract «b parte 4», 02/12):
// b.31 running, triple, heavy (bean), stem; b.32 zig-zag and S stitch, like the satin (b.16–b.18);
// b.35 motif from one end only. On the plan and on the DST (b.28).
// The line goes from (10, 30) to (60, 30), then down to (60, 50).

import { check, done } from "../core/testkit";
import { FLAG, type PlanData, type StitchDocument, type StitchParams, type Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { design, obj, poly, rails, satin } from "./corpus";
import { exportDstBytes, fullPlan, readDst } from "./dst";

const LINE: Vec2[] = [[10, 30], [60, 30], [60, 50]];
const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const segDist = (p: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};
/** How far from the line. */
const off = (p: Vec2) => Math.min(...LINE.slice(1).map((b, i) => segDist(p, LINE[i], b)));
/** Where along the line (mm from its first point). */
function along(p: Vec2): number {
  let best = { at: 0, dd: Infinity };
  let acc = 0;
  for (let i = 1; i < LINE.length; i++) {
    const [a, b] = [LINE[i - 1], LINE[i]];
    const l = d(a, b);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l)));
    const q: Vec2 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    if (d(p, q) < best.dd) best = { at: acc + t * l, dd: d(p, q) };
    acc += l;
  }
  return best.at;
}

interface Rec {
  p: Vec2;
  f: number;
}
const recs = (p: PlanData): Rec[] => [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS)).map((i) => ({ p: [p.coords[2 * i], p.coords[2 * i + 1]] as Vec2, f: p.flags[i] }));
const isTravel = (r: Rec) => !!(r.f & FLAG.TRAVEL);
/** The holes the line is sewn through: every stitch that is not a straight one under it, and where each starts from. */
const sewnOf = (rs: Rec[]): Rec[] => rs.filter((r, i) => !isTravel(r) || (rs[i + 1] && !isTravel(rs[i + 1])));
const one = (stitch: StitchParams, se: { start?: Vec2; end?: Vec2 }): StitchDocument => design([obj("L", stitch, [poly(LINE, false)], se)]);
const run = (extra: Record<string, unknown> = {}) => ({ ...(defaultStitch("running") as object), ...extra }) as StitchParams;

/** b.28: the DST sews from the same first to the same last stitch. */
function inDst(dd: StitchDocument, label: string) {
  const rs = recs(fullPlan(dd));
  const st = readDst(exportDstBytes(dd)).filter((r) => r.kind === "stitch");
  const ox = st[0].x - rs[0].p[0] * 10;
  const oy = st[0].y - rs[0].p[1] * 10;
  const l = st[st.length - 1];
  const want = rs[rs.length - 1].p;
  check(Math.hypot(l.x - (want[0] * 10 + ox), l.y - (want[1] * 10 + oy)) <= 2, `b.28 ${label}: the DST sews from the same first to the same last stitch`);
}

const S: Vec2 = [30, 30];
const E: Vec2 = [60, 40];
const STYLES: { name: string; stitch: StitchParams; width: number }[] = [
  { name: "running", stitch: run(), width: 0 },
  { name: "triple", stitch: run({ beanRepeats: 2 }), width: 0 },
  { name: "heavy", stitch: run({ beanRepeats: 4 }), width: 0 },
  { name: "stem", stitch: run({ stem: { width: 1.5 } }), width: 1.5 },
];

// ---- b.31 running, triple, heavy, stem with S and E in the middle
for (const { name, stitch, width } of STYLES) {
  for (const se of [{ start: S }, { start: S, end: E }]) {
    const label = `b.31 ${name}, S${se.end ? " and E" : ""} in the middle`;
    const dd = one(stitch, se);
    const rs = recs(fullPlan(dd));
    check(d(rs[0].p, S) < 0.05, `${label}: the first stitch is at S (${d(rs[0].p, S).toFixed(2)} mm)`);
    if (se.end) check(d(rs[rs.length - 1].p, E) < 0.05, `${label}: the last stitch is at E (${d(rs[rs.length - 1].p, E).toFixed(2)} mm)`);
    check(rs.every((r) => off(r.p) <= width / 2 + 0.05), `${label}: no stitch off the line`);
    const travel = rs.filter(isTravel);
    check(travel.length > 1 && travel.every((r) => off(r.p) < 0.05), `${label}: straight stitches under the line`);
    // the straight stitches go towards the end away from E (x 10), and the line is sewn over them afterwards
    check(travel.slice(0, 3).every((r) => along(r.p) <= along(S) + 0.05), `${label}: the straight stitches go to the end away from E`);
    const sewn = sewnOf(rs);
    check(travel.every((r) => sewn.some((q) => along(q.p) >= along(r.p) - 1.5 && along(q.p) <= along(r.p) + 1.5)), `${label}: the line sewn over every straight stitch`);
    if (!width) check(travel.every((r) => sewn.some((q) => d(q.p, r.p) < 1e-3)), `${label}: the straight stitches in the same holes as the line`);
    // the whole line is sewn: from one end to the other
    const ats = sewn.map((r) => along(r.p));
    check(Math.min(...ats) < 0.5 && Math.max(...ats) > 69.5, `${label}: the whole line sewn`);
    inDst(dd, label);
  }
}

// ---- b.32 zig-zag (one line) like the satin: straight stitches under it, first at S, last at E
{
  const zz = run({ zigzag: { width: 3, spacing: 0.6, pullComp: 0, angle: 0 } });
  for (const se of [{ start: S }, { start: S, end: E }]) {
    const label = `b.32 zig-zag line, S${se.end ? " and E" : ""} in the middle`;
    const dd = one(zz, se);
    const rs = recs(fullPlan(dd));
    check(d(rs[0].p, S) < 0.05, `${label}: the first stitch is at S`);
    if (se.end) check(d(rs[rs.length - 1].p, E) < 0.05, `${label}: the last stitch is at E`);
    const travel = rs.filter(isTravel);
    check(travel.length > 1 && travel.every((r) => off(r.p) < 0.05), `${label}: straight stitches along the line`);
    const sewn = sewnOf(rs);
    check(travel.every((r) => sewn.some((q) => Math.abs(along(q.p) - along(r.p)) <= 1.5)), `${label}: the zig-zag sewn over every straight stitch`);
    check(rs.every((r) => off(r.p) <= 1.5 + 0.1), `${label}: no stitch off the zig-zag`);
    inDst(dd, label);
  }
}

// ---- b.32 zig-zag and S stitch columns (two rails): as the satin (b.16–b.18)
for (const method of ["zigzag", "sStitch"]) {
  const UNDER = { underlayAuto: false, centerWalk: false, contourUnderlay: true, zigzagUnderlay: true, method };
  for (const se of [{ start: [25, 43] as Vec2 }, { start: [25, 43] as Vec2, end: [45, 43] as Vec2 }]) {
    const label = `b.32 ${method} column, S${se.end ? " and E" : ""} in the middle`;
    const dd = design([obj("Z", satin(UNDER), rails(10, 60, 40), se)]);
    const rs = recs(fullPlan(dd));
    check(d(rs[0].p, se.start) < 0.3, `${label}: the first stitch is at S`);
    if (se.end) check(d(rs[rs.length - 1].p, se.end) < 0.5, `${label}: the last stitch is at E`);
    const travel = rs.filter(isTravel);
    check(travel.length > 0 && travel.every((r) => r.p[0] >= 9.8 && r.p[0] <= 60.2 && r.p[1] >= 39.8 && r.p[1] <= 46.2), `${label}: straight stitches inside the column`);
    inDst(dd, label);
  }
}

// ---- b.35 motif: from one end only (an S in the middle: from the nearest end), E at the other end
{
  const motif = run({ motif: { kind: "wave", size: 3 } });
  const rs = recs(fullPlan(one(motif, { start: S })));
  check(d(rs[0].p, LINE[0]) < 0.5, "b.35 motif: S in the middle, it starts at the nearest end");
  const back = recs(fullPlan(one(motif, { start: LINE[2], end: LINE[0] })));
  check(d(back[0].p, LINE[2]) < 0.5 && d(back[back.length - 1].p, LINE[0]) < 0.5, "b.35 motif: S at one end, E at the other");
}

done("lines with start and end (b.31, b.32, b.35)");
