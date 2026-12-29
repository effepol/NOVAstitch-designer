// The wider rule (decision of 05/12): a piece that is no column as the cuts' angles say is
// saved when some faces of its cuts, ends today, can be its rails: the straightest first, as
// few as will do, in a fixed order. Only true columns are saved: every rung sewn lies in the
// piece (within 0.05 mm) and no fan. The 30° stay; a piece with no cut is not touched (the «t»
// with no cut stays red); the letters a, b, k, t come out the same as without the rule.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { railMap } from "../../lib/nodeOps";
import { planSplit, regionsOf, setWiderRule, SIDE_DEG, type Line, type SplitPlan } from "./split";
import { A3_CUTS, A3_HOLE, A3_OUT, arc, B_CUTS, B_HOLE, B_OUT, K_CUTS, K_OUT, shape, T_CUTS, T_OUT } from "./fixtures";
import tribal from "./tribal.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const THREADS = [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }];
const docOf = (o: DesignObject): StitchDocument => ({ ...emptyDoc(), threads: THREADS, objects: [o] });
const satins = (p: SplitPlan) => p.doc.objects.filter((o) => o.stitch.type === "satin");

/** Rungs fanning out from one point (as in rails.test): two rungs in a row on one point of a rail. */
function fans(o: DesignObject): number {
  const m = railMap(o.paths[0], o.paths[1]);
  if (!m) return Infinity;
  const r0 = o.paths[0].nodes.map((n) => n.p);
  const r1 = o.paths[1].nodes.map((n) => n.p);
  let n = 0;
  for (let i = 1; i < r0.length; i++) {
    const q = r1[m.at(i)];
    const p = r1[m.at(i - 1)];
    if (Math.hypot(r0[i][0] - r0[i - 1][0], r0[i][1] - r0[i - 1][1]) < 1e-3 || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-3) n++;
  }
  return n;
}
/** The needle points of the satins (no underlay) outside the shape, beyond `tol` from its edge. */
function needlesOut(shapeObj: DesignObject, p: SplitPlan, tol = 0.15): number {
  const bare = (o: DesignObject): DesignObject => (o.stitch.type === "satin" ? { ...o, stitch: { ...o.stitch, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false, underlayAuto: false, pullComp: 0, pullCompPct: 0, maxStitchLength: 50 } as DesignObject["stitch"] } : o);
  const d = { ...p.doc, objects: p.doc.objects.map(bare) };
  const pl = engine.plan(JSON.stringify(d)) as Plan;
  const kinds = d.objects.map((o) => o.stitch.type);
  const rings = regionsOf(shapeObj).flatMap((g) => [g.outer, ...g.holes].map((r) => r.map((v) => v.p)));
  const inside = (q: Vec2) => {
    let c = false;
    for (const r of rings)
      for (let i = 0, j = r.length - 1; i < r.length; j = i++)
        if (r[i][1] > q[1] !== r[j][1] > q[1] && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    return c;
  };
  const near = (q: Vec2) =>
    rings.some((r) =>
      r.some((a, i) => {
        const b = r[(i + 1) % r.length];
        const e = [b[0] - a[0], b[1] - a[1]];
        const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
        return Math.hypot(a[0] + e[0] * t - q[0], a[1] + e[1] * t - q[1]) <= tol;
      }),
    );
  let out = 0;
  for (let i = 0; i < pl.flags.length; i++) {
    if (pl.flags[i] !== 0 || kinds[pl.objects[i]] !== "satin") continue;
    const q: Vec2 = [pl.coords[2 * i], pl.coords[2 * i + 1]];
    if (!inside(q) && !near(q)) out++;
  }
  return out;
}

check(SIDE_DEG === 30, "the 30° stay");

// --- the capital «B» drawn as one line (05/12): the pink cut at five slopes ------------------
const C1: Vec2 = [4, 4.25];
const C2: Vec2 = [3.5, 10.25];
const [R1, R2] = [4.25, 3.75];
const dd = Math.hypot(C2[0] - C1[0], C2[1] - C1[1]);
const aa = (R1 * R1 - R2 * R2 + dd * dd) / (2 * dd);
const hh = Math.sqrt(R1 * R1 - aa * aa);
const [ux, uy] = [(C2[0] - C1[0]) / dd, (C2[1] - C1[1]) / dd];
const X: Vec2 = [C1[0] + aa * ux + hh * uy, C1[1] + aa * uy - hh * ux];
const ang = (c: Vec2, p: Vec2) => (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
const BB = shape("B", [
  [[0, 0], ...arc(C1, R1, -90, ang(C1, X), 40), ...arc(C2, R2, ang(C2, X), 90, 40).slice(1), [0, 14]],
  [[2, 2], ...arc([4, 4.25], 2.25, -90, 90, 30), [2, 6.5]],
  [[2, 8.5], ...arc([3.5, 10.25], 1.75, -90, 90, 30), [2, 12]],
]);
for (const g of [-90, -72, -54, -36, -24]) {
  // green: along the stem at the bar; pink: from the upper counter to the point between the bellies
  const cuts: Line[] = [
    [
      [2, 6.5],
      [2, 8.5],
    ],
    [[3.5 + 1.75 * Math.cos((g * Math.PI) / 180), 10.25 + 1.75 * Math.sin((g * Math.PI) / 180)], X],
  ];
  const p = planSplit(docOf(BB), { id: "B", cuts, directions: [] });
  check(!!p && p.blocked.length === 0 && p.parts === 1, `«B», pink cut from ${g}°: one column (${p?.parts} pieces, ${p?.blocked.length} red)`);
  if (p && !p.blocked.length) check(satins(p).every((o) => fans(o) === 0) && needlesOut(BB, p) === 0, `«B», pink cut from ${g}°: no fan, every needle point in the B`);
}

// --- the letters: the same pieces with the rule as without it --------------------------------
const key = (p: SplitPlan | null) => p && JSON.stringify({ blocked: p.blocked.map((b) => b.outline), made: satins(p).map((o) => o.paths.map((sp) => sp.nodes.map((n) => n.p))) });
const LETTERS: [string, DesignObject, Line[], Vec2 | null, Vec2 | null][] = [
  ["k", shape("k", [K_OUT]), K_CUTS, [1, 14], [7.75, 0]],
  ["b", shape("b", [B_OUT, B_HOLE]), B_CUTS, [1, 13.5], [1, 0.5]],
  ["a", shape("a", [A3_OUT, A3_HOLE]), A3_CUTS, null, null],
  ["t", shape("t", [T_OUT]), T_CUTS, [1, 13.5], [4, -1]],
];
for (const [name, o, cuts, S, E] of LETTERS) {
  setWiderRule(false);
  const before = planSplit(docOf(o), { id: o.id, cuts, directions: [], start: S, end: E });
  setWiderRule(true);
  const after = planSplit(docOf(o), { id: o.id, cuts, directions: [], start: S, end: E });
  check(!!after && key(after) === key(before), `«${name}»: the same pieces as without the rule`);
}
// a piece with no cut is not touched: the «t» with no cut stays red (rails.test)
const t0 = planSplit(docOf(shape("t", [T_OUT])), { id: "t", cuts: [], directions: [] });
check(!!t0 && t0.blocked.length === 1 && t0.parts === 0, "the «t» with no cut stays red");

// --- the tribal shape (the human decision-maker, 05/12), his cuts and the two symmetric variants --------
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set; sinistra: Set; destra: Set };
const TRI: DesignObject = { ...shape("tri", []), paths: T.paths };
for (const name of ["sua", "sinistra", "destra"] as const) {
  const p = planSplit(docOf(TRI), { id: "tri", cuts: T[name].cuts, directions: T[name].directions });
  const f = p ? satins(p).map(fans) : [];
  check(!!p && p.blocked.length === 0 && p.parts > 10, `tribale ${name}: no red piece (${p?.parts} columns, ${p?.blocked.length} red, ${p?.uncovered} links uncovered)`);
  if (p) check(f.every((x) => x === 0), `tribale ${name}: no fan in any column (${f.filter((x) => x).length} with a fan)`);
  if (p) {
    const out = needlesOut(TRI, p);
    check(out === 0, `tribale ${name}: every needle point in the shape (${out} outside)`);
  }
}
done("Dividi e dirigi: the wider rule");
