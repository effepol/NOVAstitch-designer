// NOVAstitch (module m, B115 / B138, rev 2848 / 2938; the human decision-maker's yes to the sketch): the pen. A centre
// line with a width at each node becomes a satin column with two rails and rungs:
// - between two nodes the width goes smoothly from one to the other (an ease, not a straight ramp);
// - each end is round (the rails close round it) or flat (cut square on the centre line);
// - a node where the line turns a corner is a sharp corner («spigolo vivo»: the outside meets in a point, up to a limit)
//   or a round one (the outside goes round the node); inside, the two sides are cut where they cross;
// - where the line bends tighter than half its width the stitches overlap inside: told, node by node, not changed.
// The column it gives is a satin like any other (rails, rungs): what comes after (variety, underlay, corners, «Dividi
// e dirigi», Ottimizza) treats it so. The line and the widths are kept on the object to open it again (penRecord.ts).

import type { SubPath, Vec2 } from "../../types";
import { cubicAt, segmentOf, vdist } from "../../lib/bezier";
import { satinPaths, type RailsAndRungs } from "../../lib/convert";

export type PenCap = "round" | "flat";

/** What the pen draws: the centre line (open), a width (mm) for each of its nodes, the two ends, the sharp corners. */
export interface PenShape {
  line: SubPath;
  widths: number[];
  start: PenCap;
  end: PenCap;
  /** Nodes (by index) sewn as a sharp corner; the other corner nodes are round. */
  sharp?: number[];
}

/** A node where the line bends tighter than half its width: the smallest radius there, and half the width. */
export interface PenTight {
  node: number;
  radius: number;
  half: number;
}

export interface PenColumn extends RailsAndRungs {
  tight: PenTight[];
}

/** Step along the line (mm). */
const STEP = 0.25;
/** A node turns a corner when its two directions differ by more than this (radians, 20°). */
const CORNER = (20 * Math.PI) / 180;
/** The point of a sharp corner reaches at most this many half widths from the node (beyond: cut flat). */
const MITER = 4;

const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const unit = (a: Vec2): Vec2 => {
  const l = Math.hypot(a[0], a[1]);
  return l > 1e-12 ? [a[0] / l, a[1] / l] : [1, 0];
};
/** The left of a direction (y down, as on the canvas: the left as the line is drawn). */
const left = (d: Vec2): Vec2 => [d[1], -d[0]];
const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/** Where segments a0-a1 and b0-b1 cross (both within), or null. */
function crossing(a0: Vec2, a1: Vec2, b0: Vec2, b1: Vec2): Vec2 | null {
  const r = sub(a1, a0), s = sub(b1, b0), d = cross(r, s);
  if (Math.abs(d) < 1e-12) return null;
  const q = sub(b0, a0);
  const t = cross(q, s) / d, u = cross(q, r) / d;
  return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? add(a0, mul(r, t)) : null;
}

/** Where the lines through a (direction da) and b (direction db) meet, or null when parallel. */
function meet(a: Vec2, da: Vec2, b: Vec2, db: Vec2): Vec2 | null {
  const d = cross(da, db);
  if (Math.abs(d) < 1e-9) return null;
  return add(a, mul(da, cross(sub(b, a), db) / d));
}

type Sample = { p: Vec2; w: number; node?: number };

