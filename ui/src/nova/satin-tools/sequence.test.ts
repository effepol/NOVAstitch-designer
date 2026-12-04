// Module m, part 2 — the sewing sequence: tests m.14 and m.16 (contract, «m
// parte 2», Architect's correction of 30/11), checked on what Filum's engine
// sews. Inside a joined shape the thread is never cut and never jumps, for any
// start and end; every link lies inside a piece sewn after it. A part standing
// apart (the dot of an «i»): two jumps, there and back, from the bar's point
// nearest the dot; the dot sewn before the bar; the running stitches towards
// the jump inside the bar, covered by its satin.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { planSplit, type Line } from "./split";
import { A_CUTS, arc, letterA } from "./fixtures";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const plan = (d: StitchDocument) => engine.plan(JSON.stringify(d)) as Plan;
const JUMP = 1;
const TRIM = 2;

const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const fill = (id: string, paths: SubPath[]): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths,
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
const docOf = (o: DesignObject): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [o] });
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
    const b = poly[(i + 1) % poly.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
    best = Math.min(best, Math.hypot(a[0] + e[0] * t - q[0], a[1] + e[1] * t - q[1]));
  }
  return best;
};
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...o.paths[1].nodes.map((n) => n.p).reverse()];
const inPiece = (o: DesignObject, q: Vec2, tol = 0.05) => insidePoly(outline(o), q) || distTo(outline(o), q) <= tol;
/** Points along a polyline, every 0.1 mm. */
function samples(pts: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1));
    for (let k = 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
/** Jumps (and trims) between the first and the last stitch of the design: runs of flagged records counted once. */
function commands(p: Plan): { jumps: number; trims: number; at: number[] } {
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (JUMP | TRIM | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (JUMP | TRIM)) first++;
  let jumps = 0;
  let trims = 0;
  const at: number[] = [];
  for (let i = first; i < n; i++) {
    const f = p.flags[i];
    if (f & TRIM) trims++;
    if (f & JUMP && !(p.flags[i - 1] & JUMP)) {
      jumps++;
      at.push(i);
    }
  }
  return { jumps, trims, at };
}
/** First and last needle point of the design (not jumps). */
function firstLast(p: Plan): [Vec2, Vec2] {
  const idx: number[] = [];
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & (JUMP | TRIM))) idx.push(i);
  const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  return [at(idx[0]), at(idx[idx.length - 1])];
}

