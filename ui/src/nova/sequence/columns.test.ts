// Module b, part 4 — columns with start (S) and end (E) (contract «b parte 4», 02/12):
// b.33 festone, b.34 layered 3D, b.36 3D foam and bisatin. On the plan and on the DST (b.28).
// The column runs from x 10 to x 60, rails at y 40 and 46 (centre y 43).

import { check, done } from "../core/testkit";
import { FLAG, type PlanData, type StitchDocument, type StitchParams, type Vec2 } from "../../types";
import { design, obj, rails, satin } from "./corpus";
import { exportDstBytes, fullPlan, readDst } from "./dst";

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
interface Rec {
  p: Vec2;
  f: number;
}
const recs = (p: PlanData): Rec[] => [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS)).map((i) => ({ p: [p.coords[2 * i], p.coords[2 * i + 1]] as Vec2, f: p.flags[i] }));
const isTravel = (r: Rec) => !!(r.f & FLAG.TRAVEL);
const isTop = (r: Rec) => !(r.f & (FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE));
const inside = (q: Vec2) => q[0] >= 9.8 && q[0] <= 60.2 && q[1] >= 39.8 && q[1] <= 46.2;
/** Every straight stitch inside the column, with cover sewn over its place after it. */
const hidden = (rs: Rec[]) => rs.every((r, i) => !isTravel(r) || (inside(r.p) && rs.slice(i + 1).some((q) => isTop(q) && Math.abs(q.p[0] - r.p[0]) <= 1.5)));
const S: Vec2 = [25, 43];
const E: Vec2 = [45, 43];
const one = (stitch: StitchParams, se: { start?: Vec2; end?: Vec2 }): StitchDocument => design([obj("C", stitch, rails(10, 60, 40), se)]);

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

// ---- b.33 festone: the straight stitches on its base line, in its own holes; first at S, last at E
for (const se of [{ start: S }, { start: S, end: E }]) {
  const label = `b.33 festone, S${se.end ? " and E" : ""} in the middle`;
  const dd = one(satin({ method: "eStitch", underlayAuto: false, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false }), se);
  const rs = recs(fullPlan(dd));
  check(d(rs[0].p, S) < 0.05, `${label}: the first stitch is at S`);
  if (se.end) check(d(rs[rs.length - 1].p, E) < 0.05, `${label}: the last stitch is at E`);
  const travel = rs.slice(1).filter(isTravel);
  const sewn = rs.filter(isTop);
  check(travel.length > 3, `${label}: straight stitches (${travel.length})`);
  check(travel.every((r) => sewn.some((q) => d(q.p, r.p) < 1e-3)), `${label}: the straight stitches in the holes of the festone`);
  const ys = travel.map((r) => r.p[1]);
  check(Math.max(...ys) - Math.min(...ys) < 0.05 && ys.every((y) => Math.abs(y - 40) < 0.6 || Math.abs(y - 46) < 0.6), `${label}: on the base line`);
  check(hidden(rs), `${label}: the festone sewn over them`);
  inDst(dd, label);
}

// ---- b.34 layered 3D: S in the middle, the straight stitches under the layers
const LAYERED = { ...(satin() as object), type: "layered3d", layers: 2, underlayZigzagSpacing: 1, shrinkPerLayer: 0.6 } as StitchParams;
for (const se of [{ start: S }, { start: S, end: E }]) {
  const label = `b.34 layered 3D, S${se.end ? " and E" : ""} in the middle`;
  const dd = one(LAYERED, se);
  const p = fullPlan(dd);
  const rs = recs(p);
  check(d(rs[0].p, S) < 0.05, `${label}: the first stitch is at S`);
  if (se.end) check(d(rs[rs.length - 1].p, E) < 0.5, `${label}: the last stitch is at E (${d(rs[rs.length - 1].p, E).toFixed(2)} mm)`);
  const travel = rs.slice(1).filter(isTravel);
  const firstLayer = rs.findIndex((r, i) => i > 0 && !isTravel(r));
  check(travel.length > 0 && rs.slice(1, firstLayer).every(isTravel) && travel.every((r) => inside(r.p)), `${label}: straight stitches inside the column, before the layers`);
  check(hidden(rs), `${label}: every straight stitch under the layers`);
  // every layer still sewn: as many cover stitches as without S and E (within 5%), the same thread changes
  const plain = fullPlan(one(LAYERED, {}));
  const cover = (q: PlanData) => recs(q).filter(isTop).length;
  const changes = (q: PlanData) => [...q.flags].filter((f) => f & FLAG.COLOR_CHANGE).length;
  check(Math.abs(cover(p) - cover(plain)) <= cover(plain) * 0.05 && changes(p) === changes(plain), `${label}: every layer sewn (${cover(p)} / ${cover(plain)} stitches)`);
  inDst(dd, label);
}

// ---- b.34 layered 3D, S in the middle and E at either end: the last stitch at E, every straight stitch hidden
for (const end of [[10, 43], [60, 43]] as Vec2[]) {
  const label = `b.34 layered 3D, S in the middle, E at x ${end[0]}`;
  const dd = one(LAYERED, { start: S, end });
  const rs = recs(fullPlan(dd));
  check(d(rs[0].p, S) < 0.05 && d(rs[rs.length - 1].p, end) < 0.5, `${label}: first stitch at S, last at E (${d(rs[rs.length - 1].p, end).toFixed(2)} mm)`);
  check(hidden(rs), `${label}: every straight stitch under the layers`);
  inDst(dd, label);
}

// ---- b.36 3D foam: from one end only; S in the middle: from the nearest end
{
  const foam = satin({ foam: { contourPasses: 1, densityFactor: 1.45, caps: true } });
  const near60 = recs(fullPlan(one(foam, { start: [50, 43] })));
  const near10 = recs(fullPlan(one(foam, { start: [20, 43] })));
  check(near60[0].p[0] > 55 && near10[0].p[0] < 15, `b.36 foam: S in the middle, it starts at the nearest end (${near60[0].p[0].toFixed(1)}, ${near10[0].p[0].toFixed(1)})`);
}

// ---- b.36 bisatin: like the satin, S and E where the user puts them
for (const se of [{ start: S }, { start: S, end: E }, { start: S, end: [60, 43] as Vec2 }]) {
  const label = `b.36 bisatin, S at x 25${se.end ? `, E at x ${se.end[0]}` : ""}`;
  const dd = one(satin({ bisatin: true }), se);
  const rs = recs(fullPlan(dd));
  check(d(rs[0].p, S) < 0.05, `${label}: the first stitch is at S`);
  if (se.end) check(d(rs[rs.length - 1].p, se.end) < 0.5, `${label}: the last stitch is at E (${d(rs[rs.length - 1].p, se.end).toFixed(2)} mm)`);
  check(hidden(rs), `${label}: the straight stitches under the columns still to be sewn`);
  const top = rs.filter(isTop).map((r) => r.p[0]).sort((a, b) => a - b);
  check(top[0] < 11 && top[top.length - 1] > 59 && top.every((x, i) => i === 0 || x - top[i - 1] <= 1.5), `${label}: the whole column covered`);
  inDst(dd, label);
}

done("start and end: festone, layered 3D, foam, bisatin (b.33, b.34, b.36)");