/** The line in steps, each with its width; `node` marks the samples on a node. */
function samples(s: PenShape): Sample[] {
  const nodes = s.line.nodes;
  const out: Sample[] = [{ p: nodes[0].p, w: s.widths[0], node: 0 }];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const c = segmentOf(s.line, i);
    // the segment's length, then as many steps as it takes, the width by the share of the length done
    const fine: Vec2[] = [];
    for (let k = 0; k <= 32; k++) fine.push(cubicAt(c, k / 32));
    const cum = [0];
    for (let k = 1; k < fine.length; k++) cum.push(cum[k - 1] + vdist(fine[k], fine[k - 1]));
    const len = cum[cum.length - 1];
    const n = Math.max(2, Math.ceil(len / STEP));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const at = k === n ? nodes[i + 1].p : cubicAt(c, t);
      // share of the length at t (from the fine table)
      const f = t * 32, j = Math.min(31, Math.floor(f));
      const done = len > 0 ? (cum[j] + (cum[j + 1] - cum[j]) * (f - j)) / len : t;
      out.push({ p: at, w: s.widths[i] + (s.widths[i + 1] - s.widths[i]) * ease(done), ...(k === n ? { node: i + 1 } : {}) });
    }
  }
  return out.filter((x, i, a) => !i || vdist(x.p, a[i - 1].p) > 1e-6 || x.node !== undefined);
}

/** The direction the line leaves and enters each node with (from its handles, else from the next point). */
function directionsAt(s: PenShape, i: number): { into: Vec2 | null; out: Vec2 | null } {
  const nodes = s.line.nodes;
  const n = nodes[i];
  const into = i > 0 ? unit(sub(n.p, vdist(n.i ?? n.p, n.p) > 1e-6 ? n.i! : vdist(nodes[i - 1].o ?? nodes[i - 1].p, n.p) > 1e-6 ? (nodes[i - 1].o ?? nodes[i - 1].p) : nodes[i - 1].p)) : null;
  const out = i + 1 < nodes.length ? unit(sub(vdist(n.o ?? n.p, n.p) > 1e-6 ? n.o! : vdist(nodes[i + 1].i ?? nodes[i + 1].p, n.p) > 1e-6 ? (nodes[i + 1].i ?? nodes[i + 1].p) : nodes[i + 1].p, n.p)) : null;
  return { into, out };
}

/** The corner nodes: where the line changes direction by more than CORNER. */
function cornerNodes(s: PenShape): Set<number> {
  const out = new Set<number>();
  for (let i = 1; i + 1 < s.line.nodes.length; i++) {
    const { into, out: o } = directionsAt(s, i);
    if (into && o && Math.acos(Math.max(-1, Math.min(1, into[0] * o[0] + into[1] * o[1]))) > CORNER) out.add(i);
  }
  return out;
}

/** The two sides of a run of samples with no corner inside: each point offset by half its width. */
function sides(run: Sample[]): [Vec2[], Vec2[]] {
  const l: Vec2[] = [], r: Vec2[] = [];
  for (let i = 0; i < run.length; i++) {
    const a = run[Math.max(0, i - 1)].p, b = run[Math.min(run.length - 1, i + 1)].p;
    const n = left(unit(sub(b, a)));
    l.push(add(run[i].p, mul(n, run[i].w / 2)));
    r.push(sub(run[i].p, mul(n, run[i].w / 2)));
  }
  return [l, r];
}

/** Join side `b` after side `a` at a corner node `at` of half width `h`: inside, both cut where they cross; outside, a
 *  point (sharp) or an arc round the node (round). */
function join(a: Vec2[], b: Vec2[], at: Vec2, h: number, sharp: boolean): Vec2[] {
  // inside: the last stretch of a crosses the first of b
  const reach = Math.max(8, Math.ceil((h * 6) / STEP));
  for (let i = a.length - 2; i >= Math.max(0, a.length - 1 - reach); i--)
    for (let j = 0; j < Math.min(b.length - 1, reach); j++) {
      const x = crossing(a[i], a[i + 1], b[j], b[j + 1]);
      if (x) return [...a.slice(0, i + 1), x, ...b.slice(j + 1)];
    }
  // outside
  const ea = a[a.length - 1], sb = b[0];
  const da = unit(sub(ea, a[Math.max(0, a.length - 2)])), db = unit(sub(b[Math.min(b.length - 1, 1)], sb));
  if (sharp) {
    const m = meet(ea, da, sb, db);
    if (m && vdist(m, at) <= MITER * h) return [...a, m, ...b];
    return [...a, ...b];
  }
  const a0 = Math.atan2(ea[1] - at[1], ea[0] - at[0]);
  let a1 = Math.atan2(sb[1] - at[1], sb[0] - at[0]);
  // the short way round, on the outside
  while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
  while (a1 - a0 < -Math.PI) a1 += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil((Math.abs(a1 - a0) * h) / STEP));
  const arc: Vec2[] = [];
  for (let k = 1; k < steps; k++) {
    const t = a0 + ((a1 - a0) * k) / steps;
    arc.push([at[0] + Math.cos(t) * h, at[1] + Math.sin(t) * h]);
  }
  return [...a, ...arc, ...b];
}

