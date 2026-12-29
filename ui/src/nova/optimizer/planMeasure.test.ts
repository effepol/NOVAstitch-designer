// Module r: the empty travel of the plan's measure (rev 1936, 1938, 1939), as the bench's metro.mjs 9a20e08 counts it.
// r.1965.1 a passage «-rpN» sewn as satin is a passage: in sight, covering nothing (b's metro 0fc670f)
// r.1965.2 what is missing: a column's needle point found again within 0.6 mm, not at 0.8 mm; ties left out (b's metro c73c91c)
// r.1966.1 a column is red from two points not found again; one alone is yellow (b's metro 3b1de09)
// r.2066.A the machine's straight connection between two objects (plan.links «sew», a join stitch between) is a
//           passage: in sight, and its stitches cover nothing; without the links, as before (not measured)
// r.2066.B over the fill of another colour sewn before: in sight, not over the sewing, up to «Cucitura dritta fino a» in one
//           piece (beyond: an error, a key of the net of its own); over the thread's own fill: over
// r.empty.1 a passage («-rpN») and the last stretch after it; a trim and a colour change (after them: «dopo rasafilo»,
//           a colour change is not a jump); a jump with no trim (with thread); the contour underlay left out

import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type PlanData } from "../../types";
import { emptyNumbers, measurePlan, unsewn } from "./planMeasure";
import { netSide } from "./maiPeggio";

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
  // rev 2045 (the human decision-maker): the point 0.8 mm from any needle point, but within 0.6 mm of the same visit's thread (the
  // stretch from (3; 2) to the moved point passes 0.54 mm from it): found. Another object's thread there does not count,
  // nor a stretch with a tie at one end
  const one = unsewn(before, { objects: [sat("A-v1", "A")], plan: planOfPts(col.map(([x, y], i) => [i === 4 ? x + 0.8 : x, y, 0, 0])) });
  const other = unsewn(before, { objects: [sat("A-v1", "A"), sat("B")], plan: planOfPts([...col.slice(0, 4).map(([x, y]): [number, number, number, number] => [x, y, 0, 0]), [3, 2, 1, 0], [4.8, 0, 1, 0]]) });
  const tieEnd = unsewn(before, { objects: [sat("A-v1", "A")], plan: planOfPts(col.map(([x, y], i) => [i === 4 ? x + 0.8 : x, y, 0, i === 4 ? FLAG.TIE : 0])) });
  check(one.length === 0 && other.length === 1 && other[0].lost.length === 1 && tieEnd.length === 1, `r.2045.1 the same visit's thread within 0.6 mm: found (${one.length} listed); another object's thread: not (${other.map((x) => x.lost.length).join("")}); a stretch to a tie: not (${tieEnd.map((x) => x.lost.length).join("")})`);
}

// r.2066.A: column A (0..2), a join stitch at (4,0) (the engine gives it to A), column B (6..8): 4 mm of connection
{
  const zig = (x0: number, k: number): [number, number, number, number][] => [[x0, 1, k, 0], [x0 + 1, -1, k, 0], [x0 + 2, 0, k, 0]];
  const q = planOfPts([...zig(0, 0), [4, 0, 0, 0], ...zig(6, 1).map(([x, y, k, f], i) => [i === 0 ? 6 : x, i === 0 ? 0 : y, k, f] as [number, number, number, number])]);
  const linked = { ...q, links: [{ from: 0, to: 1, kind: "sew", manual: false, visible: true, start: [2, 0], end: [6, 0] }] } as unknown as PlanData;
  const a = measurePlan([sat("A"), sat("B")], linked), b = measurePlan([sat("A"), sat("B")], q);
  check(Math.abs(a.sight - 4) < 0.01 && a.covered < 0.01, `r.2066.A the connection is a passage: in sight ${a.sight.toFixed(2)} of 4, covered ${a.covered.toFixed(2)}`);
  check(b.sight === 0 && b.segments.length === 0, `r.2066.A without the plan's links, as before (${b.segments.length} stretches)`);
  const manual = measurePlan([sat("A"), sat("B")], { ...linked, links: [{ ...linked.links![0], manual: true }] } as PlanData);
  check(Math.abs(manual.sight - 4) < 0.01, `r.2066.A a join set on the object (the route's) counts the same (${manual.sight.toFixed(2)})`);
}

