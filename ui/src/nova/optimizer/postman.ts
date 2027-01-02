// Module r: the postman's route of module b's study (L-RPP-TC, «Ottimizza disegno», contract rev 1908-1909)
// translated into what the engine sews: visits of satin columns in stretches, and passages of straight stitch.
//
// The route (best-<tag>plain.json) is a model on the columns' centre lines: items of ~1 mm, each a piece of a
// column sewn («satin»), walked under a column not yet sewn («satin» hidden), or a straight move between
// columns («sight», «covered»). Here:
// - the route's lines are in walking order; between two items the walk may jump inside one of the model's
//   junctions (column ends within 0.9 mm are one node there): those jumps are passages «gap» here;
// - every piece is found on its column: the satin whose centre line (the middle of its two rails, 24 points,
//   as in the study) holds it, and its place along it, u in [0, 1] (the rails' own length fraction);
// - pieces of one column sewn one after the other, with no other column sewn between, are one visit: the
//   stretch [min u, max u] of the column, sewn from the end where the route comes in;
// - hidden pieces and straight moves are passages: running stitch along their lines, joined by straight
//   stitch where the model leaves a gap (its junctions gather column ends within 0.9 mm);
// - a visit is described for the engine as the column with `span` { from, to, underlay } and `visitOf` (agreement
//   with module 0); until the engine sews stretches, `emulate` cuts each visit out of its column's rails, so the
//   engine can plan it today and module b's measure can compare the model with a real plan.

import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { defaultStitch, railsAgainst, railsBesideAShortRung } from "../../lib/geometry";
import { FLAT, flattenSubPath } from "./outline";
import { append, maxOf, minOf } from "./lists";
// r's texts as `text` (here `t` is a local name in places, which would hide the import)
import { t as text } from "./texts";
import { derivedName } from "../../lib/objectName"; // NOVAstitch (module m, B14): a name made from an object with no name stays none (rev 2385)
import { comesBack } from "../core/lineEnds";
import { noLetterPiece } from "./doc";
import { limitOf, tooFar } from "../core/trattoScoperto";

// Where an object is locked, with one more lock: absent it is locked at both ends (assemble.rs, `Ties` default), not at none
const startTied = (t: DesignObject["ties"]) => (t ?? "both") === "both" || t === "start";
export const tiedAtStart = (t: DesignObject["ties"]) => ((t ?? "both") === "both" || t === "end" ? "both" : "start") as DesignObject["ties"];
export const tiedAtEnd = (t: DesignObject["ties"]) => (startTied(t) ? "both" : "end") as DesignObject["ties"];

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plen = (pl: Vec2[]) =>
  pl.slice(1).reduce((s, p, i) => s + d(p, pl[i]), 0);

/** A polyline resampled at k points evenly spaced along it. */
function resample(pl: Vec2[], k: number): Vec2[] {
  const L = plen(pl);
  const out: Vec2[] = [];
  for (let j = 0; j < k; j++) out.push(at(pl, (L * j) / (k - 1)));
  return out;
}

/** The point at length s along a polyline. */
function at(pl: Vec2[], s: number): Vec2 {
  let t = Math.max(0, s);
  for (let i = 1; i < pl.length; i++) {
    const l = d(pl[i], pl[i - 1]);
    if (t <= l || i === pl.length - 1) {
      const u = l ? Math.min(1, t / l) : 0;
      return [
        pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * u,
        pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * u,
      ];
    }
    t -= l;
  }
  return pl[pl.length - 1];
}

/** The part of a polyline between the length fractions f0 < f1. */
function cut(pl: Vec2[], f0: number, f1: number): Vec2[] {
  const L = plen(pl);
  const s0 = f0 * L;
  const s1 = f1 * L;
  const out: Vec2[] = [at(pl, s0)];
  let s = 0;
  for (let i = 1; i < pl.length; i++) {
    s += d(pl[i], pl[i - 1]);
    if (s > s0 + 1e-9 && s < s1 - 1e-9) out.push(pl[i]);
  }
  out.push(at(pl, s1));
  return out;
}

/**
 * The two rails as the engine picks them (rail_indices, from Ink/Stitch): with three paths the two crossing exactly
 * one other (the third is a rung, maybe longer than short rails), with more the two crossing more than two, else
 * the two longest; in path order. (b and 0, 08/12: on a short M column the longest-paths rule took a rung.)
 */
function railPick(P: Vec2[][]): Vec2[][] {
  const n = P.length;
  if (n <= 2) return P.slice(0, 2);
  const inter = (a: Vec2, b: Vec2, c: Vec2, e: Vec2) => {
    const r = [b[0] - a[0], b[1] - a[1]];
    const s = [e[0] - c[0], e[1] - c[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-12) return false;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };
  const crosses = (a: Vec2[], b: Vec2[]) =>
    a
      .slice(1)
      .some((p, i) => b.slice(1).some((q, k) => inter(a[i], p, b[k], q)));
  const c = P.map(
    (a, i) => P.filter((b, k) => k !== i && crosses(a, b)).length,
  );
  const beside = railsBesideAShortRung(P, c); // as the engine (module 0, B136)
  if (beside) return beside.map((i) => P[i]);
  const L = P.map(plen);
  const ok = P.map((_, i) => i).filter(
    (i) => L[i] > (0.1 * 25.4) / 96 && (n === 3 ? c[i] === 1 : c[i] > 2),
  );
  if (ok.length === 2) return ok.map((i) => P[i]);
  const idx = P.map((_, i) => i).sort((a, b) => L[b] - L[a]);
  return [Math.min(idx[0], idx[1]), Math.max(idx[0], idx[1])].map((i) => P[i]);
}

/**
 * The engine's offset of a polyline by `w` (geom.rs offset_polyline_impl): at each point the mitre of the two
 * neighbouring normals, mitre limit 4; `closed`, the joins taken cyclically (the first point not repeated).
 */
function offsetLine(P: Vec2[], w: number, closed: boolean): Vec2[] {
  const n = P.length;
  if (n < 2) return P.map((q): Vec2 => [q[0], q[1]]);
  const unit = (x: number, y: number): Vec2 => { const L = Math.hypot(x, y); return L > 0 ? [x / L, y / L] : [0, 0]; };
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? unit(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) : closed ? unit(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]) : unit(P[1][0] - P[0][0], P[1][1] - P[0][1]);
    const next = i + 1 < n ? unit(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) : closed ? unit(P[0][0] - P[i][0], P[0][1] - P[i][1]) : prev;
    const n0: Vec2 = [-prev[1], prev[0]], n1: Vec2 = [-next[1], next[0]];
    let m = unit(n0[0] + n1[0], n0[1] + n1[1]);
    if (m[0] * m[0] + m[1] * m[1] < 1e-12) m = n0;
    const c = Math.max(m[0] * n1[0] + m[1] * n1[1], 0.25);
    out.push([P[i][0] + (m[0] * w) / c, P[i][1] + (m[1] * w) / c]);
  }
  return out;
}

/**
 * Contract rev 2164–2165 (the human decision-maker, case 19): a satin of one line, the centre line of its width, as the engine
 * reads it (satin.rs satin_geometry): the line flattened (turned if `reverse`), its rails the line offset by half the
 * width each side (closed: cyclically, the first point repeated at the end), swapped if `swapRails`. Rev 2323: the line
 * flattened as the engine flattens it (outline.ts, 0.05 mm), no longer 12 steps a segment.
 */
function lineRails(o: DesignObject): [Vec2[], Vec2[]] | null {
  if (o.stitch.type !== "satin") return null;
  const usable = o.paths.filter((p) => p.nodes.length >= 2);
  if (usable.length !== 1) return null;
  const s = o.stitch as { width?: number; reverse?: boolean; swapRails?: boolean };
  let c = flattenSubPath(usable[0], FLAT.satin);
  if (c.length < 2) return null;
  if (s.reverse) c = c.reverse();
  const w = Math.max(s.width ?? 0, 0.1) / 2;
  const off = (by: number): Vec2[] => {
    if (!usable[0].closed) return offsetLine(c, by, false);
    const dup = c.length > 2 && d(c[0], c[c.length - 1]) < 1e-9;
    const ring = dup ? c.slice(0, -1) : c, out = offsetLine(ring, by, true);
    return dup ? [...out, out[0]] : out;
  };
  let r0 = off(-w), r1 = off(w);
  if (s.swapRails) [r0, r1] = [r1, r0];
  return [r0, r1];
}

