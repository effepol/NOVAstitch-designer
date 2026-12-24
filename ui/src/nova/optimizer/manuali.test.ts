// Module r, PR 4: a manual stitch in strada A (contract rev 2164–2165, point 4: «a line with the nodes as stitches, no
// cutting or resampling, both directions»).
// - ma.1 the engine sews a manual line turned as the same stitches backward (its long stitches split and its bean
//   pattern too): the route may sew it either way;
// - ma.2 case t03: a tatami fill, then a manual line off it, one colour: the line enters the route (before, it stayed
//   fixed: «lasciato com'è»), no trim between the fill and it, its nodes kept as drawn or turned, no S or E written, and
//   its needle points are its nodes, in order;
// - ma.3 a manual line marked closed is sewn open by the engine (it does not go back to its first node): the route
//   takes it open too, whole;
// - ma.4 with a maximum length and a bean pattern: it enters, and its stitches are the same as drawn, as a set of
//   segments (either way);
// - ma.5 drawn from its far end: the route sews it turned, its nodes reversed, the same stitches.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
const obj = (id: string, stitch: object, closed: boolean, pts: number[][]): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch,
     paths: [{ closed, nodes: pts.map((p) => ({ p })) }] }) as DesignObject;
const FILL = obj("F", defaultStitch("fill"), true, [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]]);
const LINE = [[32.2, 23], [33.5, 25.2], [34.6, 27.4], [35.6, 29.6], [36.6, 31.8], [37.6, 34], [38.6, 36.2]];
const MAN = { type: "manual" };
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3;
const pointsOf = (d: StitchDocument, id: string): Vec2[] => {
  const p = planWith(eng, d), k = d.objects.findIndex((o) => o.id === id), out: Vec2[] = [];
  let i0 = -1;
  for (let i = 0; i < p.flags.length; i++) if (p.objects[i] === k && !(p.flags[i] & FLAG.COMMANDS)) { if (i0 < 0) i0 = i; out.push([p.coords[2 * i], p.coords[2 * i + 1]]); }
  // the stitch into its first node from the passage before (joined: the engine does not repeat the point where the
  // passage ends, on the line's first node): that point is the line's first needle point
  const first = d.objects[k]?.paths[0].nodes[0].p as Vec2 | undefined;
  if (i0 > 0 && !(p.flags[i0 - 1] & FLAG.COMMANDS) && first && near([p.coords[2 * i0 - 2], p.coords[2 * i0 - 1]], first) && !(out.length && near(out[0], first))) out.unshift(first);
  return out;
};
const trimsOf = (d: StitchDocument) => { const p = planWith(eng, d); const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };
const sameSeq = (a: Vec2[], b: Vec2[]) => a.length === b.length && a.every((q, i) => near(q, b[i]));
const segSet = (a: Vec2[]) => a.slice(1).map((q, i) => [a[i], q].map((x) => `${x[0].toFixed(3)},${x[1].toFixed(3)}`).sort().join("|")).sort().join(" ");
const run = (x: DesignObject) => {
  const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [FILL, x] };
  const out = optimizeDesignAWith(eng, d0, P).doc;
  return { d0, out, x1: out.objects.find((o) => o.id === "X") };
};

// ma.1
{
  const res = [["plain", MAN], ["long split", { ...MAN, maxLength: 1 }], ["bean", { ...MAN, beanPattern: [1] }]].map(([name, st]) => {
    const a = pointsOf({ ...emptyDoc(), threads: [K], objects: [obj("X", st as object, false, LINE)] }, "X");
    const b = pointsOf({ ...emptyDoc(), threads: [K], objects: [obj("X", st as object, false, [...LINE].reverse())] }, "X");
    return { name, ok: sameSeq(a, [...b].reverse()), n: a.length };
  });
  check(res.every((r) => r.ok), `ma.1 a manual line turned: the same stitches backward (${res.map((r) => `${r.name} ${r.n} points ${r.ok}`).join(", ")})`);
}

// ma.2
{
  const { d0, out, x1 } = run(obj("X", MAN, false, LINE));
  const nodes = x1?.paths[0].nodes.map((n) => n.p as Vec2) ?? [];
  const asDrawn = sameSeq(nodes, LINE as Vec2[]), turned = sameSeq(nodes, [...LINE].reverse() as Vec2[]);
  const pts = pointsOf(out, "X");
  const xs = x1 as (DesignObject & { start?: unknown; end?: unknown }) | undefined;
  check(trimsOf(d0) === 1 && trimsOf(out) === 0 && (asDrawn || turned) && !xs?.start && !xs?.end && sameSeq(pts, nodes),
    `ma.2 t03: the manual line enters the route, no trim between the fill and it, its nodes kept (${out.objects.map((o) => o.id).join(" ")}; trims between objects ${trimsOf(d0)} → ${trimsOf(out)}; ${asDrawn ? "as drawn" : turned ? "turned" : "changed"}; needle points = nodes ${sameSeq(pts, nodes)})`);
}

// ma.3
{
  const { d0, out, x1 } = run(obj("X", MAN, true, LINE));
  const before = pointsOf(d0, "X"), after = pointsOf(out, "X");
  check(trimsOf(out) === 0 && !!x1 && segSet(before) === segSet(after) && !near(after[0], after[after.length - 1]),
    `ma.3 a manual line marked closed: taken open, as the engine sews it, whole (${out.objects.map((o) => o.id).join(" ")}; ${before.length} → ${after.length} points, same stitches ${segSet(before) === segSet(after)})`);
}

// ma.4
{
  const { d0, out } = run(obj("X", { ...MAN, maxLength: 1, beanPattern: [1] }, false, LINE));
  const before = pointsOf(d0, "X"), after = pointsOf(out, "X");
  check(trimsOf(out) === 0 && segSet(before) === segSet(after),
    `ma.4 a maximum length and a bean pattern: the same stitches, sewn in the route (${before.length} → ${after.length} points; trims between objects ${trimsOf(d0)} → ${trimsOf(out)})`);
}

// ma.5: drawn from its far end: the route turns it (it starts at the node near the fill), nodes reversed exactly
{
  const back = [...LINE].reverse();
  const { d0, out, x1 } = run(obj("X", MAN, false, back));
  const nodes = x1?.paths[0].nodes.map((n) => n.p as Vec2) ?? [];
  const pts = pointsOf(out, "X");
  check(trimsOf(out) === 0 && sameSeq(nodes, LINE as Vec2[]) && sameSeq(pts, nodes) && segSet(pointsOf(d0, "X")) === segSet(pts),
    `ma.5 drawn from its far end: sewn turned, its nodes reversed, the same stitches (${out.objects.map((o) => o.id).join(" ")}; first node ${nodes[0]?.join(";")}; trims between objects ${trimsOf(d0)} → ${trimsOf(out)})`);
}

done("manuali");
