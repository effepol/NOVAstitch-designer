// Module r: the empty travel of the plan's measure (rev 1936, 1938, 1939), as the bench's metro.mjs 9a20e08 counts it.
// r.1965.1 a passage «-rpN» sewn as satin is a passage: in sight, covering nothing (b's metro 0fc670f)
// r.1965.2 what is missing: a column's needle point found again within 0.6 mm, not at 0.8 mm; ties left out (b's metro c73c91c)
// r.1966.1 a column is red from two points not found again; one alone is yellow (b's metro 3b1de09)
// r.empty.1 a passage («-rpN») and the last stretch after it; a trim and a colour change (after them: «dopo rasafilo»,
//           a colour change is not a jump); a jump with no trim (with thread); the contour underlay left out

import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type PlanData } from "../../types";
import { emptyNumbers, measurePlan, unsewn } from "./planMeasure";

const run = (id: string, name = id, group?: string) => ({ id, name, thread: "t", stitch: { type: "running" }, paths: [], group }) as unknown as DesignObject;
// the sewing (no group), a passage of the optimizer, the group's contour underlay (a running object of the group)
const objects = [run("sew"), run("x-rp1"), run("u", "s – contour underlay", "g")];
// [x, y, object, flags]
const pts: [number, number, number, number][] = [
  [0, 0, 2, 0], [0, 3, 2, 0], // the underlay: 3 mm, not empty travel
  [0, 0, 0, 0],
  [1, 0, 1, 0], // a passage: 1 mm
  [2, 0, 0, 0], // its last stretch: 1 mm
  [2, 0, 0, FLAG.TRIM], [5, 0, 0, 0], // after a trim: 3 mm
  [5, 0, 0, FLAG.COLOR_CHANGE], [5, 4, 0, 0], // after a colour change: 4 mm, not a jump
  [5, 4, 0, FLAG.JUMP], [5, 6, 0, 0], // a jump with no trim: 2 mm with thread
];
const plan = {
  coords: new Float32Array(pts.flatMap((p) => [p[0], p[1]])),
  flags: new Uint8Array(pts.map((p) => p[3])),
  objects: new Uint32Array(pts.map((p) => p[2])),
  threads: [],
  stats: { stitches: pts.length },
} as unknown as PlanData;
const m = measurePlan(objects, plan);
const e = emptyNumbers(m);
check(e.stradaPassaggi === 2 && e.stradaUltimi === 1, `r.empty.1 a passage and its last stretch (${JSON.stringify(e)})`);
check(e.stradaSalti === 2 && e.stradaConFilo === 4, "r.empty.1 a jump with no trim is empty travel with thread");
check(e.vistaSottopunto === 3, "r.empty.1 the contour underlay: in sight, «di cui sottopunto», not empty travel");
check(e.dopoRasafilo === 7 && m.jumps.length === 1 && Math.abs(m.jumps[0] - 2) < 1e-6, `r.empty.1 after a trim and a colour change (jumps ${m.jumps.join(", ")})`);
const planOfPts = (q: [number, number, number, number][]) =>
  ({
    coords: new Float32Array(q.flatMap((p) => [p[0], p[1]])),
    flags: new Uint8Array(q.map((p) => p[3])),
    objects: new Uint32Array(q.map((p) => p[2])),
    threads: [],
    stats: { stitches: q.length },
  }) as unknown as PlanData;
const sat = (id: string, visitOf?: string) => ({ id, name: id, thread: "t", stitch: { type: "satin" }, paths: [], visitOf }) as unknown as DesignObject;

// r.1965.1: a satin passage of 6 mm alone (nothing under it): all in sight, nothing covered
{
  const p = measurePlan([sat("y-rp2")], planOfPts([[0, 10, 0, 0], [4, 10, 0, 0], [4, 12, 0, 0]]));
  check(Math.abs(p.sight - 6) < 0.01 && p.covered === 0, `r.1965.1 a satin «-rpN» is a passage: in sight ${p.sight.toFixed(2)} of 6, covered ${p.covered.toFixed(2)}`);
}