/** A satin's two rails (picked as the engine does, the second turned to run with the first); one line: `lineRails`. */
export function rails(o: DesignObject): [Vec2[], Vec2[]] | null {
  return railsRead(o, false);
}

/**
 * Rev 2323: a satin's two rails as drawn, their curved sides flattened as the engine flattens them (outline.ts,
 * 0.05 mm): the outline for what measures (covers, «inside»). `rails` keeps the nodes, the route's points.
 */
export function drawnRails(o: DesignObject): [Vec2[], Vec2[]] | null {
  return railsRead(o, true);
}

/** A satin's drawn outline: its drawn rails, the second backwards, one ring. */
export function drawnRing(o: DesignObject): Vec2[] | null {
  const r = drawnRails(o);
  return r ? [...r[0], ...[...r[1]].reverse()] : null;
}

function railsRead(o: DesignObject, curved: boolean): [Vec2[], Vec2[]] | null {
  const one = lineRails(o);
  if (one) return one;
  // a path closed by its flag, its first node not repeated (rev 1977, the border of the patch: a ring the study saw
  // open, three sides, and its one visit lost): read as the same path with its first node repeated, as the engine
  // sews it, so the centre line, the route and the visits treat it as every other ring
  const r = railPick(
    o.paths.map((p) => {
      if (curved) return flattenSubPath(p, FLAT.satin);
      const q = p.nodes.map((n) => n.p);
      return p.closed && q.length > 2 && d(q[0], q[q.length - 1]) >= 0.01 ? [...q, q[0]] : q;
    }),
  );
  if (r.length < 2) return null;
  const [a, b] = r;
  return [a, railsAgainst(a, b, (o.stitch as { reverseRails?: string }).reverseRails) ? [...b].reverse() : b];
}

const K = 24;

/** A satin's centre line, as the study draws it: the middle of its rails resampled at 24 points. */
export function centre(o: DesignObject): Vec2[] | null {
  const r = rails(o);
  if (!r) return null;
  const A = resample(r[0], K);
  const B = resample(r[1], K);
  return A.map((p, i) => [(p[0] + B[i][0]) / 2, (p[1] + B[i][1]) / 2]);
}

/** A column's centre line: the study's (`centre`), or the engine's (`engineCentres`). */
export type Centres = ((o: DesignObject) => Vec2[] | null) & { engine?: Set<string> };

/**
 * The engine's centre of each column (module 0's satinCentre) as the centre line of the route and of the visits
 * (08/12, the 2.69 mm passage in sight in the spiral of 03/04: the study's centre, 24 points of the rails paired by
 * length fraction, went up to 1.6 mm off the line the engine sews on tight turns; a passage hidden «along the centre»
 * came out of the column). Turned to run like the study's (same ends: checked on 01, 03, 04, 13), thinned to
 * 0.005 mm; a column the engine has no centre for keeps the study's.
 */
/** How far the study's centre may go off the engine's before the engine's is taken (mm). */
const OFF = 0.2;
// rev 2052 (the human decision-maker, the patch frame's corner): a visit's end on a ring's seam, when it cannot be the seam
// itself (a start going backward, an end coming backward: the engine reads the seam point as s = 0 for a start and
// s = total for an end, satin.rs 1847), goes this far inside its arc (mm): under the engine's END (0.01, satin.rs
// 1842), so the engine still reads the arc (the direction) from it and takes the seam's row (at_start / at_end, 1855)
const SEAM_HAIR = 0.005;

export function engineCentres(centreOf: (id: string) => EngineCentre | null): Centres {
  const cache = new Map<string, Vec2[] | null>();
  const engine = new Set<string>();
  const f: Centres = (o) => {
    if (cache.has(o.id)) return cache.get(o.id)!;
    const m = centre(o);
    const e = centreOf(o.id);
    let c: Vec2[] | null = m;
    if (m && e && e.points.length >= 2) {
      let p = thin(e.points.map((q): Vec2 => [q[0], q[1]]), 0.02);
      if (d(p[0], m[m.length - 1]) + d(p[p.length - 1], m[0]) < d(p[0], m[0]) + d(p[p.length - 1], m[m.length - 1]))
        p = p.reverse();
      // only where the study's centre goes off the engine's (curved columns): elsewhere the study's, as before
      let off = 0;
      for (let i = 1; i < m.length; i++)
        for (let k = 0; k <= 4; k++) {
          const q: Vec2 = [m[i - 1][0] + ((m[i][0] - m[i - 1][0]) * k) / 4, m[i - 1][1] + ((m[i][1] - m[i - 1][1]) * k) / 4];
          let dd = Infinity;
          for (let j = 1; j < p.length && dd > OFF; j++) dd = Math.min(dd, segDist(q, p[j - 1], p[j]));
          off = Math.max(off, dd);
        }
      // the same ends as the study's: the nodes where columns meet stay the same
      if (off > OFF && d(p[0], m[0]) < 0.05 && d(p[p.length - 1], m[m.length - 1]) < 0.05) {
        p[0] = m[0];
        p[p.length - 1] = m[m.length - 1];
        c = p;
        engine.add(o.id);
      }
    }
    cache.set(o.id, c);
    return c;
  };
  f.engine = engine;
  return f;
}

/** Douglas–Peucker: the points of a line kept where it bends by more than `tol`. */
function thin(p: Vec2[], tol: number): Vec2[] {
  if (p.length < 3) return p;
  const keep = new Array<boolean>(p.length).fill(false);
  keep[0] = keep[p.length - 1] = true;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let far = -1, fd = tol;
    for (let i = a + 1; i < b; i++) {
      const dd = segDist(p[i], p[a], p[b]);
      if (dd > fd) (fd = dd), (far = i);
    }
    if (far >= 0) {
      keep[far] = true;
      stack.push([a, far], [far, b]);
    }
  }
  return p.filter((_, i) => keep[i]);
}

/** The point of a line nearest q. */
function nearestOn(pl: Vec2[], q: Vec2): Vec2 {
  let best: Vec2 = pl[0], bd = Infinity;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], b = pl[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
    const r: Vec2 = [a[0] + t * dx, a[1] + t * dy];
    if (d(r, q) < bd) (bd = d(r, q)), (best = r);
  }
  return best;
}

function segDist(q: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

/** Where q falls along a centre line: u in [0, 1] (index space, = the rails' length fraction), and how far. */
function place(c: Vec2[], q: Vec2): { u: number; dist: number } {
  let best = { u: 0, dist: Infinity };
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1];
    const b = c[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = dx * dx + dy * dy;
    const t = L
      ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L))
      : 0;
    const dist = Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
    if (dist < best.dist) best = { u: (i - 1 + t) / (c.length - 1), dist };
  }
  return best;
}

/** The point at u along a centre line. */
function centreAt(c: Vec2[], u: number): Vec2 {
  if (d(c[0], c[c.length - 1]) < 0.01) u -= Math.floor(u);
  const x = Math.max(0, Math.min(1, u)) * (c.length - 1);
  const i = Math.min(c.length - 2, Math.floor(x));
  const t = x - i;
  return [
    c[i][0] + (c[i + 1][0] - c[i][0]) * t,
    c[i][1] + (c[i + 1][1] - c[i][1]) * t,
  ];
}

