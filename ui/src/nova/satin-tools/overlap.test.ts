// Module m — the Overlap corner (contract, «Correzioni della build 0.3.0-2», point 7,
// and «Branching invisibile all'utente», 03/12): a fourth button beside Normale,
// Mitred and Capped. No cut: each arm goes on to the corner's outer tip, the two
// overlapping in the corner. Like Mitred and Capped, a group sewn as one object
// with one start and one end (the rules of m parte 3). Choosing Normale, Mitred
// or Capped on the group again replaces it.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { railMap } from "../../lib/nodeOps";
import { registerSatinToolCommands } from "./commands";
import { splitGroupState } from "./group";
import { cornerStyleOf } from "./corners";
import { satinOutline } from "./outline";
import type { Line } from "./split";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const s = () => useStore.getState();
const doc = () => s().doc;
const off = registerSatinToolCommands();

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const rad = (d: number) => (d * Math.PI) / 180;

const W = 4;
const h = W / 2;
function start(o: DesignObject): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [o] };
  s().setDoc(d);
  s().select([o.id]);
}
/** A centre-line satin («su percorso») through the points, W wide. */
function centreSatin(id: string, pts: Vec2[]): DesignObject {
  return {
    id,
    name: id,
    thread: "T1",
    visible: true,
    locked: false,
    paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
    stitch: { type: "satin", width: W, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
}
/** Where two lines (point, direction) meet. */
const meet = (p: Vec2, u: Vec2, q: Vec2, v: Vec2): Vec2 => add(p, mul(u, cross(sub(q, p), v) / cross(u, v)));
function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, t] = [poly[i], poly[j]];
    if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
const distTo = (poly: Vec2[], q: Vec2) => {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const e = sub(poly[(i + 1) % poly.length], a);
    const t = Math.max(0, Math.min(1, dot(sub(q, a), e) / (dot(e, e) || 1)));
    best = Math.min(best, len(sub(add(a, mul(e, t)), q)));
  }
  return best;
};
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...o.paths[1].nodes.map((n) => n.p).reverse()];
const satins = () => doc().objects.filter((o) => o.stitch.type === "satin");
const groups = (): SplitGroup[] => doc().nova?.splitGroups ?? [];
/** Rungs fanning from one point (two in a row on the same rail point). */
function fans(o: DesignObject): number {
  const m = railMap(o.paths[0], o.paths[1]);
  if (!m) return Infinity;
  const r0 = o.paths[0].nodes.map((n) => n.p);
  const r1 = o.paths[1].nodes.map((n) => n.p);
  let n = 0;
  for (let i = 1; i < r0.length; i++) if (len(sub(r0[i], r0[i - 1])) < 1e-3 || len(sub(r1[m.at(i)], r1[m.at(i - 1)])) < 1e-3) n++;
  return n;
}
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
/** Jumps and trims between the design's first and last stitch. */
function breaks(d: StitchDocument): number {
  const p = engine.plan(JSON.stringify(d)) as Plan;
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (1 | 2 | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (1 | 2)) first++;
  let k = 0;
  for (let i = first; i < n; i++) if (p.flags[i] & 2 || (p.flags[i] & 1 && !(p.flags[i - 1] & 1))) k++;
  return k;
}