// r.1965.2: a column of 5 needle points; after, its visits sew them with the last moved by 0.5 or 0.8 mm (rev 2045: the
// last point in a second visit of its own, so that the first visit's thread does not pass by it)
{
  const col: [number, number][] = [[0, 0], [1, 2], [2, 0], [3, 2], [4, 0]];
  const before = { objects: [sat("A")], plan: planOfPts(col.map(([x, y]) => [x, y, 0, 0])) };
  const moved = (d: number) => ({ objects: [sat("A-v1", "A"), sat("A-v2", "A")], plan: planOfPts(col.map(([x, y], i) => [i === 4 ? x + d : x, y, i === 4 ? 1 : 0, 0])) });
  const m5 = unsewn(before, moved(0.5)), m8 = unsewn(before, moved(0.8));
  const gone = unsewn(before, { objects: [sat("B")], plan: planOfPts([[9, 9, 0, 0]]) });
  // ties are left out on both sides (rev 1963/1965): a tie of the column before, at the far end, is not looked for
  const tied = unsewn({ objects: [sat("A")], plan: planOfPts([...col.map(([x, y]): [number, number, number, number] => [x, y, 0, 0]), [9, 0, 0, FLAG.TIE]]) }, moved(0));
  check(tied.length === 0, `r.1965.2 a tie before is not looked for after (${tied.map((x) => `${x.lost.length}/${x.points}`).join("") || "none listed"})`);
  check(
    m5.length === 0 && m8.length === 1 && m8[0].lost.length === 1 && m8[0].points === 5 && !m8[0].missing && gone.length === 1 && gone[0].visits === 0 && gone[0].missing,
    `r.1965.2 missing: last point moved 0.5 mm found (${m5.length} listed), 0.8 mm not (${m8.map((x) => `${x.lost.length}/${x.points}, ${x.missing ? "red" : "yellow"}`).join("")}); no visit: listed whole (${gone.map((x) => `${x.lost.length}/${x.points}, visits ${x.visits}, ${x.missing ? "red" : "yellow"}`).join("")})`,
  );
  // rev 1966: two points not found again in a column are red
  const two = unsewn(before, { objects: [sat("A-v1", "A"), sat("A-v2", "A")], plan: planOfPts(col.map(([x, y], i) => [i >= 3 ? x + 0.8 : x, y, i >= 3 ? 1 : 0, 0])) });
  check(two.length === 1 && two[0].lost.length === 2 && two[0].missing, `r.1966.1 two points not found again: red (${two.map((x) => `${x.lost.length}/${x.points}, ${x.missing ? "red" : "yellow"}`).join("")})`);
  // rev 2045 (Signor Poletti): the point 0.8 mm from any needle point, but within 0.6 mm of the same visit's thread (the
  // stretch from (3; 2) to the moved point passes 0.54 mm from it): found. Another object's thread there does not count,
  // nor a stretch with a tie at one end
  const one = unsewn(before, { objects: [sat("A-v1", "A")], plan: planOfPts(col.map(([x, y], i) => [i === 4 ? x + 0.8 : x, y, 0, 0])) });
  const other = unsewn(before, { objects: [sat("A-v1", "A"), sat("B")], plan: planOfPts([...col.slice(0, 4).map(([x, y]): [number, number, number, number] => [x, y, 0, 0]), [3, 2, 1, 0], [4.8, 0, 1, 0]]) });
  const tieEnd = unsewn(before, { objects: [sat("A-v1", "A")], plan: planOfPts(col.map(([x, y], i) => [i === 4 ? x + 0.8 : x, y, 0, i === 4 ? FLAG.TIE : 0])) });
  check(one.length === 0 && other.length === 1 && other[0].lost.length === 1 && tieEnd.length === 1, `r.2045.1 the same visit's thread within 0.6 mm: found (${one.length} listed); another object's thread: not (${other.map((x) => x.lost.length).join("")}); a stretch to a tie: not (${tieEnd.map((x) => x.lost.length).join("")})`);
}

done("r empty travel");