export interface RouteItem {
  /** "fill": a fill sewn whole (rev 1922), from line[0] to line[1]; `id` the fill, `free` its S, E left to the engine.
   *  "sparse" (rev 2093): a passage sewn sparse over the column `id`, already sewn, from line[0] to line[1]. */
  kind: "satin" | "sight" | "covered" | "trim" | "fill" | "line" | "sparse";
  id?: string;
  /** A stretch of a column: which one, where two lie on the same line (a stem drawn in two, one end over the other). */
  col?: string;
  free?: [boolean, boolean];
  hidden?: boolean;
  gap?: boolean;
  line: Vec2[];
  letter?: number;
  w?: number;
  /** The rail point the satin just sewn ends on, where this move starts (the model's choice: the rail facing the move). */
  exit?: Vec2;
  /** Rev 2193–2194 (case 20): a way along a line of the same thread, sewn by the engine in that line's holes (Object.along). */
  along?: { line: string; from: Vec2; to: Vec2 };
  /** Rev 2443: the first piece of a column sewn whole between two trims: the rail point it begins at. */
  whole?: Vec2;
  /** Rev 2166–2168: a 3D piece («line») that ends at the head it was entered from: the sparse satin back over it to
   *  the other head follows it (a copy «-rzN», span.sparse). */
  back?: boolean;
}

export interface Route {
  S: Vec2;
  E: Vec2;
  route: RouteItem[];
  tot?: Record<string, number>;
}

/** A visit: the stretch of column `k` from u = `from` to u = `to`. */
export interface Visit {
  type: "visit";
  k: number;
  id: string;
  from: number;
  to: number;
  /** Route items it is made of. */
  items: number[];
  /** Where the visit ends: on the rail facing the passage after it (the passage starts there). */
  exit?: Vec2;
  /** Rev 2443: the column sewn whole, by itself between two trims, from this rail point. */
  whole?: Vec2;
}

/**
 * A passage: straight stitch along `line`; why: hidden (under a column not yet sewn), the model's moves, or a gap the
 * model leaves; "trim": no stitch, the thread is cut and the machine moves to the line's end.
 */
export interface Passage {
  type: "passage";
  line: Vec2[];
  why: "hidden" | "sight" | "covered" | "gap" | "trim";
  items: number[];
  /** Rev 2193–2194: sewn in the holes of a line (Object.along); never merged with the passages next to it. */
  along?: { line: string; from: Vec2; to: Vec2 };
}

/** A fill sewn whole (rev 1922), entered at S and left at E; `free`: S, E not set (the engine's own). */
export interface FillStep {
  type: "fill";
  k: number;
  S: Vec2;
  E: Vec2;
  free: [boolean, boolean];
  items: number[];
}

/**
 * Study rev 2058–2059: a running (or triple) line sewn whole, starting at `start` (an open one: either end; a closed
 * one: the vertex where it opens).
 */
export interface LineStep {
  type: "line";
  k: number;
  start: Vec2;
  items: number[];
}

/**
 * Rev 2093 (the human decision-maker, with 0's engine): a passage over column `k`, already sewn, as a sparse zigzag across it from
 * `from` to `to` (points the engine takes onto its centre): the column's copy «<column>-rzN» with span.sparse.
 */
export interface SparseStep {
  type: "sparse";
  k: number;
  from: Vec2;
  to: Vec2;
  items: number[];
}

export type Step = Visit | Passage | FillStep | LineStep | SparseStep;

export interface Translation {
  steps: Step[];
  /** Pieces the translation could not place on a column (should be none). */
  unplaced: number[];
  /** Per column: the stretches sewn, sorted; holes or overlaps show here. */
  cover: Map<number, [number, number][]>;
}

/**
 * Where on a column's centre line `c` a sewn piece starts and ends, from 0 to 1. A ring sewn over its own start passes twice
 * by the same point: of the places an end can be, the two as far apart along `c` as the piece is long.
 */
function alongPiece(c: Vec2[], l: Vec2[]): [number, number] {
  const long = plen(l);
  // each place: `u` as `place` gives it, `s` the mm along `c`
  const places = (q: Vec2): { u: number; s: number }[] => {
    const near = place(c, q), out = [{ u: near.u, s: alongMm(c, near.u) }];
    let s = 0;
    for (let i = 1; i < c.length; i++) {
      const one = d(c[i - 1], c[i]), w = place([c[i - 1], c[i]], q), at = s + w.u * one;
      if (w.dist < Math.max(near.dist, 0.01) && out.every((x) => Math.abs(x.s - at) > 0.05)) out.push({ u: (i - 1 + w.u) / (c.length - 1), s: at });
      s += one;
    }
    return out;
  };
  const A = places(l[0]), B = places(l[l.length - 1]);
  let best = [A[0], B[0]];
  const off = ([a, b]: { s: number }[]) => Math.abs(Math.abs(b.s - a.s) - long);
  for (const a of A) for (const b of B) if (off([a, b]) < off(best) - 0.01) best = [a, b];
  return [best[0].u, best[1].u];
}

/** The mm along a centre line from its start to `u` (its points numbered from 0 to 1, as `place` and `centreAt`). */
function alongMm(c: Vec2[], u: number): number {
  const x = Math.max(0, Math.min(1, u)) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x));
  return plen(c.slice(0, i + 1)) + (x - i) * d(c[i], c[i + 1]);
}