for (const angle of [60, 90]) {
  // arm 1 along the x axis into V, arm 2 out at `angle`
  const V: Vec2 = [0, 0];
  const A1: Vec2 = [20, 0];
  const d2: Vec2 = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const A2: Vec2 = mul(d2, 20);
  const d1: Vec2 = [-1, 0]; // arm 1's way into the corner
  const n1: Vec2 = [0, 1];
  const n2: Vec2 = [-d2[1], d2[0]];
  // the inner side of each arm is the one towards the other arm
  const s1 = Math.sign(dot(n1, d2));
  const s2 = Math.sign(dot(n2, mul(d1, -1)));
  const INNER = meet(mul(n1, s1 * h), d1, mul(n2, s2 * h), d2);
  const OUTER = meet(mul(n1, -s1 * h), d1, mul(n2, -s2 * h), d2);
  // where each arm's inner side, carried on, meets the other arm's outer side
  const X = meet(INNER, d1, mul(n2, -s2 * h), d2);
  const Y = meet(INNER, d2, mul(n1, -s1 * h), d1);
  const zone = [INNER, X, OUTER, Y];

  for (const [kind, make] of [
    ["su percorso", () => centreSatin("S", [A1, V, A2])],
    [
      "a forma",
      (): DesignObject => {
        const o = centreSatin("S", [A1, V, A2]);
        const ring = satinOutline(o)!;
        // the same outline as two rails by hand: the inner side and the outer side
        const ii = ring.findIndex((p) => len(sub(p, INNER)) < 1e-6);
        const oi = ring.findIndex((p) => len(sub(p, OUTER)) < 1e-6);
        const inner: Vec2[] = [add(A1, mul(n1, s1 * h)), INNER, add(A2, mul(n2, s2 * h))];
        const outer: Vec2[] = [add(A1, mul(n1, -s1 * h)), OUTER, add(A2, mul(n2, -s2 * h))];
        void ii;
        void oi;
        return { ...o, paths: [inner, outer].map((r) => ({ closed: false, nodes: r.map((p) => ({ p })) })) };
      },
    ],
  ] as [string, () => DesignObject][]) {
    const tag = `Overlap ${angle}° (${kind})`;
    start(make());
    const source = satinOutline(doc().objects[0])!;
    runCommand("m.corners.apply", { id: "S", style: "overlap" });
    const g = groups()[0];
    const ps = satins();
    check(!!g && groups().length === 1 && ps.length === 2 && ps.every((o) => o.group === g.id), `${tag}: one group of two arms (${ps.length})`);
    if (!g || ps.length !== 2) continue;
    check(splitGroupState(doc(), g).state === "ok" && breaks(doc()) === 0, `${tag}: one object with one start and one end, no jump and no trim (${breaks(doc())})`);
    check(doc().objects[0].stitch.type !== "satin", `${tag}: the contour underlay first`);
    check(g.cuts.length === 0 && (g.laps ?? []).length === 1, `${tag}: no cut (${g.cuts.length} cuts, ${(g.laps ?? []).length} overlap corner)`);
    check(cornerStyleOf(doc(), ps[0].id) === "overlap", `${tag}: the buttons show «Overlap»`);
    check(ps.every((o) => distTo(outline(o), OUTER) < 1e-3), `${tag}: each arm reaches the corner's outer tip`);
    check(ps.every((o) => outline(o).every((q) => insidePoly(source, q) || distTo(source, q) < 1e-3)), `${tag}: each arm stays inside the satin's outline`);
    check(ps.every((o) => fans(o) === 0), `${tag}: no fan (${ps.map(fans).join(", ")})`);
    // the area sewn by both arms: in the corner, and the whole corner
    let both = 0;
    let stray = 0;
    let missed = 0;
    for (let x = -8.013; x < 21; x += 0.1)
      for (let y = -8.017; y < 21; y += 0.1) {
        const q: Vec2 = [x, y];
        if (!insidePoly(source, q)) continue;
        const k = ps.filter((o) => insidePoly(outline(o), q)).length;
        const inZone = insidePoly(zone, q);
        if (k === 2) {
          both++;
          if (!inZone && distTo(zone, q) > 0.05) stray++;
        }
        if (inZone && distTo(zone, q) > 0.05 && k < 2) missed++;
      }
    check(both > 0 && stray === 0 && missed === 0, `${tag}: the arms overlap in the corner, between the inner vertex, the tip and where each arm's inner side meets the other's outer side (${both} points, ${stray} outside it, ${missed} of it sewn once)`);
    // one Annulla brings the satin back
    const past = s().past.length;
    s().undo();
    check(doc().objects.length === 1 && doc().objects[0].id === "S" && s().past.length === past - 1, `${tag}: one Annulla brings the satin back`);
  }

  // choosing again on the group: another style replaces the Overlap, a cut drawn by hand stays
  start(centreSatin("S", [A1, V, A2]));
  runCommand("m.corners.apply", { id: "S", style: "overlap" });
  const hand: Line = [
    [12, -3],
    [12, 3],
  ];
  const g0 = groups()[0];
  runCommand("m.split.edit", { group: g0.id, cuts: [hand], rungs: g0.rungs });
  check((groups()[0].laps ?? []).length === 1 && satins().length === 3, `${angle}°: a cut by hand on the group keeps the Overlap corner (${satins().length} pieces)`);
  for (const style of ["mitred", "capped", "normal", "overlap"] as const) {
    runCommand("m.corners.apply", { id: satins()[0].id, style });
    const g = groups()[0];
    const laps = g.laps ?? [];
    const handKept = g.cuts.some((c) => (len(sub(c[0], hand[0])) < 1e-3 && len(sub(c[1], hand[1])) < 1e-3) || (len(sub(c[0], hand[1])) < 1e-3 && len(sub(c[1], hand[0])) < 1e-3));
    check(cornerStyleOf(doc(), satins()[0].id) === style && (style === "overlap" ? laps.length === 1 : laps.length === 0) && handKept, `${angle}°: «${style}» chosen on the group replaces the corner's style, the hand cut stays (${laps.length} overlap corners)`);
  }
}

off();
done("module m — the Overlap corner");