// --- m.14 / m.16 on the «A» ---------------------------------------------------
const A = fill("A", [
  ring([
    [0, 0],
    [3, 0],
    [3.9, 3],
    [8.1, 3],
    [9, 0],
    [12, 0],
    [7.5, 15],
    [4.5, 15],
  ]),
  ring([
    [4.5, 5],
    [6, 10],
    [7.5, 5],
  ]),
]);
const CUTS: Line[] = [
  [
    [2.1, 7],
    [9.9, 7],
  ],
  // the crossbar cut off along the legs' flanks (rails rule of 02/12)
  [
    [3.9, 3],
    [4.5, 5],
  ],
  [
    [8.1, 3],
    [7.5, 5],
  ],
];
// start and end at the feet, the top, the crossbar, a leg, and the same piece for both
const SPOTS: Vec2[] = [
  [1.5, 0.5],
  [10.5, 0.5],
  [6, 14.5],
  [5, 4],
  [2.5, 5.5],
];
let combos = 0;
let bad: string[] = [];
let linkBad: string[] = [];
let endsBad: string[] = [];
for (const S of SPOTS)
  for (const E of SPOTS) {
    combos++;
    const r = planSplit(docOf(A), { id: "A", cuts: CUTS, directions: [], start: S, end: E });
    if (!r) {
      bad.push(`${S}→${E}: no result`);
      continue;
    }
    const objs = r.doc.objects;
    const p = plan(r.doc);
    const c = commands(p);
    if (c.jumps || c.trims) bad.push(`${S}→${E}: ${c.jumps} jumps, ${c.trims} trims`);
    // every link inside a piece sewn after it, or along the last stitch of the satin just
    // sewn (decision of 01/12, (c))
    objs.forEach((o, k) => {
      if (o.stitch.type !== "running") return;
      const later = objs.slice(k + 1).filter((x) => x.stitch.type === "satin");
      const prev = objs[k - 1];
      const lastStitch: Vec2[] | null =
        prev && prev.stitch.type === "satin" ? (([i]) => [prev.paths[0].nodes[i].p, prev.paths[1].nodes[i].p])([(prev.stitch as { reverse?: boolean }).reverse ? 0 : prev.paths[0].nodes.length - 1]) : null;
      const along = (q: Vec2) => !!lastStitch && distTo(lastStitch, q) <= 0.1;
      // stretches of 0.3 mm or more count (as the program's warning)
      const open = samples(o.paths[0].nodes.map((n) => n.p)).map((q) => !later.some((x) => inPiece(x, q)) && !along(q));
      let longest = 0;
      for (let i = 0, k2 = 0; i < open.length; i++) longest = Math.max(longest, (k2 = open[i] ? k2 + 1 : 0));
      // (the group's last stitch onto an E within half a millimetre of a testata, 04/12: on the
      // satin's end, where the lock stitches go too)
      const pts = o.paths[0].nodes.map((n) => n.p);
      const toE = k === objs.length - 1 && pts.slice(1).reduce((l, q, i) => l + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0) <= 0.6;
      const out = longest >= 4 && !toE ? open.filter(Boolean) : [];
      // the crossbar is joined to the legs' flanks (rails rule of 02/12): starting or ending
      // in it, a link may have to cross a leg already sewn; never without the warning
      const inBar = (q: Vec2) => q[0] === 5 && q[1] === 4;
      if (out.length && !((inBar(S) || inBar(E)) && r.uncovered > 0)) linkBad.push(`${S}→${E}: ${o.name} (${out.length} points)`);
    });
    // the first stitch in the piece holding the start, the last in the piece holding the end
    const satins = objs.filter((o) => o.stitch.type === "satin");
    const holder = (q: Vec2) => satins.filter((x) => inPiece(x, q, 0));
    const [f, l] = firstLast(p);
    const hs = holder(S);
    const he = holder(E);
    if (!hs.some((x) => inPiece(x, f, 0.3)) || !he.some((x) => inPiece(x, l, 0.3))) endsBad.push(`${S}→${E}: first ${f.map((x) => x.toFixed(1))}, last ${l.map((x) => x.toFixed(1))}`);
  }
check(bad.length === 0, `m.14 «A», ${combos} pairs of start and end: no trim and no jump inside the group${bad.length ? ` (${bad.slice(0, 4).join("; ")})` : ""}`);
check(linkBad.length === 0, `m.14 every link lies inside a piece sewn after it${linkBad.length ? ` (${linkBad.slice(0, 4).join("; ")})` : ""}`);
check(endsBad.length === 0, `m.16 the first stitch is in the piece holding the start, the last in the one holding the end${endsBad.length ? ` (${endsBad.slice(0, 4).join("; ")})` : ""}`);