/** The route as visits and passages, in sewing order. */
export function translate(doc: StitchDocument, R: Route, centres: Centres = centre): Translation {
  const cols: { k: number; c: Vec2[] }[] = [];
  doc.objects.forEach((o, k) => {
    if (o.stitch.type !== "satin") return;
    const c = centres(o);
    if (c) cols.push({ k, c });
  });
  const unplaced: number[] = [];
  // a sewn piece: its column and its two ends' places
  const find = (line: Vec2[], col?: string) => {
    const own = col === undefined ? undefined : cols.find((x) => doc.objects[x.k].id === col);
    if (own && line.every((q) => place(own.c, q).dist < 0.01)) return own;
    let best: { k: number; c: Vec2[]; worst: number } | null = null;
    for (const { k, c } of cols) {
      let worst = 0;
      for (const q of line) {
        worst = Math.max(worst, place(c, q).dist);
        if (best && worst >= best.worst) break;
      }
      if (!best || worst < best.worst) best = { k, c, worst };
    }
    return best && best.worst < 0.01 ? best : null;
  };
  const steps: Step[] = [];
  // pos: where the last step laid down ends
  let pos: Vec2 = R.S;
  // the study writes every line in the way the walk goes (its Euler walk turns them): kept as it is
  const orient = (line: Vec2[]) => line;
  const gapTo = (q: Vec2) => {
    if (d(q, pos) > 0.01)
      steps.push({ type: "passage", line: [pos, q], why: "gap", items: [] });
  };
  const pushPassage = (l: Vec2[], why: Passage["why"], item: number) => {
    gapTo(l[0]);
    const last = steps[steps.length - 1];
    if (
      last?.type === "passage" &&
      last.why === why &&
      !last.along &&
      d(last.line[last.line.length - 1], l[0]) < 0.01
    ) {
      append(last.line, l.slice(1));
      last.items.push(item);
    } else steps.push({ type: "passage", line: [...l], why, items: [item] });
    pos = l[l.length - 1];
  };
  // the sewn pieces of one visit, each as walked (u where it starts, u where it ends)
  let open: {
    k: number;
    c: Vec2[];
    loop: boolean;
    us: [number, number][];
    items: number[];
    whole?: Vec2;
  } | null = null;
  const close = () => {
    if (!open) return;
    const open0 = open;
    const { k, c, us, items } = open;
    open = null;
    let dir = us.reduce((s, [a, b]) => s + (b - a), 0) >= 0 ? 1 : -1;
    const all = us.flat();
    let from = dir > 0 ? minOf(all) : maxOf(all);
    let to = dir > 0 ? maxOf(all) : minOf(all);
    // a whole ring sewn backward (rev 1990): the engine reads a seam end as s = 0 for a start and s = total for an end,
    // so a backward visit never sews the seam's row (monocolore-10, the corner of the border, 0,166 → 0,315 mm). A whole
    // ring starts and ends at the same place either way: it is sewn forward, and the seam's row is sewn
    if (open0.loop && dir < 0 && from - to > 1 - 1e-6) [dir, from, to] = [1, to, from];
    gapTo(centreAt(c, from));
    // on a closed column a visit across the seam (u = 0 = 1) is split there: each piece has its own from and to,
    // so the stretch is never ambiguous (a whole ring would have from = to); pieces in [0, 1] mean the arc not across the seam
    const cuts = [from];
    if (open0.loop)
      for (
        let w = dir > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1;
        dir > 0 ? w < to - 1e-9 : w > to + 1e-9;
        w += dir
      )
        cuts.push(w);
    cuts.push(to);
    // a whole ring in one go, from the seam back to it (08/12, the O of HOTEL: the route started on the O's seam), is
    // one piece from a place to the same place: the engine reads no stretch there and the ring was left unsewn. It is
    // cut in two halves, and its two ends on the seam go a hair inside like the other seam ends
    const whole = open0.loop && cuts.length === 2 && Math.abs(to - from) > 1 - 1e-6;
    if (whole) cuts.splice(1, 0, (from + to) / 2);
    // a seam end is a point that reads as u = 0 or u = 1: it is set a hair (1e-4 of the column) inside its own arc,
    // so the engine takes the right arc (b, 3d1b9b8: with the end on the seam both halves became the whole ring)
    const inside = (u: number, j: number, end: number) =>
      j === end && !whole ? u : u < 1e-9 ? 1e-4 : u > 1 - 1e-9 ? 1 - 1e-4 : u;
    for (let j = 1; j < cuts.length; j++) {
      const w = Math.floor(Math.min(cuts[j - 1], cuts[j]) + 1e-9);
      steps.push({
        type: "visit",
        k,
        id: doc.objects[k].id,
        from: inside(cuts[j - 1] - w, j - 1, 0),
        to: inside(cuts[j] - w, j, cuts.length - 1),
        items: j === 1 ? items : [],
        ...(open0.whole && cuts.length === 2 ? { whole: open0.whole } : {}),
      });
    }
    pos = centreAt(c, to);
  };
  R.route.forEach((it, i) => {
    const l = orient(it.line);
    if (it.kind === "line") {
      // study rev 2058–2059: an open line sewn from l[0] to its other end; a closed one: the way l[0] → l[last] along
      // its line first (hidden, the line is sewn over it), then the ring from l[last] back to it
      close();
      const k = doc.objects.findIndex((o) => o.id === it.id);
      if (k < 0) { unplaced.push(i); return; }
      if ((doc.objects[k].stitch.type as string) === "layered3d") {
        // rev 2166–2168: a 3D piece, whole, entered from the head l[0]; one that ends there leaves by the other head
        // with the sparse satin back over it
        gapTo(l[0]);
        steps.push({ type: "line", k, start: l[0], items: [i] });
        if (it.back) steps.push({ type: "sparse", k, from: l[0], to: l[l.length - 1], items: [] });
        pos = l[l.length - 1];
        return;
      }
      // PR 4: a manual line is never a ring (the engine does not close it); rev 2597: an open line that ends where it
      // begins is one, opened at either end
      const ring = (!!doc.objects[k].paths[0]?.closed && (doc.objects[k].stitch.type as string) !== "manual") || comesBack(doc.objects[k]);
      if (ring && plen(l) > 0.01) pushPassage(l, "hidden", i);
      const start = ring ? l[l.length - 1] : l[0];
      gapTo(start);
      steps.push({ type: "line", k, start, items: [i] });
      const ps = doc.objects[k].paths, nd = [ps[0].nodes[0], ps[ps.length - 1].nodes[ps[ps.length - 1].nodes.length - 1]];
      pos = ring ? start : d(start, nd[0].p as Vec2) <= d(start, nd[nd.length - 1].p as Vec2) ? (nd[nd.length - 1].p as Vec2) : (nd[0].p as Vec2);
      return;
    }
    if (it.kind === "sparse") {
      close();
      const k = doc.objects.findIndex((o) => o.id === it.id);
      if (k < 0) { unplaced.push(i); return; }
      gapTo(l[0]);
      steps.push({ type: "sparse", k, from: l[0], to: l[l.length - 1], items: [i] });
      pos = l[l.length - 1];
      return;
    }
    if (it.kind === "fill") {
      close();
      const k = doc.objects.findIndex((o) => o.id === it.id);
      if (k < 0) { unplaced.push(i); return; }
      gapTo(l[0]);
      steps.push({ type: "fill", k, S: l[0], E: l[l.length - 1], free: it.free ?? [false, false], items: [i] });
      pos = l[l.length - 1];
      return;
    }
    if (it.kind === "satin" && !it.hidden) {
      const f = find(l, it.col);
      if (!f) {
        unplaced.push(i);
        return;
      }
      const loop = d(f.c[0], f.c[f.c.length - 1]) < 0.01;
      let [u0, u1] = loop ? [place(f.c, l[0]).u, place(f.c, l[l.length - 1]).u] : alongPiece(f.c, l);
      // on a closed column the seam is u = 0 = 1: a piece across it, or after it, is unrolled
      if (loop) {
        if (open && open.k === f.k) {
          const prev = open.us[open.us.length - 1][1];
          while (u0 - prev > 0.5) u0 -= 1;
          while (prev - u0 > 0.5) u0 += 1;
        }
        while (u1 - u0 > 0.5) u1 -= 1;
        while (u0 - u1 > 0.5) u1 += 1;
      }
      if (open && open.k === f.k) {
        open.us.push([u0, u1]);
        open.items.push(i);
      } else {
        close();
        open = { k: f.k, c: f.c, loop, us: [[u0, u1]], items: [i], ...(it.whole ? { whole: it.whole } : {}) };
      }
      return;
    }
    close();
    if (it.kind === "trim") {
      steps.push({ type: "passage", line: [pos, l[l.length - 1]], why: "trim", items: [i] });
      pos = l[l.length - 1];
      return;
    }
    // the satin just sewn ends on the rail facing this move: the visit ends there and the passage starts there
    const prev = steps[steps.length - 1];
    if (it.exit && prev?.type === "visit" && d(pos, l[0]) < 0.01) {
      // the rail point where the visit's last rung lands (same length fraction as the centre), on the model's rail
      const r = rails(doc.objects[prev.k]);
      if (r) {
        const w = prev.to - Math.floor(prev.to);
        const u = prev.to > 0 && w < 1e-9 ? 1 : w;
        // with the engine's centre, u is no length fraction of the rails: the rail points nearest the centre's point
        const cq = cols.find((x) => x.k === prev.k)?.c;
        const ends =
          !centres.engine?.has(doc.objects[prev.k].id) || !cq
            ? r.map((rail) => at(rail, u * plen(rail)))
            : r.map((rail) => nearestOn(rail, centreAt(cq, u)));
        const ex =
          d(ends[0], it.exit) <= d(ends[1], it.exit) ? ends[0] : ends[1];
        prev.exit = ex;
        pos = ex;
        pushPassage(
          [ex, ...l.slice(1)],
          it.kind === "satin" ? "hidden" : it.kind,
          i,
        );
        return;
      }
    }
    if (it.along) {
      // rev 2193–2194: a passage of its own, in the line's holes
      gapTo(l[0]);
      steps.push({ type: "passage", line: [...l], why: "covered", items: [i], along: it.along });
      pos = l[l.length - 1];
      return;
    }
    pushPassage(l, it.kind === "satin" ? "hidden" : it.kind, i);
  });
  close();
  gapTo(R.E);
  const cover = new Map<number, [number, number][]>();
  for (const s of steps)
    if (s.type === "visit")
      cover.set(s.k, [
        ...(cover.get(s.k) ?? []),
        [Math.min(s.from, s.to), Math.max(s.from, s.to)] as [number, number],
      ]);
  for (const v of cover.values()) v.sort((a, b) => a[0] - b[0]);
  return { steps, unplaced, cover };
}

/** The engine's centre of a satin column (module 0, wasm satinCentre, #337 e521569): s along it and the rows' s. */
export interface EngineCentre {
  points: Vec2[];
  s: number[];
  total: number;
  ring: boolean;
  rows: number[];
}