/** A round end: from the tip round to the side, on each side (the tip itself a little open, so the rails do not touch). */
function roundEnd(p: Vec2, d: Vec2, h: number): [Vec2[], Vec2[]] {
  const n = left(d);
  const l: Vec2[] = [], r: Vec2[] = [];
  const top = (85 * Math.PI) / 180;
  const steps = Math.max(3, Math.ceil((top * h) / STEP));
  for (let k = 0; k < steps; k++) {
    const t = top * (1 - k / steps);
    const back = mul(d, -Math.sin(t) * h);
    l.push(add(add(p, back), mul(n, Math.cos(t) * h)));
    r.push(add(add(p, back), mul(n, -Math.cos(t) * h)));
  }
  return [l, r];
}

/** The circle through three points: its radius (Infinity when they are in a line). */
function radius(a: Vec2, b: Vec2, c: Vec2): number {
  const d = Math.abs(cross(sub(b, a), sub(c, a)));
  return d < 1e-12 ? Infinity : (vdist(a, b) * vdist(b, c) * vdist(c, a)) / (2 * d);
}

/** How many times a segment from a to b crosses the polyline; through a point of the polyline counts as not
 *  crossing at all (-1), as the program's own check of the rungs (lib/shapeCheck) counts it. */
function hits(a: Vec2, b: Vec2, line: Vec2[]): number {
  let n = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const x = crossing(a, b, line[i], line[i + 1]);
    if (!x) continue;
    if (vdist(x, line[i]) < 1e-6 || vdist(x, line[i + 1]) < 1e-6) return -1;
    n++;
  }
  return n;
}

/** The rung from a to b moved by half a step along the line (direction d): the rails' points are offsets of the
 *  samples, so a rung right on a sample would pass through a point of each rail. */
function between(a: Vec2, b: Vec2, d: Vec2): [Vec2, Vec2] {
  const o = mul(d, STEP / 2);
  return [add(a, o), add(b, o)];
}

const mid = (a: Vec2, b: Vec2): Vec2 => mul(add(a, b), 0.5);

/** A rung from a to b, lengthened about its middle by `k`. */
function longer(a: Vec2, b: Vec2, k: number): [Vec2, Vec2] {
  const m = mul(add(a, b), 0.5);
  return [add(m, mul(sub(a, m), k)), add(m, mul(sub(b, m), k))];
}

/** The pen's column: the two rails, the rungs (one at each node, two on a round end) and the tight bends. Null when
 *  the line has fewer than two nodes, the widths do not match its nodes, or a width is not above zero. */
