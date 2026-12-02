// Module b, part 3 — satin with start (S) and end (E) (contract «b parte 3», 01/12):
// tests b.16–b.20, on the plan and on the DST (b.28).
// The column runs from x 10 to x 60, rails at y 40 and 46 (centre y 43).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FLAG, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { corpusB20, design, fingerprint, obj, rails, satin } from "./corpus";
import { exportDstBytes, fullPlan, readDst } from "./dst";

const X0 = 10;
const X1 = 60;
const Y0 = 40;
const Y1 = 46;
const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** A column with an underlay that comes back to its start (contour and zig-zag), unless `extra` says otherwise. */
const UNDER = { underlayAuto: false, centerWalk: false, contourUnderlay: true, zigzagUnderlay: true };
const doc = (start?: Vec2, end?: Vec2, extra: Record<string, unknown> = {}): StitchDocument =>
  design([obj("S", satin({ ...UNDER, ...extra }), rails(X0, X1, Y0, Y1 - Y0), { ...(start ? { start } : {}), ...(end ? { end } : {}) })]);

interface Rec {
  p: Vec2;
  f: number;
}
/** The object's stitches in sewing order (no commands). The first one, at S, is where the start lock is tied: it counts as a straight stitch. */
const recs = (p: PlanData): Rec[] =>
  [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS)).map((i, k) => ({ p: [p.coords[2 * i], p.coords[2 * i + 1]] as Vec2, f: k === 0 ? p.flags[i] | FLAG.TRAVEL : p.flags[i] }));
const isTop = (r: Rec) => !(r.f & (FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE));
const isTravel = (r: Rec) => !!(r.f & FLAG.TRAVEL);
const isUnder = (r: Rec) => !!(r.f & FLAG.UNDERLAY);
/** Inside the column (a little margin). */
const inside = (q: Vec2) => q[0] >= X0 - 0.2 && q[0] <= X1 + 0.2 && q[1] >= Y0 - 0.2 && q[1] <= Y1 + 0.2;
/** The cover reaches every part of the column: no gap along it wider than 1.5 mm. */
function covered(top: Rec[]): boolean {
  const xs = top.map((r) => r.p[0]).sort((a, b) => a - b);
  if (!xs.length || xs[0] > X0 + 1 || xs[xs.length - 1] < X1 - 1) return false;
  return xs.every((x, i) => i === 0 || x - xs[i - 1] <= 1.5);
}
/** Every straight stitch is under the cover: inside the column, and the cover over its place comes after it. */
function hidden(rs: Rec[]): boolean {
  return rs.every((r, i) => {
    if (!isTravel(r)) return true;
    if (!inside(r.p)) return false;
    return rs.slice(i + 1).some((q) => isTop(q) && Math.abs(q.p[0] - r.p[0]) <= 1.5);
  });
}
const first = (rs: Rec[]) => rs[0].p;
const last = (rs: Rec[]) => rs[rs.length - 1].p;

// ---- b.16 S in the middle, no E
{
  const S: Vec2 = [25, 43];
  const rs = recs(fullPlan(doc(S)));
  const top = rs.filter(isTop);
  const travel = rs.filter(isTravel);
  check(d(first(rs), S) < 0.3, `b.16 the first stitch is at S (${d(first(rs), S).toFixed(2)} mm)`);
  check(travel.length > 0 && travel.every((r) => r.p[0] <= S[0] + 0.3), "b.16 straight stitches from S towards the nearest end (x 10)");
  const fu = rs.findIndex(isUnder);
  const ft = rs.findIndex(isTop);
  check(fu > rs.findIndex(isTravel) && ft > fu, "b.16 straight stitches, then the underlay, then the satin");
  check(top[0].p[0] < X0 + 2 && top[top.length - 1].p[0] > X1 - 2, "b.16 the satin from that end to the other");
  check(covered(top) && hidden(rs), "b.16 no straight stitch shows: all under the satin");
}

// ---- b.17 S in the middle, E at an end
{
  const S: Vec2 = [25, 43];
  const E: Vec2 = [X1, 43];
  const rs = recs(fullPlan(doc(S, E)));
  check(d(first(rs), S) < 0.3 && d(last(rs), E) < 0.5, `b.17 first stitch at S, last at E (${d(first(rs), S).toFixed(2)}, ${d(last(rs), E).toFixed(2)} mm)`);
  check(rs.filter(isTravel).every((r) => r.p[0] <= S[0] + 0.3), "b.17 the straight stitches go to the end opposite E");
  check(covered(rs.filter(isTop)) && hidden(rs), "b.17 the column covered, the straight stitches under it");
}