/**
 * A visit's ends put where the engine cuts: onto the engine's centre, halfway between the two rows nearest
 * (0: from/to between two rows, nothing lost nor sewn twice), a column's end at the engine's own end. Visits that
 * meet at a joint get the same point. Without the engine's centre (an engine without satinCentre): as they are.
 */
export function rowSnap(centreOf: (id: string) => EngineCentre | null) {
  const cache = new Map<string, EngineCentre | null>();
  /**
   * `seam` (a ring): this end is on the ring's seam; `inner` a point of the visit just inside from it, `isTo` whether it
   * is the visit's end (else its start). The engine reads a point on the seam as s = 0 for a start and s = total for an
   * end (core/tests/satin_stretches.rs): right for a visit going forward along s, which gets the seam exactly and sews
   * the seam's row (rev 1990); a visit going backward gets the end a hair inside its arc, 1e-4 of the ring (the engine's
   * «ends a hair inside a ring's seam say which way»), and the seam's row is the other visit's.
   */
  const snap = (id: string, q: Vec2, end: boolean, toward?: Vec2, seam: { inner: Vec2; isTo: boolean } | false = false, on?: Along): Vec2 => place(id, q, end, toward, seam, on).p;
  /** The point, and where along the engine's centre it is (0 to 1; null: no centre, or no `on`). */
  const place = (id: string, q: Vec2, end: boolean, toward?: Vec2, seam: { inner: Vec2; isTo: boolean } | false = false, on?: Along): { p: Vec2; k: number | null } => {
    if (!cache.has(id)) cache.set(id, centreOf(id));
    const c = cache.get(id);
    if (!c || c.points.length < 2) return { p: q, k: null };
    const near = on?.u !== undefined && passesTwice(c) ? (backwards(c, on.start) ? 1 - on.u : on.u) : null;
    // a point onto the centre, continuously: its s
    const proj = (q: Vec2) => {
      let best = { d: Infinity, s: 0 };
      for (let i = 1; i < c.points.length; i++) {
        const a = c.points[i - 1];
        const b = c.points[i];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const l = dx * dx + dy * dy;
        const u = l
          ? Math.max(
              0,
              Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l),
            )
          : 0;
        const dd = Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy);
        const s = c.s[i - 1] + u * (c.s[i] - c.s[i - 1]);
        // of two passages by the same point, the one meant
        if (dd < best.d && (near === null || Math.abs(s / c.total - near) < 0.25)) best = { d: dd, s };
      }
      return best.s;
    };
    let s = proj(q);
    if (end) s = near !== null ? (near < 0.5 ? 0 : c.total) : s < c.total / 2 ? 0 : c.total;
    else if (c.ring && seam) {
      // a ring's seam end: on its own side of the seam, no row moved (08/12, the O of HOTEL: read as a middle end, each
      // half lost the row next to the seam). Rev 1990 (the human decision-maker, b's patch: the frame's corner): always 1e-4
      // inside, the engine began a visit at the row after the seam and ended the other at the row before it, and the
      // seam's row was sewn by neither: now exactly on the seam where the engine reads it on this side
      const low = proj(seam.inner) < c.total / 2; // the visit lies just after s = 0 (else just before s = total)
      const exact = low ? !seam.isTo : seam.isTo; // a start at 0 going forward, an end at total coming forward
      s = low ? (exact ? 0 : SEAM_HAIR) : exact ? c.total : c.total - SEAM_HAIR;
    } else if (c.ring && (s < 1e-3 || s > c.total - 1e-3)) {
      // a seam end (1e-4 inside its arc): kept on its side
    } else {
      const rows = [...c.rows].sort((x, y) => x - y);
      const mids = rows.slice(1).map((r, i) => (rows[i] + r) / 2);
      if (mids.length) {
        let i = mids.reduce(
          (b, x, k) => (Math.abs(x - s) < Math.abs(mids[b] - s) ? k : b),
          0,
        );
        // one row further toward `toward` (a joint moved back, see asStretches)
        if (toward) {
          const st = proj(toward);
          if (st > mids[i] && i + 1 < mids.length) i++;
          else if (st < mids[i] && i > 0) i--;
        }
        s = mids[i];
      }
    }
    for (let i = 1; i < c.points.length; i++)
      if (s <= c.s[i] || i === c.points.length - 1) {
        const f =
          c.s[i] > c.s[i - 1]
            ? Math.max(0, Math.min(1, (s - c.s[i - 1]) / (c.s[i] - c.s[i - 1])))
            : 0;
        const a = c.points[i - 1];
        const b = c.points[i];
        return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], k: on ? s / c.total : null };
      }
    return { p: q, k: null };
  };
  /** `fromAt` and `toAt` of a visit, from 0 to 1 along the column as drawn, where its points alone do not say which passage
   *  of the column they are on: a ring sewn over its own start (a bold «O»), and a ring's visit from or to its seam, which
   *  is both its start and its end (rev 2782: a millionth of a mm off, on saving, and the engine sewed the other half of
   *  the «O» again, this one never). Else nothing. */
  const written = (o: DesignObject, start: Vec2, from: number | null, to: number | null): { fromAt?: number; toAt?: number } => {
    const c = cache.get(o.id);
    if (!c || from === null || to === null) return {};
    const twice = passesTwice(c), onSeam = (k: number) => Math.min(k, 1 - k) * c.total <= SEAM_HAIR + 1e-6;
    if (!twice && !(c.ring && onSeam(from) !== onSeam(to))) return {};
    const as = (k: number) => ((twice ? backwards(c, start) : ringTurned(c, centre(o))) ? 1 - k : k);
    return { fromAt: as(from), toAt: as(to) };
  };
  return Object.assign(snap, { place, written });
}

/** Where along a column as drawn a point is meant to be: `u`, the part of its length from 0 to 1 (absent: the nearest),
 *  and the point it starts at. */
export interface Along { u?: number; start: Vec2 }

/** Whether the engine's centre of a ring runs the other way than the ring as drawn: its two ends are one point, a quarter of the way says it. */
function ringTurned(c: EngineCentre, drawn: Vec2[] | null): boolean {
  if (!drawn) return false;
  const q = centreAt(drawn, 0.25), at = (k: number) => c.points[Math.max(0, c.s.findIndex((s) => s >= c.total * k))];
  return d(q, at(0.75)) < d(q, at(0.25));
}

const backwards = (c: EngineCentre, start: Vec2) => d(start, c.points[0]) > d(start, c.points[c.points.length - 1]);

/** Whether an end of the column lies on another part of it (within TWICE mm, the engine's own measure of the same place). */
const TWICE = 0.5;
const passes = new WeakMap<EngineCentre, boolean>();
function passesTwice(c: EngineCentre): boolean {
  let is = passes.get(c);
  if (is === undefined) {
    const n = c.points.length - 1;
    const far = 4 * TWICE;
    const on = (e: Vec2, at: number) => c.points.some((p, i) => i > 0 && Math.min(Math.abs(c.s[i] - at), Math.abs(c.s[i - 1] - at)) > far && segDist(e, c.points[i - 1], p) < TWICE);
    passes.set(c, (is = on(c.points[0], 0) || on(c.points[n], c.total)));
  }
  return is;
}

/** The visits as module 0 sews them (agreement with 0): the column's copy with `span` { from, to, underlay } and `visitOf`. */