// --- the «a» (the belly joined to the stem's side): no trim and no jump either. A satin
// ends only at one of its ends, so when the group ends on the belly the step from the
// stem's foot to the belly's end next to it crosses the sewn foot: it stays short.
{
  const spots: Vec2[] = [
    [9, 0.5],
    [3, 10.5],
    [2.8, 3.5],
    [9, 6],
  ];
  const badA: string[] = [];
  const linksA: string[] = [];
  for (const S of spots)
    for (const E of spots) {
      const r = planSplit(docOf(letterA()), { id: "a", cuts: A_CUTS, directions: [], start: S, end: E })!;
      const c = commands(plan(r.doc));
      if (c.jumps || c.trims) badA.push(`${S}→${E}: ${c.jumps} jumps, ${c.trims} trims`);
      const objs = r.doc.objects;
      objs.forEach((o, k) => {
        if (o.stitch.type !== "running") return;
        const later = objs.slice(k + 1).filter((x) => x.stitch.type === "satin");
        const out = samples(o.paths[0].nodes.map((n) => n.p)).filter((q) => !later.some((x) => inPiece(x, q)));
        // samples every 0.1 mm: more than 25 is a stretch over 2.5 mm left uncovered
        if (out.length > 25) linksA.push(`${S}→${E}: ${out.length} points`);
      });
    }
  check(badA.length === 0, `«a», 16 pairs: no trim and no jump inside the group${badA.length ? ` (${badA.slice(0, 3).join("; ")})` : ""}`);
  check(linksA.length === 0, `«a»: links inside a piece sewn after them, but at most 2.5 mm at the stem's foot${linksA.length ? ` (${linksA.slice(0, 4).join("; ")})` : ""}`);
}

// --- m.14 on the «i»: the dot stands apart ---------------------------------------
const I = fill("i", [
  ring([
    [0, 0],
    [2, 0],
    [2, 10],
    [0, 10],
  ]),
  ring(arc([1, 13], 1.1, 0, 360, 32).slice(0, -1)),
]);
const ri = planSplit(docOf(I), { id: "i", cuts: [], directions: [], start: [1, 0.3], end: [1, 9.7] })!;
const io = ri.doc.objects;
const pi = plan(ri.doc);
const ci = commands(pi);
const dotK = io.findIndex((o) => o.stitch.type === "satin" && inPiece(o, [1, 13], 0));
const barK = io.findIndex((o) => o.stitch.type === "satin" && inPiece(o, [1, 5], 0));
check(dotK >= 0 && barK >= 0, "«i»: the bar and the dot are two satins");
check(ci.jumps === 2, `m.14 «i»: two jumps, there and back (${ci.jumps})`);
check(dotK < barK, "m.14 «i»: the dot is sewn before the bar");
// the jumps leave from, and come back to, the bar's point nearest the dot (its top end)
const at = (i: number): Vec2 => [pi.coords[2 * i], pi.coords[2 * i + 1]];
const before = (i: number) => {
  let k = i - 1;
  while (k > 0 && pi.flags[k] & (JUMP | TRIM)) k--;
  return at(k);
};
const afterJump = (i: number) => {
  let k = i;
  while (k < pi.flags.length - 1 && pi.flags[k] & (JUMP | TRIM)) k++;
  return at(k);
};
const [j1, j2] = ci.at;
const from1 = j1 !== undefined ? before(j1) : ([NaN, NaN] as Vec2);
const to2 = j2 !== undefined ? afterJump(j2) : ([NaN, NaN] as Vec2);
check(from1[1] > 9 && to2[1] > 9, `m.14 «i»: the jumps leave from the bar's end nearest the dot and come back there (${from1.map((x) => x.toFixed(1))} / ${to2.map((x) => x.toFixed(1))})`);
// the running stitches towards the jump (before the object that jumps) lie in the bar, covered by its satin sewn after
const jumpK = io.findIndex((o) => o.link === "jump");
const runsBefore = io.slice(0, jumpK + 1).filter((o) => o.stitch.type === "running");
const outBar = runsBefore.flatMap((o) => samples(o.paths[0].nodes.map((n) => n.p))).filter((q) => !inPiece(io[barK], q));
check(jumpK >= 0 && jumpK < dotK && runsBefore.length > 0 && outBar.length === 0, `m.14 «i»: the running stitches towards the jump stay inside the bar (${outBar.length} outside)`);
check(barK > dotK && io.slice(barK + 1).every((o) => o.stitch.type !== "running" || samples(o.paths[0].nodes.map((n) => n.p)).every((q) => inPiece(io[barK], q))), "m.14 «i»: the bar's satin is sewn after them and covers them");

done("module m — sequence");