// ---- b.18 S and E in the middle
{
  const S: Vec2 = [25, 43];
  const E: Vec2 = [45, 43];
  const rs = recs(fullPlan(doc(S, E)));
  const top = rs.filter(isTop);
  check(d(first(rs), S) < 0.3 && d(last(rs), E) < 0.5, `b.18 first stitch at S, last at E (${d(first(rs), S).toFixed(2)}, ${d(last(rs), E).toFixed(2)} mm)`);
  // two stretches of satin meeting at E: X(10) → E, then Y(60) → E
  const k = top.findIndex((r, i) => i > 0 && r.p[0] - top[i - 1].p[0] > 5);
  const one = top.slice(0, k);
  const two = top.slice(k);
  check(k > 0 && one[0].p[0] < X0 + 2 && Math.abs(one[one.length - 1].p[0] - E[0]) < 1.5, "b.18 first stretch of satin from the end opposite E (x 10) to E");
  check(two.length > 0 && two[0].p[0] > X1 - 2 && Math.abs(two[two.length - 1].p[0] - E[0]) < 1.5, "b.18 second stretch from the other end (x 60) back to E");
  check(covered(top), "b.18 the whole column covered");
  check(hidden(rs), "b.18 every straight stitch under the satin");
}

// ---- b.19 the underlay after the straight stitches and before the satin, once
{
  const rs = recs(fullPlan(doc([25, 43], [45, 43])));
  const under = rs.map((r, i) => (isUnder(r) ? i : -1)).filter((i) => i >= 0);
  const firstTravel = rs.findIndex(isTravel);
  const firstTop = rs.findIndex(isTop);
  check(under.length > 0 && firstTravel < under[0] && under[under.length - 1] < firstTop, "b.19 the underlay after the straight stitches and before the satin");
  check(under.every((i, k) => k === 0 || i === under[k - 1] + 1), "b.19 the underlay sewn once, all together");
}

// ---- b.19 an underlay that cannot come back to X by itself (one centre walk ends at Y): straight stitches back to X under the column, then the satin from X
{
  const S: Vec2 = [25, 43];
  const rs = recs(fullPlan(doc(S, undefined, { contourUnderlay: false, zigzagUnderlay: false, centerWalk: true, centerWalkRepeats: 1 })));
  const under = rs.map((r, i) => (isUnder(r) ? i : -1)).filter((i) => i >= 0);
  const top = rs.filter(isTop);
  check(under.length > 0 && under.every((i, k) => k === 0 || i === under[k - 1] + 1), "b.19 a single centre walk: the underlay sewn once");
  check(top[0].p[0] < X0 + 2 && covered(top) && hidden(rs), "b.19 back to X under the column, then the satin from X; nothing shows");
}

// ---- b.20 foam: as today (the choice of the end only). Layered 3D and bisatin are now sewn like the satin («b parte 4», b.34, b.36)
{
  const ref = JSON.parse(readFileSync(path.resolve(process.cwd(), "src/nova/sequence/b20-riferimento.json"), "utf8")) as Record<string, { plan: string; dst: string }>;
  for (const { name, doc: dd } of corpusB20().filter((c) => c.name.includes("foam"))) {
    const dst = exportDstBytes(dd);
    check(ref[name]?.plan === fingerprint(fullPlan(dd)), `b.20 ${name}: the plan as today`);
    check(ref[name]?.dst === fingerprint({ coords: new Float32Array(0), flags: dst, objects: new Uint32Array(dst.length) }), `b.20 ${name}: the DST as today`);
  }
}

// ---- b.28 the same in the DST: first and last stitch, at S and E
{
  const S: Vec2 = [25, 43];
  const E: Vec2 = [45, 43];
  const dd = doc(S, E);
  const p = fullPlan(dd);
  const rs = recs(p);
  const st = readDst(exportDstBytes(dd)).filter((r) => r.kind === "stitch");
  // the file is placed by the design: map the plan's first stitch onto the file's
  const ox = st[0].x - rs[0].p[0] * 10;
  const oy = st[0].y - rs[0].p[1] * 10;
  const lastF = st[st.length - 1];
  check(Math.hypot(lastF.x - (E[0] * 10 + ox), lastF.y - (E[1] * 10 + oy)) <= 5, "b.28 in the DST the satin ends at E too");
  check(Math.hypot(st[0].x - (S[0] * 10 + ox), st[0].y - (S[1] * 10 + oy)) <= 3, "b.28 and begins at S");
}

done("start and end: satin (b.16–b.20)");