export function asStretches(
  doc: StitchDocument,
  t: Translation,
  snap?: ReturnType<typeof rowSnap>,
  centres: Centres = centre,
): (DesignObject & {
  span?: { from: Vec2; to: Vec2; underlay: "own" | "none" | "column" };
  visitOf?: string;
})[] {
  // an end within 1e-3 of an open column's end is that end (the route's pieces stop a hair short of it, b 08/12:
  // read as inside, they were cut to the row before and the column lost its end rows and its underlay)
  // a spur: a visit stops at a joint, a hidden passage runs under the rest to the column's end, and the next visit
  // sews that rest back to the same joint. The visit sewn first reaches one row past the joint (the engine's
  // convention at joints, 0 08/12), over the hidden passage: the joint is moved one row back toward where the first
  // visit started, for both visits (b 08/12: the 1.54 mm line on the E of HOTEL)
  const back = new Map<Visit, Visit>();
  t.steps.forEach((a, i) => {
    const p = t.steps[i + 1];
    const b = t.steps[i + 2];
    if (
      a.type === "visit" &&
      p?.type === "passage" &&
      p.why === "hidden" &&
      b?.type === "visit" &&
      b.k === a.k &&
      Math.abs(b.to - a.to) < 1e-6
    ) {
      back.set(a, a);
      back.set(b, a);
    }
  });
  const out = objectsOf(
    doc,
    t,
    (o, v, c) => {
      const loop = d(c[0], c[c.length - 1]) < 0.01;
      const first = back.get(v);
      const at = (u: number, isTo: boolean) => {
        const q = centreAt(c, u);
        const toward = isTo && first ? centreAt(c, first.from) : undefined;
        const w = u - Math.floor(u);
        // on a ring, an end on the seam (the visit's own end too, rev 1990: bicolore-10, the second visit of a border
        // ending on the seam the long way round was read by the engine as the short way, the same as the first)
        const other = isTo ? v.from : v.to;
        const seam = loop && (w < 1e-3 || w > 1 - 1e-3) ? { inner: centreAt(c, u + Math.sign(other - u) * Math.min(0.01, Math.abs(other - u) / 2)), isTo } : false;
        return snap ? snap.place(o.id, q, !loop && (u < 1e-3 || u > 1 - 1e-3), toward, seam, loop ? { start: c[0] } : { u: alongMm(c, u) / plen(c), start: c[0] }) : { p: q, k: null };
      };
      const from = at(v.from, false), to = at(v.to, true);
      return {
        ...o,
        span: {
          from: from.p,
          to: to.p,
          ...snap?.written(o, c[0], from.k, to.k),
          // set below (rev 2070): the column's underlay once, on its first visit
          underlay: "none" as "own" | "none" | "column",
        },
        visitOf: o.id,
      };
    },
    true,
    centres,
  );
  // a visit shorter than the space between two rows holds no row once its ends are between rows (from = to):
  // the rows around it are its neighbours'; it is left out (with the engine's rows only)
  // Never all the visits of a column (rev 2551: a bent column of a letter's «s», both ends read on one row, was not sewn
  // at all): with none left, its first one sews the column whole, as drawn
  const empty = (o: (typeof out)[number]) => !!o.span && d(o.span.from, o.span.to) <= 1e-9;
  const sewn = new Set(out.flatMap((o) => (o.visitOf && !empty(o) ? [o.visitOf] : [])));
  const kept = snap
    ? out.flatMap((o) => {
        if (!empty(o)) return [o];
        if (!o.visitOf || sewn.has(o.visitOf)) return [];
        sewn.add(o.visitOf);
        return [{ ...o, span: undefined }];
      })
    : out;
  // rev 2070 (the human decision-maker rev 2068, with 0): the column's underlay once, the whole column's, sewn by its first visit
  // left (in sewing order), from span.from and back to it («column»); the others none. The engine's rules stay (left out
  // on narrow columns, the one chosen by hand), measured on the whole column. Before: «own», under every visit
  const seen = new Set<string>();
  return kept.map((o) => {
    if (!o.span || !o.visitOf) return o;
    const first = !seen.has(o.visitOf);
    seen.add(o.visitOf);
    return { ...o, span: { ...o.span, underlay: first ? "column" : "none" } };
  });
}

/**
 * The visits as the engine can sew them today: each one a satin of its own, cut out of the column's rails
 * between the two places, with S and E at its ends. Only to plan and measure before the engine has stretches.
 */
export function emulate(
  doc: StitchDocument,
  t: Translation,
  /** Visits sewn with the two rails the other way round, so that the last stitch lands on the rail of `exit`. */
  swap: Set<Visit> = new Set(),
): DesignObject[] {
  return objectsOf(doc, t, (o, v, c) => {
    const r0 = rails(o)!;
    const r = swap.has(v) ? [r0[1], r0[0]] : r0;
    const [f0, f1] = [Math.min(v.from, v.to), Math.max(v.from, v.to)];
    // on a closed column a stretch across the seam (u < 0 or > 1, unrolled) is cut in two and joined
    const piece = (rail: Vec2[]) => {
      const w = Math.floor(f0);
      const [a, b] = [f0 - w, f1 - w];
      return b <= 1 + 1e-9
        ? cut(rail, a, Math.min(1, b))
        : [...cut(rail, a, 1), ...cut(rail, 0, b - 1).slice(1)];
    };
    const paths: SubPath[] = r.map((rail) => ({
      closed: false,
      nodes: piece(rail).map((p) => ({ p })),
    }));
    return {
      ...o,
      paths,
      start: centreAt(c, v.from),
      end: v.exit ?? centreAt(c, v.to),
    };
  });
}

/** A running or triple line sewn on its own path: no ripple, stem, motif or zig-zag. */
export const plainLine = (o: DesignObject): boolean => { const st = o.stitch as { ripple?: unknown; stem?: unknown; motif?: unknown; zigzag?: unknown }; return !st.ripple && !st.stem && !st.motif && !st.zigzag; };

/** Plain straight stitch: one pass, one length, nothing sewn back, aside or cut (rev 2081: the passages take its length). */
export function isPlainRunning(o: DesignObject): boolean {
  if (o.stitch.type !== "running") return false;
  const s = o.stitch;
  return (s.repeats ?? 1) <= 1 && !s.beanRepeats && !(s.beanPattern ?? []).some((n) => n > 0) && !s.ripple && !s.stem && !s.motif && !s.zigzag &&
    !(s.lengthPattern ?? []).length && !s.randomLength && !s.cutworkNeedle && s.length > 0;
}

/** The stitch of the passages the route writes (rev 2081): the design's first plain straight stitch, else the base. */
export function passageStitch(objects: readonly DesignObject[]): DesignObject["stitch"] {
  const plain = objects.find(isPlainRunning);
  return plain ? plain.stitch : (defaultStitch("running") as DesignObject["stitch"]);
}

/** The length of a passage's stitches (mm), as the engine sews the passage written with passageStitch (rev 2081, 2191). */
export function passageLength(objects: readonly DesignObject[]): number {
  const s = passageStitch(objects);
  return s.type === "running" ? s.length : 2.5;
}