// r.2066.B: a fill F (a 20 mm square), sewn; then a passage of 3 mm across it: F of thread «a» and the passage of «b»:
// in sight, not over; F of the passage's own thread: over
{
  const fill = (th: string) => ({ id: "F", name: "F", thread: th, stitch: { type: "fill" }, paths: [{ closed: true, nodes: [[0, 0], [20, 0], [20, 20], [0, 20]].map((p) => ({ p })) }] }) as unknown as DesignObject;
  const pas = { id: "y-rp3", name: "y-rp3", thread: "b", stitch: { type: "running" }, paths: [] } as unknown as DesignObject;
  const q = planOfPts([[1, 1, 0, 0], [19, 1, 0, 0], [19, 19, 0, 0], [5, 10, 1, FLAG.COLOR_CHANGE], [5, 10, 1, 0], [8, 10, 1, 0]]);
  const other = measurePlan([fill("a"), pas], q), own = measurePlan([fill("b"), pas], q);
  check(Math.abs(other.sight - 3) < 0.01 && other.over === 0 && other.pieces.length === 0, `r.2066.B over another colour's fill: in sight ${other.sight.toFixed(2)}, over ${other.over.toFixed(2)}`);
  check(Math.abs(own.over - 3) < 0.01 && own.overNotAllowed > 2.9, `r.2066.B over the thread's own fill: over ${own.over.toFixed(2)}, not allowed ${own.overNotAllowed.toFixed(2)}`);
  check(other.fillPieces.length === 1 && Math.abs(other.fillPieces[0].length - 3) < 0.01 && other.fillNotAllowed === 0 && other.fillMax === 3, `r.2066.B one piece of 3 mm, within «Cucitura dritta fino a» (3 mm): allowed (${other.fillNotAllowed})`);
  // two passages one after the other, 3 + 2 mm: one piece of 5 mm, beyond 3 mm (an error); with the design's 6 mm, allowed
  const q5 = planOfPts([[1, 1, 0, 0], [19, 1, 0, 0], [19, 19, 0, 0], [5, 10, 1, FLAG.COLOR_CHANGE], [5, 10, 1, 0], [8, 10, 1, 0], [10, 10, 1, 0]]);
  const five = measurePlan([fill("a"), pas], q5), six = measurePlan([fill("a"), pas], q5, { sewThrough: 6 });
  check(five.fillPieces.length === 1 && Math.abs(five.fillNotAllowed - 5) < 0.01 && netSide(five).fillPieces === 1 && netSide(five).pieces === 0, `r.2066.B a piece of 5 mm beyond 3 mm: an error for the net (${five.fillNotAllowed.toFixed(2)}, ${JSON.stringify(netSide(five))})`);
  check(six.fillNotAllowed === 0 && netSide(six).fillPieces === 0, `r.2066.B with the design's 6 mm: allowed (${six.fillNotAllowed})`);
}

// r.2965 (the human decision-maker): the stitches of a tie are not thread over the sewing, the thread that arrives there is
{
  // a column 6 mm wide, already sewn; a second one's line comes in over it (0.8 mm, with the width of the thread) and is tied there, 0.7 mm back and forth
  const rows = Array.from({ length: 41 }, (_, i): [number, number, number, number] => [i % 2 ? 6 : 0, i * 0.1, 0, 0]);
  const line = (tie: number, back = 0.7): [number, number, number, number][] => [[8, 2, 1, 0], [5.4, 2, 1, 0], [5.4 - back, 2, 1, tie], [5.4, 2, 1, tie], [5.4 - back, 2, 1, tie]];
  const of = (q: [number, number, number, number][]) => measurePlan([sat("A"), run("B-rp1")], planOfPts([...rows, [8, 4, 0, FLAG.TRIM], ...q]), { overMax: 1, sewThrough: 3 });
  const long = (x: ReturnType<typeof of>) => Math.max(0, ...x.pieces.map((p) => p.length));
  const tied = of(line(FLAG.TIE)), loose = of(line(0));
  check(Math.abs(long(tied) - 0.8) < 0.05 && netSide(tied).pieces === 0, `r.2965 a tie over the sewing: only the 0.8 mm that arrive (${long(tied).toFixed(2)})`);
  check(long(loose) > 2 && netSide(loose).pieces === 1, `r.2965 the same stitches, not a tie: thread over the sewing (${long(loose).toFixed(2)})`);
}