export function penColumn(s: PenShape): PenColumn | null {
  const nodes = s.line.nodes;
  if (nodes.length < 2 || s.widths.length !== nodes.length || s.widths.some((w) => !(w > 0)) || s.line.closed) return null;
  const all = samples(s);
  if (all.length < 2) return null;
  const corners = cornerNodes(s);
  const sharp = new Set(s.sharp ?? []);
  // runs between corner nodes, each with its own sides
  const runs: Sample[][] = [[]];
  for (const x of all) {
    runs[runs.length - 1].push(x);
    if (x.node !== undefined && corners.has(x.node)) runs.push([x]);
  }
  let L: Vec2[] = [], R: Vec2[] = [];
  for (const run of runs) {
    if (run.length < 2) continue;
    const [l, r] = sides(run);
    if (!L.length) {
      L = l;
      R = r;
      continue;
    }
    const node = run[0].node!;
    const h = run[0].w / 2;
    L = join(L, l, run[0].p, h, sharp.has(node));
    R = join(R, r, run[0].p, h, sharp.has(node));
  }
  // the ends
  const rungs: [Vec2, Vec2][] = [];
  const d0 = unit(sub(all[1].p, all[0].p)), d1 = unit(sub(all[all.length - 1].p, all[all.length - 2].p));
  const h0 = s.widths[0] / 2, h1 = s.widths[nodes.length - 1] / 2;
  if (s.start === "round") {
    const [l, r] = roundEnd(all[0].p, d0, h0);
    L = [...l, ...L];
    R = [...r, ...R];
    const k = Math.floor(l.length / 2);
    rungs.push(longer(mid(l[k], l[k + 1]), mid(r[k], r[k + 1]), 1.2));
  }
  if (s.end === "round") {
    const [l, r] = roundEnd(all[all.length - 1].p, mul(d1, -1), h1);
    // the same round end seen from the other way: the left of the way back is the right of the line
    L = [...L, ...r.reverse()];
    R = [...R, ...l.reverse()];
    const k = Math.floor(l.length / 2);
    rungs.push(longer(mid(r[r.length - 1 - k], r[r.length - 2 - k]), mid(l[l.length - 1 - k], l[l.length - 2 - k]), 1.2));
  }
  // a rung across each node (lengthened a little, so it crosses both rails)
  for (const x of all) {
    if (x.node === undefined) continue;
    const i = all.indexOf(x);
    const a = all[Math.max(0, i - 1)].p, b = all[Math.min(all.length - 1, i + 1)].p;
    const n = left(unit(sub(b, a)));
    const h = (x.w / 2) * 1.2;
    const d = i + 1 < all.length ? unit(sub(all[i + 1].p, x.p)) : unit(sub(a, x.p));
    rungs.push(between(add(x.p, mul(n, h)), sub(x.p, mul(n, h)), d));
  }
  const kept = rungs.filter(([a, b]) => hits(a, b, L) === 1 && hits(a, b, R) === 1);
  // the tight bends: the radius of the centre line against half the width, by the nearest node (not across a corner)
  const tight = new Map<number, PenTight>();
  const nearest = (i: number) => {
    let best = 0, bd = Infinity;
    nodes.forEach((n, k) => {
      const dd = vdist(n.p, all[i].p);
      if (dd < bd) (bd = dd), (best = k);
    });
    return best;
  };
  const gap = Math.max(1, Math.round(0.5 / STEP));
  for (let i = gap; i + gap < all.length; i++) {
    const mid = all[i];
    if (mid.node !== undefined && corners.has(mid.node)) continue;
    if ([...Array(2 * gap + 1).keys()].some((k) => k !== gap && all[i - gap + k].node !== undefined && corners.has(all[i - gap + k].node!))) continue;
    const r = radius(all[i - gap].p, mid.p, all[i + gap].p);
    if (r >= mid.w / 2) continue;
    const node = nearest(i);
    const was = tight.get(node);
    if (!was || r < was.radius) tight.set(node, { node, radius: r, half: mid.w / 2 });
  }
  return { rails: [L, R], rungs: kept, tight: [...tight.values()].sort((a, b) => a.node - b.node) };
}

/** The satin paths the pen gives for `shape` (two rails, then the rungs), with the tight bends and the widest width;
 *  null when it gives no column. */
export function penPaths(shape: PenShape): { paths: SubPath[]; tight: PenTight[]; width: number } | null {
  const c = penColumn(shape);
  if (!c) return null;
  return { paths: satinPaths(c), tight: c.tight, width: Math.max(...shape.widths) };
}