function objectsOf<T extends DesignObject>(
  doc: StitchDocument,
  t: Translation,
  visit: (o: DesignObject, v: Visit, c: Vec2[]) => T,
  /** Passages after a visit start at their second node (the engine ends the visit on its last row, toward it). */
  fromRow = false,
  centres: Centres = centre,
): (T | DesignObject)[] {
  const out: (T | DesignObject)[] = [];
  let lastText: DesignObject | null = null;
  let nv = 0;
  let np = 0, nz = 0;
  let prev: Step | null = null;
  // with the engine's rule (c) the visit ends on its last row, up to ~0.2 mm short of the column's end: a passage
  // starting at the rail point there would add a stitch along the edge of the column just sewn (b's metro: over it);
  // so the passage starts at its next node and the engine goes there from the row
  // Between two visits of one column the line runs down the middle of that column, about to be sewn over it (a ring's
  // way back to where its last visit starts). When it has two nodes and is longer than one stitch it keeps a point on
  // itself, where its first stitch ends (rev 2539): with its last node alone the engine went there straight from the
  // row, along the column's edge and in sight beside it (bicolore-03: 9 mm). Toward another column it does not: a short
  // way there would go back over the column just sewn (the tribals of the bench, 1.7 mm more)
  const STEP = passageLength(doc.objects);
  const onLine = (s: Passage): Vec2 => {
    const [a, b] = s.line, from = prev, to = t.steps[t.steps.indexOf(s) + 1];
    const n = s.why === "hidden" && from?.type === "visit" && to?.type === "visit" && to.k === from.k ? Math.ceil(d(a, b) / STEP - 1e-9) : 1;
    return n > 1 ? [a[0] + (b[0] - a[0]) / n, a[1] + (b[1] - a[1]) / n] : b;
  };
  const line = (s: Passage): Vec2[] =>
    fromRow &&
    prev?.type === "visit" &&
    prev.exit &&
    s.line.length > 1 &&
    d(s.line[0], prev.exit) < 1e-9
      ? s.line.length > 2
        ? s.line.slice(1)
        : [onLine(s), s.line[1]]
      : s.line;
  let cut = false;
  // rev 2026–2038 (the human decision-maker): a column or fill with the user's «rasafilo dopo» or «stop dopo» ends the thread after
  // its LAST visit (the engine's rule, assemble.rs column_ends_here): the moves up to the next piece are not sewn (no
  // passage), the piece before ends with its tie and the next one starts with its tie, as after r's own trims
  const lastOf = new Map<number, Step>();
  for (const s of t.steps) if (s.type === "visit" || s.type === "fill" || s.type === "line") lastOf.set(s.k, s);
  const userCut = (s: Step) => (s.type === "visit" || s.type === "fill" || s.type === "line") && lastOf.get(s.k) === s && !!(doc.objects[s.k].trimAfter || doc.objects[s.k].stopAfter);
  let userCutOpen = false;
  const endsThread = () => {
    const k = out.length - 1;
    if (k < 0) return;
    const o = out[k];
    out[k] = { ...o, link: undefined, ties: tiedAtEnd(o.ties) };
  };
  for (const s of t.steps) {
    if (userCutOpen && s.type === "passage") {
      prev = s;
      continue;
    }
    if (s.type === "passage" && s.why === "trim") {
      // no object: the one before ends the thread (tie and trim), the one after starts it again (tie). A passage of no
      // length just before (the move into a ring's or a fill's hub) has no stitch: the engine drops it and its trim with
      // it (rev 2095–2096, prova 2b with the option off: 3 trims asked, 1 in the plan); it goes, the trim is the object's before
      while (out.length && /-rp\d+$/.test(out[out.length - 1].id) && out[out.length - 1].paths[0].nodes.every((n, _, a) => Math.hypot(n.p[0] - a[0].p[0], n.p[1] - a[0].p[1]) < 1e-9)) out.pop();
      const k = out.length - 1;
      if (k >= 0) {
        const o = out[k];
        out[k] = { ...o, link: undefined, trimAfter: true, ties: tiedAtEnd(o.ties) };
      }
      cut = true;
      prev = s;
      continue;
    }
    if (s.type === "line") {
      // study rev 2058–2059: the line as it is, its nodes in the order it is sewn: an open one turned when it starts at
      // its last node (a node's handles swapped), a closed one started at the vertex where it opens
      const o = doc.objects[s.k];
      // the passages after it are of its thread (they copy the last object sewn: before, the design's first satin, another
      // colour's in bandiera 17 and 18)
      lastText = o;
      if ((o.stitch.type as string) === "layered3d") {
        // rev 2166–2168: the 3D piece as drawn, entered from the head the route chose, given to the engine as its S
        // (module 0's PR B: the head nearest the S, the hidden entry from it). Point b: on the bench the same plan as
        // leaving the head to the engine (where the thread arrives); the S kept because the head is then in the file,
        // whatever the needle's place (after a trim, a colour change, a plan made again)
        out.push({ ...o, start: s.start, end: undefined, link: "join" });
        if (cut) { const k = out.length - 1; const v = out[k]; out[k] = { ...v, ties: tiedAtStart(v.ties) }; }
        cut = false;
        userCutOpen = false;
        if (userCut(s)) (endsThread(), (cut = true), (userCutOpen = true));
        prev = s;
        continue;
      }
      const turned = (l: typeof o.paths[number]["nodes"]) => [...l].reverse().map((n) => ({ p: n.p, ...(n.o ? { i: n.o } : {}), ...(n.i ? { o: n.i } : {}) }));
      if (o.paths.length > 1) {
        // rev 2443: a line of several paths, whole: turned, its paths from the last to the first, each turned
        const ends = (ps: typeof o.paths) => [ps[0].nodes[0].p, ps[ps.length - 1].nodes[ps[ps.length - 1].nodes.length - 1].p] as [Vec2, Vec2];
        const [a, b] = ends(o.paths), paths = d(b, s.start) < d(a, s.start) ? [...o.paths].reverse().map((q) => ({ ...q, nodes: turned(q.nodes) })) : o.paths;
        const [S0, E0] = ends(paths);
        out.push({ ...o, paths, start: S0, end: E0, link: "join", ...(cut ? { ties: tiedAtStart(o.ties) } : {}) });
        cut = false;
        userCutOpen = false;
        if (userCut(s)) (endsThread(), (cut = true), (userCutOpen = true));
        prev = s;
        continue;
      }
      const path = o.paths[0];
      let nodes = path.nodes;
      // PR 4: a manual line: its nodes, turned when it is sewn from its last; no S and E (the engine sews it node by node)
      const manual = (o.stitch.type as string) === "manual";
      const back0 = d(nodes[nodes.length - 1].p as Vec2, s.start) < d(nodes[0].p as Vec2, s.start);
      if (manual) {
        if (back0) nodes = turned(nodes);
      } else if (path.closed) {
        let at = 0;
        nodes.forEach((n, j) => { if (d(n.p as Vec2, s.start) < d(nodes[at].p as Vec2, s.start)) at = j; });
        nodes = [...nodes.slice(at), ...nodes.slice(0, at)];
      } else if (back0 && plainLine(o)) {
        nodes = turned(nodes);
      }
      // rev 2078: the user's S and E of a line in the route give way to where the route sews it from and to: given to
      // the engine, which else starts a closed line where it is nearest to the needle (after a colour change or a trim)
      // rev 2440: a line with a motif or a stem keeps its nodes: turned here its motif would go to the other
      // side; the engine turns it from its S, the motif where it is (rev 2305)
      const F0 = nodes[0].p as Vec2, L0 = nodes[nodes.length - 1].p as Vec2, back = back0 && !path.closed && !plainLine(o);
      const S0 = back ? L0 : F0, E0 = path.closed || back || comesBack(o) ? F0 : L0;
      out.push(manual ? { ...o, paths: [{ ...path, nodes }, ...o.paths.slice(1)], link: "join" } : { ...o, paths: [{ ...path, nodes }, ...o.paths.slice(1)], start: S0, end: E0, link: "join" });
      if (cut) {
        const k = out.length - 1;
        const v = out[k];
        out[k] = { ...v, ties: tiedAtStart(v.ties) };
      }
      cut = false;
      userCutOpen = false;
      if (userCut(s)) (endsThread(), (cut = true), (userCutOpen = true));
      prev = s;
      continue;
    }
    if (s.type === "sparse") {
      // rev 2093: the column's copy, sewn sparse from `from` to `to` (0's engine: rail to rail, 0.9 mm between the points
      // of one rail, no underlay, no compensation, all travel); no visit (no visitOf), no tie, no trim or stop of the
      // column's (as a passage)
      const o = doc.objects[s.k];
      out.push({
        ...o,
        id: `${o.id}-rz${++nz}`,
        name: derivedName(o.name, `${o.name} · rado`),
        span: { from: s.from, to: s.to, underlay: "none", sparse: true },
        visitOf: undefined,
        start: undefined,
        end: undefined,
        trimAfter: false,
        stopAfter: false,
        forceLock: undefined,
        ties: cut ? "start" : "none",
        lock: undefined,
        link: "join",
      });
      cut = false;
      prev = s;
      continue;
    }
    if (s.type === "fill") {
      // the fill as it is (rows, angle, density, underlay), only its S and E where the route enters and leaves it
      const o = doc.objects[s.k];
      // PR 5: the user's S and E are not kept, at a free end either (the engine's own there)
      out.push({ ...o, start: s.free[0] ? undefined : s.S, end: s.free[1] ? undefined : s.E, link: "join" });
      if (cut) {
        const k = out.length - 1;
        const v = out[k];
        out[k] = { ...v, ties: tiedAtStart(v.ties) };
      }
      cut = false;
      userCutOpen = false;
      if (userCut(s)) (endsThread(), (cut = true), (userCutOpen = true));
      prev = s;
      continue;
    }
    if (s.type === "visit") {
      const o = doc.objects[s.k];
      lastText = o;
      // rev 2047 (the human decision-maker, 0's measure of assemble.rs:471): the user's trim, stop and forced tie only on the column's
      // LAST visit (the engine applies them there alone, and reading them on the others misplaces their ends)
      const last = lastOf.get(s.k) === s;
      // rev 2443: a column sewn whole between two trims, by itself, with its S on the rail the thread is nearest to (a visit
      // begins on the rail its way gives, unless the thread arrives next to it)
      if (s.whole && last && t.steps.every((x) => x === s || x.type !== "visit" || x.k !== s.k)) out.push({ ...o, start: s.whole, end: undefined, link: "join" });
      else out.push({
        ...visit(o, s, centres(o)!),
        id: `${o.id}-v${++nv}`,
        link: "join",
        ...(last ? {} : { trimAfter: false, stopAfter: false, forceLock: undefined }),
      });
      if (cut) {
        const k = out.length - 1;
        const v = out[k];
        out[k] = { ...v, ties: tiedAtStart(v.ties) };
      }
      cut = false;
      userCutOpen = false;
      if (userCut(s)) (endsThread(), (cut = true), (userCutOpen = true));
    } else {
      // before any visit: the route's own first object (its thread; a passage of the document's first satin could be
      // another colour's), a column if there is one, else a fill, else a line (a design may have nothing but lines)
      const first = t.steps.find((x) => x.type === "visit") ?? t.steps.find((x) => x.type === "fill") ?? t.steps.find((x) => x.type === "line");
      const like = lastText ?? (first ? doc.objects[first.k] : doc.objects.find((o) => o.stitch.type === "satin")!);
      const nodes = line(s);
      out.push({
        ...noLetterPiece(like),
        id: `${like.id}-rp${++np}`,
        name: derivedName(like.name, `${like.name} · ${text("r.passage")}`),
        // a passage is a running object (contract rev 1888). Rev 2078/2081 (the human decision-maker): always plain straight stitch,
        // one pass, with the stitch length of the design's first PLAIN running, else the base (2.5 mm); never a triple,
        // ripple or motif copied (bandiera 18: every passage of 2.0 mm was 3.83 mm in sight over the field)
        stitch: passageStitch(doc.objects),
        paths: [{ closed: false, nodes: nodes.map((p) => ({ p })) }],
        // rev 2435: its first node as S: without it the engine starts an open line at the end nearest to the needle
        // (assemble.rs `near`) and sews the passage backwards where that is its last node (the N of MILAN). Rev 2439: not
        // on a passage shorter than the design's shortest stitch: the engine sews one point of it, and an S only moves it.
        // Rev 2849: after another passage the thread is already there: with its S, else the end it starts from is left to a
        // rounding (`near` is read to half a mm) and its point comes and goes when the design is moved
        start: prev?.type !== "passage" && plen(nodes) < (doc.machine?.minStitch ?? 0) ? undefined : ([nodes[0][0], nodes[0][1]] as Vec2),
        end: undefined,
        // a passage is no column's end: no tie, trim or stop of the column it is copied from (0: forceLock made a
        // tie in the middle of the route)
        trimAfter: false,
        stopAfter: false,
        forceLock: undefined,
        ties: "none",
        lock: undefined,
        link: "join",
        // rev 2193–2194: sewn by the engine in the holes of its line
        ...(s.type === "passage" && s.along ? { along: s.along } : {}),
      });
      if (cut) out[out.length - 1] = { ...out[out.length - 1], ties: "start" };
      cut = false;
    }
    prev = s;
  }
  // rev 2253 point 5: a passage of no length (two identical nodes: `line` above, when its only stretch starts where the
  // visit ends) followed by a passage that starts at that same point is the same stitch twice: it goes, its tie with the
  // next. Followed by anything else it stays: it is the one stitch where the engine goes from the row before the next
  // piece, which starts elsewhere (a visit starts on its first row), and the plan needs it.
  const isPass = (o: T | DesignObject | undefined): o is DesignObject => !!o && /-rp\d+$/.test((o as DesignObject).id);
  // rev 2457 (board B57): between two fills the straight way from the E of one to the S of the other, within «Cucitura
  // dritta fino a», is left to the engine's rule for a connection nobody chose: one stitch over the empty fabric. A
  // passage is sewn in stitches of its own length and a link «join» in stitches of 2.5 mm (assemble.rs JOIN_STITCH),
  // with a needle point in the middle of nothing (rettangoli: 2.53 mm in two of 1.26)
  const same = (p: Vec2 | undefined, q: Vec2) => !!p && d(p, q) < 1e-6;
  /** The point of a fill's border nearest to q. */
  const onBorder = (o: DesignObject, q: Vec2): Vec2 => {
    let best = q, bd = Infinity;
    for (const sp of o.paths) {
      const l = flattenSubPath(sp, FLAT.fill);
      for (let k = 0; k < l.length; k++) {
        const u = l[k], v = l[(k + 1) % l.length], dx = v[0] - u[0], dy = v[1] - u[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((q[0] - u[0]) * dx + (q[1] - u[1]) * dy) / l2)) : 0;
        const x: Vec2 = [u[0] + dx * t, u[1] + dy * t], dd = d(q, x);
        if (dd < bd) (bd = dd), (best = x);
      }
    }
    return best;
  };
  for (let i = out.length - 2; i >= 1; i--) {
    const a = out[i - 1], w = out[i], b = out[i + 1];
    if (!isPass(w) || w.along || w.ties !== "none" || a.stitch.type !== "fill" || b.stitch.type !== "fill") continue;
    const n = w.paths[0].nodes.map((x) => x.p as Vec2), most = limitOf(doc);
    if (n.length !== 2 || !same(a.end as Vec2 | undefined, n[0]) || !same(b.start as Vec2 | undefined, n[1])) continue;
    // rev 2465 (board B67): the entries lie a little inside: where that alone makes the stitch too long, S and then E on the borders
    let [e, st] = n as [Vec2, Vec2];
    if (tooFar(e, st, most)) st = onBorder(b as DesignObject, e);
    if (tooFar(e, st, most)) e = onBorder(a as DesignObject, st);
    if (!tooFar(e, st, most)) { out[i - 1] = { ...a, end: e, link: undefined }; out[i + 1] = { ...b, start: st }; out.splice(i, 1); }
  }
  for (let i = out.length - 2; i >= 0; i--) {
    const a = out[i], b = out[i + 1];
    if (!isPass(a) || !isPass(b)) continue;
    const an = a.paths[0].nodes, bn = b.paths[0].nodes;
    if (!an.every((n) => d(n.p as Vec2, an[0].p as Vec2) < 1e-9) || d(bn[0].p as Vec2, an[0].p as Vec2) >= 1e-9) continue;
    const tieStart = startTied(a.ties);
    out.splice(i, 1);
    // rev 2278 point 2: the passage that went was the engine's hook (assemble.rs linked_ends: a visit ends towards the
    // nearest end of the next object). Without it the visit would end towards the far end of the next passage, which
    // the engine then sews backwards (+1 stitch, 0.57 mm back over the row). The next passage starts where it is written:
    // its first node as S, however short it is (rev 2439), which linked_ends takes as the visit's exit (a passage is no
    // satin: no S/E on visits, rev 2275).
    out[i] = { ...b, start: [bn[0].p[0], bn[0].p[1]] as Vec2, ...(tieStart ? { ties: tiedAtStart(b.ties) } : {}) };
  }
  if (out.length) {
    // a way begins and ends the thread, whatever column comes first and last: both locked, as after r's own trims (a font
    // says «no lock» for the columns that were neither first nor last in its own order)
    const last = out[out.length - 1];
    out[out.length - 1] = { ...last, link: undefined, ...(last.ties ? { ties: tiedAtEnd(last.ties) } : {}) };
    if (out[0].ties) out[0] = { ...out[0], ties: tiedAtStart(out[0].ties) };
  }
  return out;
}