// r.2971 (the human decision-maker): the column's last half stitch before its tie, back along its last stitch, does not count
{
  const rows = Array.from({ length: 42 }, (_, i): [number, number, number, number] => [i % 2 ? 6 : 0, i * 0.1, 0, 0]); // ends at (6, 4.1)
  const from = (to: [number, number], tie: number) => measurePlan([sat("A"), run("B-rp1")], planOfPts([...rows, [...to, 1, 0], [5, 4.08, 1, tie], [...to, 1, tie]]), { overMax: 1, sewThrough: 3 });
  const long = (x: ReturnType<typeof from>) => Math.max(0, ...x.pieces.map((p) => p.length));
  const half = from([3, 4.05], FLAG.TIE), whole = from([1, 4.02], FLAG.TIE), across = from([4, 2], FLAG.TIE), free = from([3, 4.05], 0);
  check(long(half) === 0 && netSide(half).pieces === 0, `r.2971 the last half stitch, tied: not over the sewing (${long(half).toFixed(2)})`);
  check([whole, across, free].every((x) => long(x) > 1), `r.2971 beyond the half, across the rows, or not tied: as before (${[whole, across, free].map((x) => long(x).toFixed(2)).join(", ")})`);
}

// r.2985 (module q): a column that begins in a point, its corner written once, as underlay: its first triangle covers too
{
  const col = (p: [number, number]) => ({ ...sat("A"), paths: [[p, [0, 6]], [p, [6, 6]]].map((l) => ({ closed: false, nodes: l.map((q) => ({ p: q })) })) }) as unknown as DesignObject;
  // thread along the cloth, then the column over it: its corner (3, 0), the first top stitch to (4.5, 3), back to (1.5, 3), then the rows
  const rows = Array.from({ length: 30 }, (_, i): [number, number, number, number] => [i % 2 ? 4.5 : 1.5, 3 + i * 0.1, 1, 0]);
  const of = (corner: [number, number]) => measurePlan([run("B-rp1"), col(corner)], planOfPts([[3, 1, 0, 0], [3, 3, 0, 0], [3, 3.5, 0, 0], [3, 3, 1, FLAG.UNDERLAY], [3, 0, 1, FLAG.UNDERLAY], [4.5, 3, 1, 0], ...rows]), { overMax: 1, sewThrough: 3 }).sight;
  const own = of([3, 0]), other = of([3, -2]);
  check(own < 0.3 && other > own + 1, `r.2985 the thread under the first triangle is covered (in sight ${own.toFixed(2)}), not when the point is no corner (${other.toFixed(2)})`);
}

// r.2980 (the human decision-maker): the tie a cut leaves over the column already sewn is told apart from the column's own closing
{
  const rows = Array.from({ length: 42 }, (_, i): [number, number, number, number] => [i % 2 ? 6 : 0, i * 0.1, 0, 0]); // ends at (6, 4.1)
  const of = (q: [number, number, number, number][]) => measurePlan([sat("A"), run("B-rp1")], planOfPts([...rows, ...q]), { overMax: 1, sewThrough: 3 }).tiesOver;
  const starts = of([[6, 4.1, 0, FLAG.TRIM], [4, 2, 1, 0], [3, 2, 1, FLAG.TIE], [4, 2, 1, FLAG.TIE], [8, 2, 1, 0]]), closes = of([[3, 4.05, 1, 0], [5, 4.08, 1, FLAG.TIE], [3, 4.05, 1, FLAG.TIE]]);
  check(Math.abs(starts - 2) < 0.05 && closes === 0, `r.2980 a tie of the next piece over the column ${starts.toFixed(2)} mm, the column's own closing ${closes.toFixed(2)}`);
}

done("r empty travel");
