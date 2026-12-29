// Module u (board U28–U34): how to sew a letter in one go by dividing its columns. A pure function: no engine, no
// document, no clock, nothing calls it yet.
//
// The letter is a graph: its nodes are the ends of the columns, the places where two columns meet, the start and the
// end; its stretches are the columns between two nodes. The needle either runs under what is still to be sewn, or sews
// a piece of a column from one node to another. The cost, in this order: the pieces (so the cuts), the ends left on
// top of a column already sewn, the millimetres run.
// - A column that lies on another in the drawing stays on it. Only when no route does so, a second choice: it may lie
//   under at its ends, no deeper than the pairs of an entry, and the route says which pairs it turned.
// - A serif: a stem that ends against its side, edge to edge, meets it in the middle, and there it may be two halves.
// - An end left on top of another column goes in by two pairs only: the column is shortened and the route found again.
// Same input, same answer: the limits are counts, never time; ties go to the first in a written order.
//
// The geometry is small enough to live here: a stretch is a strip of quads, a line is covered when it keeps clear of
// the edge that is left bare, areas are summed line by line.

import type { Vec2 } from "../../../types";
import { SEW_STRAIGHT } from "../../core/trattoScoperto";
import type { RouteStep } from "./types";

/** A satin column: its two sides, point by point facing each other, as it is sewn (mm, size 1). */
export interface DivideColumn {
  id: string;
  left: Vec2[];
  right: Vec2[];
}

export interface DivideLimits {
  /** States looked at in one search, at most. */
  tries: number;
  /** The same, for the second search that only shortens the runs. */
  refine: number;
  /** No second choice (a piece sewn over one that covers it), and no looking farther into wide columns. */
  plain?: true;
}

export const DIVIDE_LIMITS: DivideLimits = { tries: 4000, refine: 300 };
/** While the user writes, or for a whole text: only routes in the drawing's order, looked for near the ends. A letter that
 *  needs more has none here, and is sewn as the font has it. */
export const DIVIDE_LIVE: DivideLimits = { tries: 1000, refine: 300, plain: true };

/** `from` and `to`: on the centre line, in the sewing direction. The stretches of a column touch and cover it all, but for
 *  an end left on top of another column: it stops where it comes out of that one (and `joints` says how far it goes on). */
export interface DivideStep extends RouteStep {
  span?: { from: Vec2; to: Vec2 };
  /** With `span`: how far along the column's centre line `from` and `to` are, 0-1. Where a column closes on itself (a zero)
   *  the same point is there twice, and only this tells which of the two it is. */
  at?: [number, number];
  /** Where the run of this step passes to an accent or a dot, or comes back from it: `via[after]` to the next point, `mm` of
   *  thread in sight. Whoever sews the letter so large that the machine would trim it trims there instead. */
  hop?: { after: number; mm: number };
  /** This column is sewn over one that covers it in the drawing: the second choice. */
  second?: true;
}

/** Pairs of stitches the step goes on past the end of its stretch: one under the stretch sewn later, two on top of another
 *  column. For size 1. Whoever sews the letter larger keeps the one, and takes two times the size, rounded up, never fewer
 *  than two: the run that comes in grows with the letter, and would show. */
export interface DivideJoint {
  step: number;
  end: "from" | "to";
  pairs: number;
}

export interface DividedRoute {
  /** In sewing order. `start` and `end` are where the needle goes in and out: up to 2 mm from `from` and `to`. */
  steps: DivideStep[];
  joints: DivideJoint[];
  /** The cost, in the order it is weighed: cuts, ends left on top, mm run. */
  cuts: number;
  on: number;
  run: number;
  /** Pairs of columns, the one under first, sewn the other way round than drawn. Empty is the good answer. */
  turned: [string, string][];
}

export interface DivideResult {
  /** Null: none. */
  route: DividedRoute | null;
  /** False: the tries ran out somewhere, so there may be a route, or a better one. */
  complete: boolean;
  /** States looked at, in all. */
  tried: number;
}

const PAIR = 0.4; // mm: one pair of stitches
const MARGIN = 0.15; // mm: a run keeps this far inside what covers it
const TIGHT = 0.1; // mm: the same, only where the other gives no route: a stem half a mm wide has no room for more
const NARROW = 1; // mm: only a letter with a column narrower than this somewhere is looked at with it
const END = 0.8; // mm: a cut is no nearer than this to an end
const ON_TOP = 2 * PAIR; // mm: how far an end left on top goes in
const BARE = 30; // the cost of a bare mm, in mm run
const ENTRY = 1.2; // mm: three pairs. An end that goes in this little does not count as lying on or under
const SEEN = 0.15; // mm²: less than this turned over is not seen
const NAKED = 0.5; // mm²: an end that is shortened may leave this much without cover, no more
const ROW = 0.02; // mm: the lines the areas are summed on
const EDGE = 0.2; // mm: two columns nearer than this touch «edge to edge»
const DEEP = 0.2; // mm: how far, on average, an end may go into the other column and still be «edge to edge»
const SERIF_SIN = Math.sin((35 * Math.PI) / 180); // the line of the stem's end runs along the serif within this angle
const SERIF_LONG = 0.6; // a serif is at least this long, against the width of the stem
const SERIF_TOUCH = 0.3; // the part of the stem's end that must touch
const END_TO_END = 1; // mm: how far from the other's end two ends still meet «end to end»
const SAME = 0.05; // mm: one point
const HOP = SEW_STRAIGHT; // mm: from the end just sewn to an accent or a dot, or back, unless their nearest points are farther
const CROSS = 2.5; // mm: how far from an end the needle goes into the column beside it

// ---- points and segments

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function pointSeg(q: Vec2, a: Vec2, b: Vec2): number {
  const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y;
  const t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / l)) : 0;
  return Math.hypot(q[0] - a[0] - x * t, q[1] - a[1] - y * t);
}

/** Where on a→b (0–1) it crosses c→d; NaN: nowhere, or they run along each other. */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1], den = x * v - y * u;
  if (Math.abs(den) < 1e-14) return NaN;
  const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / den, s = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / den;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? t : NaN;
}

function segSeg(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (!Number.isNaN(crossing(a, b, c, d))) return 0;
  return Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b));
}

// ---- spans: pieces of a line, [from, to, from, to, …]

type Spans = number[];

function merge(s: Spans[]): Spans {
  const all: [number, number][] = [];
  for (const x of s) for (let i = 0; i < x.length; i += 2) all.push([x[i], x[i + 1]]);
  all.sort((p, q) => p[0] - q[0]);
  const out: Spans = [];
  for (const [a, b] of all) {
    if (out.length && a <= out[out.length - 1] + 1e-12) out[out.length - 1] = Math.max(out[out.length - 1], b);
    else out.push(a, b);
  }
  return out;
}

function both(a: Spans, b: Spans): Spans {
  const out: Spans = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const lo = Math.max(a[i], b[j]), hi = Math.min(a[i + 1], b[j + 1]);
    if (hi > lo) out.push(lo, hi);
    if (a[i + 1] < b[j + 1]) i += 2;
    else j += 2;
  }
  return out;
}

/** What of `a` is not in `b`. */
function minus(a: Spans, b: Spans): Spans {
  const out: Spans = [];
  for (let i = 0; i < a.length; i += 2) {
    let lo = a[i];
    for (let j = 0; j < b.length && b[j] < a[i + 1]; j += 2) {
      if (b[j + 1] <= lo) continue;
      if (b[j] > lo) out.push(lo, b[j]);
      lo = b[j + 1];
    }
    if (lo < a[i + 1]) out.push(lo, a[i + 1]);
  }
  return out;
}

function total(s: Spans): number {
  let l = 0;
  for (let i = 0; i < s.length; i += 2) l += s[i + 1] - s[i];
  return l;
}

/** Where a→b (0–1) is within `r` of the segment c→d. */
function nearSpan(a: Vec2, b: Vec2, c: Vec2, d: Vec2, r: number): Spans {
  const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y;
  let lo = Infinity, hi = -Infinity;
  const add = (s: number, t: number) => {
    s = Math.max(0, s);
    t = Math.min(1, t);
    if (s < t) (lo = Math.min(lo, s)), (hi = Math.max(hi, t));
  };
  for (const q of [c, d]) {
    const m = ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / l, h = r * r - (q[0] - a[0] - x * m) ** 2 - (q[1] - a[1] - y * m) ** 2;
    if (h > 0) add(m - Math.sqrt(h / l), m + Math.sqrt(h / l));
  }
  const u = d[0] - c[0], v = d[1] - c[1], k = Math.hypot(u, v);
  if (k > 1e-12) {
    // along the segment 0…k, across it −r…r: two bands, both linear in t
    let s = 0, t = 1;
    for (const [p, q, from, to] of [
      [((a[0] - c[0]) * u + (a[1] - c[1]) * v) / k, (x * u + y * v) / k, 0, k],
      [((a[1] - c[1]) * u - (a[0] - c[0]) * v) / k, (y * u - x * v) / k, -r, r],
    ]) {
      if (Math.abs(q) < 1e-14) {
        if (p < from || p > to) return lo < hi ? [lo, hi] : [];
        continue;
      }
      const e = (from - p) / q, f = (to - p) / q;
      s = Math.max(s, Math.min(e, f));
      t = Math.min(t, Math.max(e, f));
    }
    add(s, t);
  }
  return lo < hi ? [lo, hi] : [];
}

// ---- strips

type Box = [number, number, number, number];
const boxOf = (p: Vec2[]): Box => {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of p) (b[0] = Math.min(b[0], x)), (b[1] = Math.min(b[1], y)), (b[2] = Math.max(b[2], x)), (b[3] = Math.max(b[3], y));
  return b;
};
const apart = (a: Box, b: Box, r: number) => a[0] > b[2] + r || b[0] > a[2] + r || a[1] > b[3] + r || b[1] > a[3] + r;

/** What a stretch of column covers: its quads, and the edge around them. */
interface Strip {
  quads: { p: Vec2[]; box: Box }[];
  edge: { a: Vec2; b: Vec2; box: Box }[];
  box: Box;
}

function strip(left: Vec2[], right: Vec2[]): Strip {
  const quads: Strip["quads"] = [], edge: Strip["edge"] = [], n = left.length;
  const side = (a: Vec2, b: Vec2) => a[0] === b[0] && a[1] === b[1] ? 0 : edge.push({ a, b, box: boxOf([a, b]) });
  side(left[0], right[0]);
  for (let i = 1; i < n; i++) {
    const p = [left[i - 1], left[i], right[i], right[i - 1]];
    quads.push({ p, box: boxOf(p) });
    side(left[i - 1], left[i]);
    side(right[i - 1], right[i]);
  }
  side(left[n - 1], right[n - 1]);
  return { quads, edge, box: boxOf([...left, ...right]) };
}

/** Is x left of the side a–b where it passes y: the same answer whichever way the side is written. */
function sideAt(a: Vec2, b: Vec2, x: number, y: number): boolean {
  if (a[1] > y === b[1] > y) return false;
  const [p, q] = a[1] < b[1] ? [a, b] : [b, a];
  return x < p[0] + ((y - p[1]) * (q[0] - p[0])) / (q[1] - p[1]);
}

function inside(s: Strip, x: number, y: number): boolean {
  if (x < s.box[0] || x > s.box[2] || y < s.box[1] || y > s.box[3]) return false;
  for (const { p, box } of s.quads) {
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
    let k = false;
    for (let i = 0, j = 3; i < 4; j = i++) if (sideAt(p[j], p[i], x, y)) k = !k;
    if (k) return true;
  }
  return false;
}

/** How far a point is from the strip's edge, no farther than `cap`. */
function edgeDist(s: Strip, q: Vec2, cap = Infinity): number {
  for (const { a, b, box } of s.edge) {
    if (q[0] < box[0] - cap || q[0] > box[2] + cap || q[1] < box[1] - cap || q[1] > box[3] + cap) continue;
    cap = Math.min(cap, pointSeg(q, a, b));
  }
  return cap;
}

const deep = (s: Strip, q: Vec2, m: number) => inside(s, q[0], q[1]) && edgeDist(s, q, m) >= m;
const within = (s: Strip, q: Vec2, r: number) => inside(s, q[0], q[1]) || edgeDist(s, q, r + 1) <= r;

/** How far a point is from the strip: 0 on it. */
const edgeOr = (s: Strip, q: Vec2) => (inside(s, q[0], q[1]) ? 0 : edgeDist(s, q));

function lineDist(s: Strip, line: Vec2[], cap: number): number {
  if (apart(s.box, boxOf(line), cap)) return cap;
  if (line.some((q) => inside(s, q[0], q[1]))) return 0;
  for (let i = 1; i < line.length; i++) {
    const box = boxOf([line[i - 1], line[i]]);
    for (const e of s.edge) if (!apart(e.box, box, cap)) cap = Math.min(cap, segSeg(line[i - 1], line[i], e.a, e.b));
  }
  return cap;
}

function stripDist(s: Strip, t: Strip, cap: number): number {
  if (apart(s.box, t.box, cap)) return cap;
  if (inside(s, ...t.edge[0].a) || inside(t, ...s.edge[0].a)) return 0;
  for (const e of s.edge) {
    if (apart(e.box, t.box, cap)) continue;
    for (const f of t.edge) if (!apart(e.box, f.box, cap)) cap = Math.min(cap, segSeg(e.a, e.b, f.a, f.b));
  }
  return cap;
}

/** The nearest points of two edges, the first on `s`; where many are nearly as near, those towards the middle of `t`. */
function nearest(s: Strip, t: Strip): [Vec2, Vec2] {
  const [x0, y0, x1, y1] = t.box, middle: Vec2 = [(x0 + x1) / 2, (y0 + y1) / 2], far = (p: Vec2, q: Vec2) => dist(p, q) + 0.1 * dist(p, middle);
  let best = Infinity, out: [Vec2, Vec2] = [s.edge[0].a, t.edge[0].a];
  const on = (q: Vec2, a: Vec2, b: Vec2): Vec2 => {
    const x = b[0] - a[0], y = b[1] - a[1];
    return mix(a, b, Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / (x * x + y * y || 1))));
  };
  for (const e of s.edge)
    for (const f of t.edge)
      for (const h of [0, 0.5, 1]) {
        const a = mix(e.a, e.b, h), b = mix(f.a, f.b, h);
        for (const [p, q] of [[a, on(a, f.a, f.b)], [on(b, e.a, e.b), b]]) if (far(p, q) < best - 1e-9) (best = far(p, q)), (out = [p, q]);
      }
  return out;
}

/** Where a→b (0–1) lies on the strip grown by `r`. */
function onStrip(s: Strip, a: Vec2, b: Vec2, r = 0): Spans {
  const box = boxOf([a, b]), out: Spans[] = [];
  if (apart(s.box, box, r)) return [];
  for (const { p, box: q } of s.quads) {
    if (apart(q, box, 0)) continue;
    const t = [0, 1];
    for (let i = 0, j = 3; i < 4; j = i++) {
      const x = crossing(a, b, p[j], p[i]);
      if (!Number.isNaN(x)) t.push(x);
    }
    t.sort((x, y) => x - y);
    for (let i = 1; i < t.length; i++) {
      if (t[i] - t[i - 1] < 1e-12) continue;
      const m = mix(a, b, (t[i] + t[i - 1]) / 2);
      let k = false;
      for (let g = 0, j = 3; g < 4; j = g++) if (sideAt(p[j], p[g], m[0], m[1])) k = !k;
      if (k) out.push([t[i - 1], t[i]]);
    }
  }
  if (r > 0) for (const e of s.edge) if (!apart(e.box, box, r)) out.push(nearSpan(a, b, e.a, e.b, r));
  return merge(out);
}

/** Where a→b (0–1) lies on the strip, at least `m` from its edge. */
function deepOn(s: Strip, a: Vec2, b: Vec2, m: number): Spans {
  const on = onStrip(s, a, b);
  if (!on.length) return on;
  const box = boxOf([a, b]);
  return minus(on, merge(s.edge.filter((e) => !apart(e.box, box, m)).map((e) => nearSpan(a, b, e.a, e.b, m))));
}

/** A line under several strips together, at least `m` from the edge they leave bare. */
function covered(line: Vec2[], under: Strip[], m: number): boolean {
  const on = (x: number, y: number) => under.some((s) => inside(s, x, y));
  if (!on(line[0][0], line[0][1])) return false;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], box = boxOf([a, b]);
    for (const s of under) {
      if (apart(s.box, box, m)) continue;
      for (const e of s.edge) {
        if (apart(e.box, box, m) || segSeg(a, b, e.a, e.b) >= m - 1e-9) continue;
        // the parts of this side with the strips on one hand only
        const t = [0, 1];
        for (const o of under) {
          if (o === s || apart(o.box, e.box, 0)) continue;
          for (const f of o.edge) {
            if (apart(f.box, e.box, 0)) continue;
            const x = crossing(e.a, e.b, f.a, f.b);
            if (!Number.isNaN(x)) t.push(x);
          }
        }
        t.sort((x, y) => x - y);
        const l = dist(e.a, e.b), nx = ((e.a[1] - e.b[1]) / l) * 1e-5, ny = ((e.b[0] - e.a[0]) / l) * 1e-5;
        for (let k = 1; k < t.length; k++) {
          if ((t[k] - t[k - 1]) * l < 1e-6) continue;
          const c = mix(e.a, e.b, (t[k] + t[k - 1]) / 2);
          if (on(c[0] + nx, c[1] + ny) === on(c[0] - nx, c[1] - ny)) continue;
          if (segSeg(a, b, mix(e.a, e.b, t[k - 1]), mix(e.a, e.b, t[k])) < m - 1e-9) return false;
        }
      }
    }
  }
  return true;
}

/** A shape read line by line: what of the line at height y is on it (mm). */
interface Rows {
  box: Box;
  at: (y: number) => Spans;
}

function rows(s: Strip, grow = 0): Rows {
  const box: Box = [s.box[0] - grow, s.box[1] - grow, s.box[2] + grow, s.box[3] + grow], x0 = box[0] - 1, w = box[2] - box[0] + 2;
  const memo = new Map<number, Spans>();
  return {
    box,
    at: (y) => {
      let r = memo.get(y);
      if (!r) memo.set(y, (r = y < box[1] || y > box[3] ? [] : onStrip(s, [x0, y], [x0 + w, y], grow).map((t) => x0 + w * t)));
      return r;
    },
  };
}

const meet = (r: Rows[], less: Rows[] = []): Rows => ({
  box: [0, 1, 2, 3].map((i) => (i < 2 ? Math.max : Math.min)(...r.map((x) => x.box[i]))) as Box,
  at: (y) => {
    let s = r[0].at(y);
    for (let i = 1; s.length && i < r.length; i++) s = both(s, r[i].at(y));
    for (let i = 0; s.length && i < less.length; i++) s = minus(s, less[i].at(y));
    return s;
  },
});

/** The heights are the same for every shape: the lines read once serve them all. */
function eachRow(r: Rows, see: (s: Spans, y: number) => void): void {
  if (r.box[0] >= r.box[2]) return;
  for (let k = Math.ceil(r.box[1] / ROW - 0.5); (k + 0.5) * ROW < r.box[3]; k++) see(r.at((k + 0.5) * ROW), (k + 0.5) * ROW);
}

function area(r: Rows): number {
  let a = 0;
  eachRow(r, (s) => (a += total(s) * ROW));
  return a;
}

// ---- columns

/** A place on a column is `u`: the number of a point, and how far on to the next. */
class Column {
  readonly n: number;
  readonly mid: Vec2[];
  /** How far along the centre line each point is, mm. */
  readonly far: number[] = [0];
  readonly whole: Strip;
  readonly rows: Rows;
  constructor(readonly id: string, readonly left: Vec2[], readonly right: Vec2[]) {
    this.n = left.length;
    this.mid = left.map((p, i) => mix(p, right[i], 0.5));
    for (let i = 1; i < this.n; i++) this.far.push(this.far[i - 1] + dist(this.mid[i - 1], this.mid[i]));
    this.whole = this.strip(0, this.last);
    this.rows = rows(this.whole);
  }
  get last() {
    return this.n - 1;
  }
  get length() {
    return this.far[this.n - 1];
  }
  at(p: Vec2[], u: number): Vec2 {
    const i = Math.min(Math.floor(u), this.n - 2);
    return mix(p[i], p[i + 1], u - i);
  }
  /** The centre line, l mm along. */
  along(l: number): Vec2 {
    return this.at(this.mid, this.uAt(l));
  }
  uAt(l: number): number {
    l = Math.max(0, Math.min(this.length, l));
    for (let i = 0; i < this.n - 1; i++)
      if (this.far[i + 1] >= l) {
        const d = this.far[i + 1] - this.far[i];
        return i + (d ? (l - this.far[i]) / d : 0);
      }
    return this.last;
  }
  mm(u: number): number {
    const i = Math.min(Math.floor(u), this.n - 2);
    return this.far[i] + (this.far[i + 1] - this.far[i]) * (u - i);
  }
  slice(p: Vec2[], a: number, b: number): Vec2[] {
    return [this.at(p, a), ...p.slice(Math.ceil(a + 1e-9), Math.floor(b - 1e-9) + 1), this.at(p, b)];
  }
  strip(a: number, b: number): Strip {
    return strip(this.slice(this.left, a, b), this.slice(this.right, a, b));
  }
  /** The place on the centre line nearest to a point. */
  near(q: Vec2): number {
    let best = Infinity, l = 0;
    for (let i = 1; i < this.n; i++) {
      const a = this.mid[i - 1], b = this.mid[i], x = b[0] - a[0], y = b[1] - a[1], k = x * x + y * y;
      const t = k ? Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / k)) : 0, d = dist(q, mix(a, b, t));
      if (d < best) (best = d), (l = this.far[i - 1] + Math.sqrt(k) * t);
    }
    return this.uAt(l);
  }
  /** The place whose stitch passes nearest to a point. */
  stitchAt(q: Vec2): number {
    let best = Infinity, u = 0;
    for (let l = 0; l <= this.length; l += 0.1) {
      const v = this.uAt(l), d = pointSeg(q, this.at(this.left, v), this.at(this.right, v));
      if (d < best - 1e-9) (best = d), (u = v);
    }
    return u;
  }
  /** Its longest stitch, mm. */
  get width(): number {
    return Math.max(...this.left.map((p, i) => dist(p, this.right[i])));
  }
}

/** Shortened at its ends by some mm. */
const shorter = (c: Column, by: [number, number]) => {
  if (!by[0] && !by[1]) return c;
  const a = by[0] ? c.uAt(by[0]) : 0, b = by[1] ? c.uAt(c.length - by[1]) : c.last;
  return new Column(c.id, c.slice(c.left, a, b), c.slice(c.right, a, b));
};

// ---- where the columns meet

interface Contact {
  c: Column;
  end: 0 | 1;
  o: Column;
  u: number;
  /** The end of `c` lies along the side of `o`: a stem on its serif. */
  side: boolean;
  /** The strip along the line of the end: under it the thread passes covered, while both are still to be sewn. */
  bridge: Strip;
}

/** Where a column ends edge to edge against another, from the shapes alone. `wide`: the place is the stitch that comes
 *  nearest to the end, not the centre line's nearest point: with slanted stitches the two are apart. */
function contacts(cols: Column[], wide: boolean): Contact[] {
  const out: Contact[] = [];
  for (const c of cols)
    for (const end of [0, 1] as const) {
      const u = end ? c.last : 0, a = c.at(c.left, u), b = c.at(c.right, u), w = dist(a, b), q = c.at(c.mid, u);
      if (w < 0.2) continue;
      for (const o of cols) {
        if (o === c || total(onStrip(o.whole, a, b, EDGE)) < SERIF_TOUCH) continue;
        if (area(meet([c.rows, o.rows])) > DEEP * w) continue;
        const v = o.near(q), l = o.mm(v), p = o.along(l - 0.3), t = o.along(l + 0.3), x = t[0] - p[0], y = t[1] - p[1];
        const sin = Math.abs((b[0] - a[0]) * y - (b[1] - a[1]) * x) / (w * Math.hypot(x, y) || 1);
        const side = sin < SERIF_SIN && o.length > SERIF_LONG * w;
        if (!side && Math.min(l, o.length - l) > END_TO_END) continue;
        const g = EDGE + 0.05, nx = ((a[1] - b[1]) / w) * g, ny = ((b[0] - a[0]) / w) * g;
        out.push({ c, end, o, u: wide && side ? o.stitchAt(q) : v, side, bridge: strip([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]], [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny]]) });
      }
    }
  return out;
}

const touches = (con: Contact[], a: Column, end: 0 | 1, b: Column) => con.some((k) => k.c === a && k.end === end && k.o === b);

/** Where to cut `c` so that the needle stays covered by `o`: where its centre line, and where a stitch of it, lie longest under `o`. */
function meeting(c: Column, o: Column, x: Rows, margin: number): number[] {
  const out: number[] = [], pieces: Spans[] = [];
  for (let i = 1; i < c.n; i++) {
    const l = c.far[i] - c.far[i - 1];
    if (l > 0) pieces.push(deepOn(o.whole, c.mid[i - 1], c.mid[i], margin).map((t) => c.far[i - 1] + l * t));
  }
  let best = 0, at = -1;
  // two pieces that touch at a point of the column are one
  const s = merge(pieces.map((p) => p.map((v, i) => (i % 2 ? v + 1e-9 : v))));
  for (let i = 0; i < s.length; i += 2) if (s[i + 1] - s[i] > best + 1e-7) (best = s[i + 1] - s[i]), (at = (s[i] + s[i + 1]) / 2);
  if (at >= 0) out.push(c.uAt(at));
  else {
    // the widest line half way up the part they share
    let lo = Infinity, hi = -Infinity;
    eachRow(x, (r, y) => {
      if (r.length) (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
    });
    let w = 0, p: Vec2 = c.mid[0], near = Infinity;
    eachRow(x, (r, y) => {
      if (!r.length || Math.abs(y - (lo + hi) / 2) > near - 1e-9) return;
      (near = Math.abs(y - (lo + hi) / 2)), (w = 0);
      for (let i = 0; i < r.length; i += 2) if (r[i + 1] - r[i] > w) (w = r[i + 1] - r[i]), (p = [(r[i] + r[i + 1]) / 2, y]);
    });
    out.push(c.near(p));
  }
  let long = 0, cut = -1;
  for (let l = 0; l <= c.length; l += 0.1) {
    const u = c.uAt(l), a = c.at(c.left, u), b = c.at(c.right, u), v = total(deepOn(o.whole, a, b, margin)) * dist(a, b);
    if (v > long + 1e-6) (long = v), (cut = u);
  }
  if (cut >= 0 && long > 0.15) out.push(cut);
  return out;
}

/** Who lies on whom in the drawing: `over` hides `under` there. Without the entries of the ends (but for `all`), nor what a third column hides of both. */
interface Lies {
  under: number;
  over: number;
  where: Rows;
}

function drawnOrder(cols: Column[], all = false): Lies[] {
  const out: Lies[] = [];
  const entries = (c: Column, o: Column): Rows[] => {
    const r: Rows[] = [];
    for (const end of [0, 1]) {
      if (!within(o.whole, c.mid[end ? c.last : 0], 0.03)) continue;
      let l = 0;
      for (; l < c.length; l += 0.05) {
        const q = c.along(end ? c.length - l - 0.02 : l + 0.02);
        if (!inside(o.whole, q[0], q[1])) break;
      }
      // an entry comes out again, by as much as it goes in at least: a short piece that lies on the other one is no entry
      if (l <= ENTRY + 0.1 && c.length - l >= l) r.push(rows(end ? c.strip(c.uAt(c.length - l - 0.6), c.last) : c.strip(0, c.uAt(l + 0.6)), 0.05));
    }
    return r;
  };
  for (let i = 0; i < cols.length; i++)
    for (let j = i + 1; j < cols.length; j++) {
      const two = [cols[i].rows, cols[j].rows];
      if (area(meet(two)) < SEEN) continue;
      const where = meet(two, [...(all ? [] : [...entries(cols[i], cols[j]), ...entries(cols[j], cols[i])]), ...cols.slice(j + 1).map((c) => c.rows)]);
      if (area(where) >= SEEN) out.push({ under: i, over: j, where });
    }
  return out;
}

// ---- sets of stretches, up to 53: a number, one bit each, read in two halves

const HALF = 2 ** 27;
const ONE = 2 ** 31; // below it a set is read in one go
const and = (a: number, b: number) => (a < ONE && b < ONE ? a & b : ((a % HALF) & b % HALF) + ((a / HALF) & (b / HALF)) * HALF);
const or = (a: number, b: number) => a + b - and(a, b);
const less = (a: number, b: number) => a - and(a, b);
const has = (a: number, k: number) => (a < ONE ? k < 31 && ((a >> k) & 1) === 1 : Math.floor(a / 2 ** k) % 2 === 1);
const count = (a: number) => {
  let n = 0;
  for (; a; a = Math.floor(a / 2)) n += a % 2;
  return n;
};

/** The least first, by the numbers in order; two equal ones are the same. */
class Queue {
  private h: number[][] = [];
  get size() {
    return this.h.length;
  }
  private before(a: number[], b: number[]) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
    return false;
  }
  push(x: number[]) {
    const h = this.h;
    let i = h.push(x) - 1;
    for (let p; i && this.before(x, h[(p = (i - 1) >> 1)]); i = p) h[i] = h[p];
    h[i] = x;
  }
  pop(): number[] {
    const h = this.h, top = h[0], x = h.pop()!;
    if (h.length) {
      let i = 0;
      for (let k; (k = 2 * i + 1) < h.length; i = k) {
        if (k + 1 < h.length && this.before(h[k + 1], h[k])) k++;
        if (!this.before(h[k], x)) break;
        h[i] = h[k];
      }
      h[i] = x;
    }
    return top;
  }
}

/** The nearest point first, the one written first of two as near. */
class Near {
  private d = new Float64Array(256);
  private i = new Int32Array(256);
  size = 0;
  push(d: number, i: number) {
    if (this.size === this.d.length) {
      const [a, b] = [this.d, this.i];
      (this.d = new Float64Array(2 * a.length)).set(a);
      (this.i = new Int32Array(2 * b.length)).set(b);
    }
    const D = this.d, I = this.i;
    let k = this.size++;
    for (let p; k && ((p = (k - 1) >> 1), d < D[p] || (d === D[p] && i < I[p])); k = p) (D[k] = D[p]), (I[k] = I[p]);
    (D[k] = d), (I[k] = i);
  }
  /** How far the first is; `pop` says which. */
  get far() {
    return this.d[0];
  }
  pop(): number {
    const D = this.d, I = this.i, top = I[0], n = --this.size, d = D[n], i = I[n];
    let k = 0;
    for (let c; (c = 2 * k + 1) < n; k = c) {
      if (c + 1 < n && (D[c + 1] < D[c] || (D[c + 1] === D[c] && I[c + 1] < I[c]))) c++;
      if (!(D[c] < d || (D[c] === d && I[c] < i))) break;
      (D[k] = D[c]), (I[k] = I[c]);
    }
    if (n) (D[k] = d), (I[k] = i);
    return top;
  }
}

// ---- the search

interface Piece {
  c: number;
  a: number;
  b: number;
  /** Sewn from b to a. */
  back: boolean;
  /** The run that comes before. */
  run: Vec2[];
}
interface Found {
  pieces: Piece[];
  on: number;
  run: number;
}

/** Whether a column that lies under another is cut where it comes out; `all`: one that only enters the other too. */
type Out = false | true | "all";

interface Ask {
  start: Vec2;
  end: Vec2;
  /** Places where a column has to be cut: the start or the end is there. */
  forced: Map<string, Vec2[]>;
  /** A column on another in the drawing stays on it. */
  ordered: boolean;
  /** A column that lies under another is cut where it comes out: the rest may be sewn after the one on top. */
  out: Out;
  /** For wide columns and slanted stitches: the needle goes farther into the column beside it. */
  wide: boolean;
  /** How far inside what covers it a run keeps, mm. */
  margin: number;
}

/** Where a column comes out from under one drawn over it: cut there, only what is covered has to be sewn first. */
function outOf(c: Column, o: Column): { u: number; q: Vec2 }[] {
  const out: { u: number; q: Vec2 }[] = [];
  let was: Spans | null = null, last = 0;
  for (let l = 0; ; l = Math.min(l + 0.1, c.length)) {
    const at = (m: number) => [c.at(c.left, c.uAt(m)), c.at(c.right, c.uAt(m))], [a, b] = at(l), on = onStrip(o.whole, a, b), under = total(on) * dist(a, b) > 0.02;
    if (was && under !== total(was) > 0) {
      const s = under ? on : was, m = under ? last : l, [p, q] = at(m); // the place on the first stitch that is free, beside what was covered
      out.push({ u: c.uAt(m), q: mix(p, q, (s[0] + s[s.length - 1]) / 2) });
    }
    if (l >= c.length) return out;
    (was = under ? on : []), (last = l);
  }
}

/** An accent or a dot, and the way there from the body of the letter, by their nearest points: from each of the two, inwards. */
interface Hop {
  part: number;
  body: Vec2[];
  dot: Vec2[];
  mm: number;
}

/** The part each column belongs to: 0 the body, that is larger than all the others together twice over; else null. */
function partsOf(cols: Column[]): number[] | null {
  const of = cols.map(() => -1);
  let n = 0;
  cols.forEach((_, i) => {
    if (of[i] >= 0) return;
    const next = [i];
    of[i] = n;
    for (let k; (k = next.pop()) !== undefined; ) cols.forEach((c, j) => of[j] < 0 && stripDist(cols[k!].whole, c.whole, 0.5 + 1e-6) <= 0.5 && ((of[j] = n), next.push(j)));
    n++;
  });
  const size = Array.from({ length: n }, (_, p) => cols.reduce((s, c, i) => s + (of[i] === p ? area(c.rows) : 0), 0)), big = size.indexOf(Math.max(...size));
  if (n > 1 && size[big] < 2 * size.reduce((s, x, p) => s + (p === big ? 0 : x), 0)) return null;
  return of.map((p) => (p === big ? 0 : p < big ? p + 1 : p));
}

function hopsOf(cols: Column[], parts: number[]): Hop[] {
  const inwards = (c: Column, p: Vec2): Vec2[] => {
    let l = Math.max(Math.min(0.5, c.length / 2), Math.min(c.length - 0.5, c.mm(c.stitchAt(p))));
    // near a pointed end: along the column to where it is wide enough for the thread
    for (let k = 0; k < 40 && Math.abs(l - c.length / 2) > 0.1 && !deep(c.whole, c.along(l), MARGIN + 0.05); k++) l += l < c.length / 2 ? 0.1 : -0.1;
    const to = c.along(l), far = dist(p, to), out: Vec2[] = [];
    let x = 0.1;
    while (x < far && !deep(c.whole, mix(p, to, x / far), MARGIN + 0.05)) x += 0.05;
    for (; x < far; x += 0.9) out.push(mix(p, to, x / far));
    return [...out, to];
  };
  return Array.from({ length: Math.max(...parts) }, (_, k): Hop => {
    let best: Hop | null = null;
    cols.forEach((c, i) => cols.forEach((d, j) => {
      if (parts[i] || parts[j] !== k + 1) return;
      const [p, q] = nearest(c.whole, d.whole);
      if (!best || dist(p, q) < best.mm - 1e-9) best = { part: k + 1, body: inwards(c, p), dot: inwards(d, q), mm: dist(p, q) };
    }));
    return best!;
  });
}

/** The columns, some shortened, and all that follows from them alone. */
interface Shape {
  cols: Column[];
  con: Contact[];
  /** For each column: where to cut it, and which of those places are the middle of a serif. */
  meets: number[][];
  mids: number[][];
  /** For each column: where it comes out from under another. */
  outs: { u: number; q: Vec2 }[][];
  order: Lies[];
  /** For each column its part, and the ways between the parts. */
  parts: number[];
  hops: Hop[];
  /** How far from an end the needle goes into the column beside it, mm. */
  cross: number;
  margin: number;
}

function shape(cols: Column[], wide: boolean, margin: number, out: Out): Shape {
  const con = contacts(cols, wide), mids = cols.map(() => [] as number[]), outs = cols.map(() => [] as { u: number; q: Vec2 }[]), meets = cols.map(() => [] as number[]);
  for (let i = 0; i < cols.length; i++)
    for (let j = i + 1; j < cols.length; j++) {
      const a = cols[i], b = cols[j];
      if (([0, 1] as const).some((e) => touches(con, a, e, b) || touches(con, b, e, a))) continue;
      const x = meet([a.rows, b.rows]);
      if (area(x) < 0.01) continue;
      meets[i].push(...meeting(a, b, x, margin));
      meets[j].push(...meeting(b, a, x, margin));
    }
  // a stem comes down on the middle of its serif: there the serif may be two halves
  for (const { o, u, side } of con)
    if (side && END < o.mm(u) && o.mm(u) < o.length - END) {
      const i = cols.indexOf(o);
      meets[i].unshift(u);
      mids[i].push(u);
    }
  const order = drawnOrder(cols, out === "all");
  if (out) for (const { under, over } of order)
    for (const x of outOf(cols[under], cols[over])) {
      outs[under].push(x);
      // and the one on top beside it: sewn up to there, the needle is where the other goes on
      outs[over].push({ u: cols[over].stitchAt(x.q), q: x.q });
    }
  const parts = partsOf(cols) ?? cols.map(() => 0);
  return { cols, con, meets, mids, outs, order, parts, hops: hopsOf(cols, parts), cross: wide ? Math.max(CROSS, ...cols.map((c) => c.width / 2 + 0.6)) : CROSS, margin };
}

/** Whether looking farther changes anything: a wide column, or slanted stitches where one ends on another. */
function wider(cols: Column[]): boolean {
  if (cols.some((c) => c.width / 2 + 0.6 > CROSS)) return true;
  const near = contacts(cols, false);
  return contacts(cols, true).some(({ o, u }, i) => Math.abs(o.mm(u) - o.mm(near[i].u)) > PAIR);
}

/** How many states a graph remembers at most; then it begins again. Only time and memory hang on it, never the answer. */
const MEMO = 8192;
/** The same, for how many sets of stretches it remembers which ways are open. */
const OPEN = 1024;

/** What was worked out already, by name. Only to save time: past `most` the oldest goes, and is worked out again if asked for. */
class Kept<T> {
  private readonly m = new Map<string, T>();
  constructor(private readonly most: number) {}
  get(id: string, make: () => T): T {
    let v = this.m.get(id);
    if (v === undefined) v = make();
    else this.m.delete(id);
    this.m.set(id, v);
    if (this.m.size > this.most) this.m.delete(this.m.keys().next().value!);
    return v;
  }
}

/** A step of a route as the search leaves it: from which state, which piece, and the inner point the run before it goes to. */
interface Back {
  done: number;
  at: number;
  piece: number[];
  back: boolean;
  to: number;
}

/** A way between two points: what may cover it, and with what left to sew it was covered. */
interface Way {
  /** Its number in the letter; -1: a way from a start, on its own. */
  id: number;
  line: Vec2[];
  l: number;
  near: number;
  bridges: number[];
  /** To an accent or a dot, in sight: open always. */
  hop?: true;
  seen: Map<number, boolean>;
}

/** The ways from one point, side by side: read many times, so in plain arrays. */
interface Links {
  to: Int32Array;
  l: Float64Array;
  id: Int32Array;
  way: Way[];
}
const linksOf = (v: [number, Way][]): Links => ({ to: Int32Array.from(v, (x) => x[0]), l: Float64Array.from(v, (x) => x[1].l), id: Int32Array.from(v, (x) => x[1].id), way: v.map((x) => x[1]) });

/** A search from one start, that stops at each finished route and can go on: the end matters only to who asks. */
interface Walk {
  start: Vec2;
  /** The first choice: `first` of the letter counts. */
  ordered: boolean;
  twin: Map<number, number>;
  tries: number;
  weight: number;
  quick: boolean;
  h: Queue;
  best: Map<number | string, [number, number, number]>;
  back: Map<number | string, Back>;
  tried: number;
  /** The routes finished so far, in the order found. */
  done: { at: number; tried: number; on: number; mm: number; steps: Back[]; found?: Found }[];
  over: "" | "all" | "tries";
}

/** The graph of a letter, once for all the searches on the same columns, cut at the same places. */
class Letter {
  private readonly st: { c: Column; ci: number; a: number; b: number; s: Strip }[] = [];
  private readonly of: number[][] = [];
  /** The points, their neighbours in a written order, and what may cover the way between. */
  private readonly pt: Vec2[] = [];
  private links: Links[] = [];
  private readonly inner: number[][] = [];
  private readonly out: number[][] = [];
  private readonly need: number[][] = [];
  private readonly trueAt = new Map<number, Vec2>();
  private readonly capLine = new Map<number, number[]>();
  private readonly beside = new Map<number, [number, number]>();
  private readonly bridges: { a: number; b: number; s: Strip }[] = [];
  private readonly inners: number[];
  private readonly nearMemo = new Map<number, number[]>();
  private readonly gapNear = new Map<number, number>();
  private readonly gapMemo = new Map<number, Map<number, number>>();
  private readonly capUnder: number[][] = [];
  private readonly first: number[];
  private readonly joined: number[];
  /** The dead ends, and where they leave from. */
  private readonly foot = new Map<number, Vec2>();
  private readonly runMemo = new Map<number | string, Float64Array>();
  private readonly startWays = new Map<string, Links>();
  private readonly walks = new Kept<Walk>(16);
  private readonly half: boolean[][];
  private readonly colSet: number[];
  private readonly colHalf: boolean[];
  private readonly holdMemo = new Map<number, number>();
  private readonly aliveMemo = new Map<number | string, boolean>();
  /** For what is still to be sewn: each way, 0 not asked yet, 1 open, 2 closed. */
  private readonly openMemo = new Map<number, Uint8Array>();
  /** From each point to those near it, as `nearby`: how far. */
  private readonly nearFar = new Map<number, Float64Array>();
  private readonly leftMemo = new Map<number, number>();
  private ways = 0;
  private far = new Float64Array(0);
  private readonly near = new Near();
  readonly tooMany: boolean;
  private readonly cross: number;
  private readonly margin: number;

  /** The ways to the accents and the dots, and the part of each stretch. */
  private readonly hops: { part: number; body: number; dot: number }[] = [];
  private readonly part: number[] = [];
  private readonly comesOut: { k: number; i: number; side: number[] }[] = [];
  constructor({ cols, con, meets, mids, outs, order, parts, hops, cross, margin }: Shape, forced: Map<string, Vec2[]>) {
    this.cross = cross;
    this.margin = margin;
    cols.forEach((c, ci) => {
      let us = [0, c.last];
      for (const u of (forced.get(c.id) ?? []).map((q) => c.near(q))) if (us.every((v) => Math.abs(c.mm(u) - c.mm(v)) > SAME)) us.push(u);
      for (const u of meets[ci]) if (END < c.mm(u) && c.mm(u) < c.length - END && us.every((v) => Math.abs(c.mm(u) - c.mm(v)) >= END)) us.push(u);
      for (const { u } of outs[ci]) if (END < c.mm(u) && c.mm(u) < c.length - END && us.every((v) => Math.abs(c.mm(u) - c.mm(v)) >= 0.4)) us.push(u);
      us = us.sort((a, b) => a - b).filter((u) => u === 0 || u === c.last || (SAME < c.mm(u) && c.mm(u) < c.length - SAME));
      this.of.push([]);
      for (let i = 1; i < us.length; i++) {
        this.of[ci].push(this.st.length);
        this.st.push({ c, ci, a: us[i - 1], b: us[i], s: c.strip(us[i - 1], us[i]) });
      }
    });
    const st = this.st, n = st.length;
    this.tooMany = n > 53;
    this.half = st.map((x) => [x.a, x.b].map((u) => mids[x.ci].some((v) => Math.abs(x.c.mm(u) - x.c.mm(v)) < SAME)));
    this.colSet = this.of.map((k) => k.reduce((m, i) => m + 2 ** i, 0));
    this.colHalf = mids.map((m) => m.length > 0);
    this.inners = [];
    this.first = st.map(() => 0);
    this.joined = [];
    if (this.tooMany) return;
    const set = (f: (x: (typeof st)[0], k: number) => boolean) => st.reduce((m, x, k) => m + (f(x, k) ? 2 ** k : 0), 0);
    for (const { c, end, o, u, bridge } of con)
      this.bridges.push({
        a: set((x) => x.c === c && (end ? x.b === c.last : x.a === 0)),
        b: set((x) => x.c === o && x.a - 1e-6 <= u && u <= x.b + 1e-6),
        s: bridge,
      });

    // the points: the ends of the stretches, a little inside; the ways out, on the true end and along its line; some between
    const add = (q: Vec2) => this.pt.push(q) - 1;
    add([NaN, NaN]); // 0 is the start, whichever it is: no way goes through it
    const way: { i: number; j: number; line: Vec2[] }[] = [], inners = new Set<number>(), m1 = margin + 0.05;
    st.forEach((x, k) => {
      const { c } = x, l0 = c.mm(x.a), l1 = c.mm(x.b), t = [m1, m1], row: number[] = [];
      for (const e of [0, 1]) while (t[e] < (l1 - l0) / 2 && !deep(x.s, c.along(e ? l1 - t[e] : l0 + t[e]), m1)) t[e] += 0.05;
      const la = l0 + t[0], lb = l1 - t[1], m = Math.max(1, Math.ceil((lb - la) / 0.5));
      for (let i = 0; i <= m; i++) row.push(add(c.along(la + ((lb - la) * i) / m)));
      this.inner.push([row[0], row[m]]);
      row.forEach((i) => inners.add(i));
      this.need.push([]);
      for (const e of [0, 1]) {
        // too short to be wide enough inside: the needle goes in farther, if the piece sewn gets there
        const all = e ? c.strip(0, x.b) : c.strip(x.a, c.last), lim = e ? l1 : c.length - l0;
        let y = m1;
        while (y < lim / 2 && !deep(all, c.along(e ? l1 - y : l0 + y), m1)) y += 0.05;
        this.need[k].push(y);
        if (y >= (l1 - l0) / 2) this.inner[k][e] = add(c.along(e ? l1 - y : l0 + y));
      }
      for (let h = 0; h < m; h++) way.push({ i: row[h], j: row[h + 1], line: [0, 1, 2, 3, 4].map((g) => c.along(la + ((lb - la) * (h + g / 4)) / m)) });
      this.out.push([]);
      for (const e of [0, 1]) {
        const u = e ? x.b : x.a, a = c.at(c.left, u), b = c.at(c.right, u), q = c.at(c.mid, u), i = add(q);
        this.out[k].push(i);
        this.trueAt.set(i, q);
        this.capLine.set(i, [0.01, 0.04, 0.2, 0.35, 0.65, 0.8, 0.96, 0.99].map((f) => add(mix(a, b, f))));
      }
    });
    for (const k of this.inner) k.forEach((i) => inners.add(i));
    this.inners = [...inners].sort((a, b) => a - b);
    const already = new Set(way.map(({ i, j }) => Math.min(i, j) * 1e5 + Math.max(i, j)));
    for (let i = 1; i < this.pt.length; i++)
      for (let j = i + 1; j < this.pt.length; j++)
        if (dist(this.pt[i], this.pt[j]) <= 1.2 && !already.has(i * 1e5 + j)) way.push({ i, j, line: [this.pt[i], this.pt[j]] });
    const links: [number, Way][][] = this.pt.map(() => []);
    for (const { i, j, line } of way) {
      const w = this.way(line, this.ways++);
      links[i].push([j, w]);
      links[j].push([i, w]);
    }
    this.part.push(...st.map((x) => parts[x.ci]));
    for (const h of hops) {
      const row = (v: Vec2[]) => {
        const k = v.map(add);
        k.forEach((i, z) => {
          links[i] = [];
          const to = z ? [k[z - 1]] : [];
          for (const j of [...to, ...this.inners]) if (dist(this.pt[i], this.pt[j]) <= 1.2) {
            const w = this.way([this.pt[i], this.pt[j]], this.ways++);
            links[i].push([j, w]);
            links[j].push([i, w]);
          }
        });
        return k[0];
      };
      const body = row(h.body), dot = row(h.dot), w: Way = { ...this.way([this.pt[body], this.pt[dot]], this.ways++), hop: true };
      links[body].push([dot, w]);
      links[dot].push([body, w]);
      this.hops.push({ part: h.part, body, dot });
    }
    this.links = links.map(linksOf);
    // at a joint the piece sewn later goes over the one before by a pair: from there the needle passes under its neighbour
    for (const ks of this.of)
      for (let i = 1; i < ks.length; i++) {
        this.beside.set(this.out[ks[i - 1]][1], [ks[i], this.inner[ks[i]][0]]);
        this.beside.set(this.out[ks[i]][0], [ks[i - 1], this.inner[ks[i - 1]][1]]);
      }
    st.forEach((x, k) => {
      for (const e of [0, 1]) {
        const o = outs[x.ci].find(({ u }) => Math.abs(x.c.mm(e ? x.b : x.a) - x.c.mm(u)) < SAME);
        if (o) this.comesOut.push({ k, i: this.inner[k][e], side: [...this.capLine.get(this.out[k][e])!, add(o.q)] });
      }
    });
    // a column's own end inside another one: who lies under it
    st.forEach((x, k) => {
      this.capUnder.push([0, 1].map((e) => {
        if (e ? x.b !== x.c.last : x.a !== 0) return 0;
        const q = x.c.mid[e ? x.c.last : 0];
        return set((y, j) => j !== k && y.c !== x.c && !touches(con, x.c, e as 0 | 1, y.c) && within(y.s, q, 0.03));
      }));
    });
    for (const { under, over, where } of order)
      for (const j of this.of[over])
        for (const i of this.of[under]) if (area(meet([rows(st[i].s), rows(st[j].s), where])) > 0.02) this.first[j] = or(this.first[j], 2 ** i);
    const apartOf = (j: number, k: number) => parts[st[j].ci] !== parts[st[k].ci] && (!parts[st[j].ci] || !parts[st[k].ci]);
    this.joined = st.map((x, k) => set((y, j) => j !== k && (apartOf(j, k) || stripDist(x.s, y.s, 0.5 + 1e-6) <= 0.5)));
    st.forEach((_, k) => {
      for (const e of [0, 1]) {
        const tip = this.pt[this.out[k][1 - e]], root = this.pt[this.out[k][e]];
        if (st.some((y, j) => j !== k && within(y.s, tip, 0.5))) continue;
        if (st.every((y, j) => !has(this.joined[k], j) || within(y.s, root, 0.6))) return void this.foot.set(k, root);
      }
    });
  }

  private way(line: Vec2[], id = -1): Way {
    let l = 0;
    for (let k = 1; k < line.length; k++) l += dist(line[k - 1], line[k]);
    return {
      id,
      line,
      l,
      near: this.st.reduce((m, x, k) => m + (lineDist(x.s, line, this.margin + 1e-6) <= this.margin ? 2 ** k : 0), 0),
      bridges: this.bridges.flatMap((b, k) => (lineDist(b.s, line, this.margin + 1e-6) <= this.margin ? [k] : [])),
      seen: new Map(),
    };
  }

  /** Two dead ends that leave from the same place (the halves of a serif) are sewn one after the other, the first one first:
   *  where one ends the other begins, and nothing passes under either. Not where the letter starts or ends. */
  private twins(start: Vec2, end: Vec2): Map<number, number> {
    const twin = new Map<number, number>(), ks = [...this.foot.keys()].filter((k) => ![start, end].some((q) => within(this.st[k].s, q, SAME)));
    for (let i = 0; i < ks.length; i++)
      for (let j = i + 1; j < ks.length; j++)
        if (!twin.has(ks[i]) && !twin.has(ks[j]) && dist(this.foot.get(ks[i])!, this.foot.get(ks[j])!) <= 0.6) twin.set(ks[i], ks[j]).set(ks[j], ks[i]);
    return twin;
  }

  private wayOpen(w: Way, free: number): boolean {
    if (w.hop) return true;
    if (!and(w.near, free)) return false;
    let key = w.near;
    for (const b of w.bridges) key = or(key, or(this.bridges[b].a, this.bridges[b].b));
    key = and(key, free);
    let ok = w.seen.get(key);
    if (ok === undefined) {
      const under = this.st.filter((_, k) => has(w.near, k) && has(free, k)).map((x) => x.s);
      for (const b of w.bridges) if (and(this.bridges[b].a, free) && and(this.bridges[b].b, free)) under.push(this.bridges[b].s);
      w.seen.set(key, (ok = covered(w.line, under, this.margin)));
    }
    return ok;
  }

  /** Mm of the way between two points that no stretch still to be sewn covers. */
  private gap(r: number, j: number, done: number): number {
    const id = r * 1e5 + j, a = this.pt[r], b = this.pt[j];
    let near = this.gapNear.get(id);
    if (near === undefined) {
      near = this.st.reduce((m, x, k) => m + (lineDist(x.s, [a, b], SAME + 1e-6) <= SAME ? 2 ** k : 0), 0);
      this.gapNear.set(id, near);
      this.gapMemo.set(id, new Map());
    }
    const k = less(near, done), memo = this.gapMemo.get(id)!;
    let w = memo.get(k);
    if (w === undefined) memo.set(k, (w = dist(a, b) * (1 - total(merge(this.st.filter((_, i) => has(k, i)).map((x) => onStrip(x.s, a, b, 0.03)))))));
    return w;
  }

  private nearby(r: number): number[] {
    let v = this.nearMemo.get(r);
    if (!v) {
      this.nearMemo.set(r, (v = this.inners.filter((j) => dist(this.pt[r], this.pt[j]) <= this.cross)));
      this.nearFar.set(r, Float64Array.from(v, (j) => dist(this.pt[r], this.pt[j])));
    }
    return v;
  }

  /** The runs from a point under what is still to be sewn: how far to each other point, and, if `trace`, which way.
   *  It stops when every stretch still to be sewn is reached: farther points are not final. */
  private runs(start: Vec2, done: number, s: number, free: number, trace: boolean) {
    const { pt, near: h } = this, from = new Map<number, [number, Vec2[]]>();
    if (this.far.length !== pt.length) this.far = new Float64Array(pt.length);
    const D = this.far.fill(Infinity), goal = new Uint8Array(pt.length);
    let goals = 0;
    this.inner.forEach((e, k) => {
      if (has(free, k)) for (const i of e) if (!goal[i]) (goal[i] = 1), goals++;
    });
    let open = this.openMemo.get(free);
    if (!open) {
      if (this.openMemo.size >= OPEN) this.openMemo.clear();
      this.openMemo.set(free, (open = new Uint8Array(this.ways)));
    }
    D[s] = 0;
    const go = (j: number, l: number, by: () => Vec2[]) => {
      D[j] = l;
      if (trace) from.set(j, [s, by()]);
      h.push(l, j);
    };
    h.size = 0;
    h.push(0, s);
    let first = this.links[s];
    const n = this.beside.get(s);
    if (n && !has(done, n[0])) go(n[1], dist(pt[s], pt[n[1]]), () => [pt[s], pt[n[1]]]);
    if (!s) {
      const id = start.join(" ");
      first = this.startWays.get(id) ?? linksOf(pt.flatMap((q, j) => (j && this.links[j] && dist(start, q) <= 1.2 ? [[j, this.way([start, q])] as [number, Way]] : [])));
      this.startWays.set(id, first);
      // the letter starts on the edge of an end: it may begin with a run under that column, which then covers it
      this.inner.forEach((_, k) => {
        for (const e of [0, 1]) {
          if (has(done, k) || dist(pt[this.out[k][e]], start) >= SAME) continue;
          for (const j of this.inners) {
            const a = start, l = dist(a, pt[j]);
            if (l > 2 || l < 1e-9) continue;
            const w = l * (1 - total(deepOn(this.st[k].s, a, pt[j], 0.1))), x = l + BARE * w; // too near the edge
            // no hiding on a point: then the letter begins inside, no farther than 2 mm
            if (x < D[j]) go(j, x, () => (w <= 0.12 ? [a, pt[j]] : [pt[j]]));
          }
        }
      });
    } else {
      // columns side by side: from the line of the end just sewn into the neighbour still to be sewn, where it shows least
      const line = this.capLine.get(s) ?? [];
      for (const r of [s, ...line]) {
        const to = this.nearby(r), far = this.nearFar.get(r)!, off = dist(pt[s], pt[r]);
        for (let i = 0; i < to.length; i++) {
          const j = to[i], l = far[i];
          if (l + off >= D[j]) continue; // bare or not, no nearer
          const w = l > 1e-9 ? this.gap(r, j, done) : 9, x = l + off + BARE * w;
          if (w <= 0.35 && x < D[j]) go(j, x, () => (r !== s ? [pt[s], pt[r], pt[j]] : [pt[s], pt[j]]));
        }
      }
      // to an accent or a dot, or back from it, from the end just sewn
      for (const h of this.hops) {
        const p = this.partAt(s), to = p === h.part ? h.body : p === 0 ? h.dot : -1;
        if (to < 0) continue;
        const mm = dist(pt[h.body], pt[h.dot]);
        for (const r of [s, ...line]) {
          const l = dist(pt[r], pt[to]), x = dist(pt[s], pt[r]) + l;
          if (l <= Math.max(HOP, mm) + 0.5 && x < D[to]) go(to, x, () => (r !== s ? [pt[s], pt[r], pt[to]] : [pt[s], pt[to]]));
        }
      }
      // a column that comes out from under the one just sewn: over to the side of its first stitch, then along it
      for (const { k, i, side } of this.comesOut) {
        if (has(done, k)) continue;
        for (const r of [s, ...line])
          for (const j of side) {
            const l = dist(pt[r], pt[j]);
            if (l > CROSS) continue;
            const w = this.gap(r, j, done), x = dist(pt[s], pt[r]) + l + dist(pt[j], pt[i]) + BARE * w;
            if (w <= 0.35 && x < D[i]) go(i, x, () => [pt[s], ...(r !== s ? [pt[r]] : []), pt[j], pt[i]]);
          }
      }
      for (const j of line) go(j, dist(pt[s], pt[j]), () => [pt[s], pt[j]]);
    }
    while (h.size) {
      const d = h.far, i = h.pop();
      if (d > D[i]) continue;
      if (goal[i] && !--goals) break;
      const { to, l: len, id: ids, way } = i === s ? first : this.links[i];
      for (let k = 0; k < to.length; k++) {
        const j = to[k], l = len[k], id = ids[k];
        if (d + l >= D[j]) continue;
        const o = id < 0 ? 0 : open[id] || (open[id] = this.wayOpen(way[k], free) ? 1 : 2);
        if (o === 2 || (!o && !this.wayOpen(way[k], free))) continue;
        D[j] = d + l;
        if (trace) {
          const p = i ? pt[i] : start, { line } = way[k];
          from.set(j, [i, p === line[0] || dist(p, line[0]) < 1e-9 ? line : [...line].reverse()]);
        }
        h.push(d + l, j);
      }
    }
    return { D, from };
  }

  private path(from: Map<number, [number, Vec2[]]>, s: number, t: number): Vec2[] {
    let r: Vec2[] = [];
    while (t !== s) {
      const [p, way] = from.get(t)!;
      r = r.length ? [...way.slice(0, -1), ...r] : [...way];
      t = p;
    }
    return r;
  }

  /** What is left to sew has to be one group, next to the needle: else no route goes on from here. */
  private alive(done: number, at: number, all: number): boolean {
    const id = this.name(done, at), free = less(all, done);
    let ok = this.aliveMemo.get(id);
    if (ok !== undefined) return ok;
    let hold = this.holdMemo.get(at);
    if (hold === undefined) {
      const l = this.capLine.get(at)!, line = [this.pt[l[0]], this.pt[at], this.pt[l[l.length - 1]]];
      this.holdMemo.set(at, (hold = this.st.reduce((m, x, k) => m + ((this.hops.length && this.part[k] !== this.partAt(at) && (!this.part[k] || !this.partAt(at))) || lineDist(x.s, line, 0.5 + 1e-6) <= 0.5 ? 2 ** k : 0), 0)));
    }
    let seen = and(hold, free), next = seen;
    while (next) {
      let k = 0;
      while (!has(next, k)) k++;
      const w = less(and(this.joined[k], free), seen);
      seen += w;
      next = less(next, 2 ** k) + w;
    }
    if (this.aliveMemo.size >= MEMO) this.aliveMemo.clear();
    this.aliveMemo.set(id, (ok = seen === free));
    return ok;
  }

  /** The part a way out belongs to. */
  private partAt(at: number): number {
    return this.part[this.out.findIndex((o) => o.includes(at))];
  }

  private allowed(twin: Map<number, number>, done: number, piece: number[]): boolean {
    for (const [k, l] of twin) if (has(done, l) && !has(done, k)) return piece.includes(k);
    return piece.every((k) => {
      const l = twin.get(k);
      return l === undefined || k < l || has(done, l) || piece.includes(l);
    });
  }

  /** How far it is under what is still to be sewn to the inner points of each stretch: `k`, its first one, its last one. */
  private reach(start: Vec2, done: number, at: number, free: number): Float64Array {
    const id = this.name(done, at), old = at ? this.runMemo.get(id) : undefined;
    if (old) return old;
    const { D } = this.runs(start, done, at, free, false), v = new Float64Array(2 * this.st.length);
    this.inner.forEach((e, k) => ((v[2 * k] = D[e[0]]), (v[2 * k + 1] = D[e[1]])));
    if (this.runMemo.size >= MEMO) this.runMemo.clear();
    if (at) this.runMemo.set(id, v); // from the start it depends on where that is
    return v;
  }

  private name(m: number, at: number): number | string {
    return this.wide ? `${m} ${at}` : m * 1024 + at;
  }

  private wideMemo: boolean | undefined;
  private get wide() {
    return (this.wideMemo ??= 2 ** this.st.length * 1024 > Number.MAX_SAFE_INTEGER || this.pt.length > 1024);
  }

  /** Whether the needle, at `at`, is in the same place as `q`. */
  private here(start: Vec2, at: number, q: Vec2): boolean {
    const p = at ? this.trueAt.get(at) : start;
    return !!p && dist(p, q) < SAME;
  }

  // every column not finished needs one piece more, at least
  private left(m: number): number {
    let v = this.leftMemo.get(m);
    if (v === undefined) this.leftMemo.set(m, (v = this.leftOf(m)));
    if (this.leftMemo.size > MEMO) this.leftMemo.clear();
    return v;
  }
  private leftOf(m: number): number {
    return this.colSet.reduce((s, b, i) => s + (less(b, m) ? (and(b, m) && this.colHalf[i] ? 0.5 : 1) : 0), 0);
  }

  /**
   * `weight`: how much what is left counts. 1: the fewest cuts there can be. More: a route in fewer tries, perhaps with a
   * cut more. `quick`: with equal cuts and ends on top, whoever is nearest the end goes first (the runs are not the shortest).
   * The same answer, tries and all, whatever was asked before: a search that is taken up again goes on where it stopped.
   */
  search({ start, end, ordered }: Ask, tries: number, weight: number, quick: boolean): { found: Found | null; tried: number; out: boolean } {
    const twin = this.twins(start, end);
    const w = this.walks.get([...start, ordered, tries, weight, quick, ...twin.keys()].join(" "), () => {
      const h = new Queue();
      h.push([weight * this.left(0), 0, 0, 0, 0, 0]);
      return { start, ordered, twin, tries, weight, quick, h, best: new Map([[this.name(0, 0), [0, 0, 0]]]), back: new Map(), tried: 0, done: [], over: "" };
    });
    for (let i = 0; ; i++) {
      if (i === w.done.length && !this.next(w)) return { found: null, tried: w.tried, out: w.over === "tries" };
      const d = w.done[i];
      if (this.here(start, d.at, end)) return { found: (d.found ??= this.read(w, d)), tried: d.tried, out: false };
    }
  }

  /** Goes on to the next finished route. False: there is no other, or the tries are over. */
  private next(w: Walk): boolean {
    const { st, of } = this, { h, best, back, weight, twin, start } = w, all = 2 ** st.length - 1, round = (x: number) => Math.round(x * 1000) / 1000;
    if (w.over) return false;
    while (h.size) {
      const top = h.pop(), done = top[4], at = top[5], c0 = round(top[0] - weight * this.left(done)), c1 = top[1], c2 = top[3], b = best.get(this.name(done, at))!;
      if (c0 - 1e-6 > b[0]) continue;
      if (++w.tried > w.tries) return this.close(w, "tries");
      if (done === all) {
        const steps: Back[] = [];
        for (let m = done, i = at; m || i; ) {
          const s = back.get(this.name(m, i))!;
          steps.unshift(s);
          (m = s.done), (i = s.at);
        }
        w.done.push({ at, tried: w.tried, on: c1, mm: c2, steps });
        return true;
      }
      const free = less(all, done), D = this.reach(start, done, at, free);
      for (const ks of of)
        for (let x = 0; x < ks.length; x++)
          for (let y = x; y < ks.length; y++) {
            const piece = ks.slice(x, y + 1), k0 = ks[x], k1 = ks[y];
            if (piece.some((k) => has(done, k) || (w.ordered && less(this.first[k], done)))) break;
            if (!this.allowed(twin, done, piece)) continue;
            const now = piece.reduce((m, k) => m + 2 ** k, done), long = st[k0].c.mm(st[k1].b) - st[k0].c.mm(st[k0].a);
            const on = (and(this.capUnder[k0][0], done) ? 1 : 0) + (and(this.capUnder[k1][1], done) ? 1 : 0);
            const cost = c0 + 1 - (this.half[k0][0] ? 0.5 : 0) - (this.half[k1][1] ? 0.5 : 0);
            for (const [k, e, to] of [[k0, 0, this.out[k1][1]], [k1, 1, this.out[k0][0]]]) {
              const via = !this.here(start, at, this.pt[this.out[k][e]]), l = D[2 * k + e];
              if (via && !(this.need[k][e] < long && l < Infinity)) continue;
              const nc: [number, number, number] = [cost, c1 + on, c2 + (via ? l : 0)], id = this.name(now, to), old = best.get(id) ?? [99, 0, 0];
              if (!(nc[0] !== old[0] ? nc[0] < old[0] : nc[1] !== old[1] ? nc[1] < old[1] : nc[2] < old[2]) || !this.alive(now, to, all)) continue;
              best.set(id, nc);
              back.set(id, { done, at, piece, back: e === 1, to: via ? this.inner[k][e] : 0 });
              h.push([round(nc[0] + weight * this.left(now)), nc[1], w.quick ? -count(now) : 0, nc[2], now, to]);
            }
          }
    }
    return this.close(w, "all");
  }

  private close(w: Walk, over: "all" | "tries"): false {
    w.over = over;
    w.h = new Queue();
    w.best.clear();
    w.back.clear();
    return false;
  }

  private read({ start }: Walk, d: { on: number; mm: number; steps: Back[] }): Found {
    const all = 2 ** this.st.length - 1;
    const pieces = d.steps.map((s): Piece => {
      const a = this.st[s.piece[0]], b = this.st[s.piece[s.piece.length - 1]], line = this.capLine.get(s.at);
      let run = s.to ? this.path(this.runs(start, s.done, s.at, less(all, s.done), true).from, s.at, s.to) : [];
      // the column before ends right there, on its own last row: no stitch over what is sewn
      if (run.length > 2 && line?.some((i) => dist(run[1], this.pt[i]) < 1e-6)) run = run.slice(1);
      return { c: a.ci, a: a.a, b: b.b, back: s.back, run: run.length > 1 ? run : [] };
    });
    return { pieces, on: d.on, run: d.mm };
  }
}

/** Where a piece sewn later ends inside a column already sewn: it lies on top there. */
function onTop(cols: Column[], f: Found): { c: number; end: 0 | 1; under: number }[] {
  const out: { c: number; end: 0 | 1; under: number }[] = [], s = f.pieces.map((p) => cols[p.c].strip(p.a, p.b));
  f.pieces.forEach((p, i) => {
    for (const end of [0, 1] as const) {
      const c = cols[p.c];
      if (end ? p.b !== c.last : p.a !== 0) continue; // the column's own ends, not the joints
      const q = c.mid[end ? c.last : 0];
      f.pieces.slice(0, i).forEach((o, j) => {
        if (o.c !== p.c && within(s[j], q, 0.03) && !out.some((x) => x.c === p.c && x.end === end && x.under === o.c)) out.push({ c: p.c, end, under: o.c });
      });
    }
  });
  return out;
}

type Cut = [number, number]; // mm taken off the two ends of a column: two pairs are left on the other one

/** What the drawing has under, sewn on top where it shows: mm² of each pair of columns. */
function turnedOver({ cols, order }: Shape, f: Found): boolean {
  for (const { under, over, where } of order) {
    let a = 0;
    f.pieces.forEach((p, i) => {
      if (p.c !== under) return;
      f.pieces.slice(0, i).forEach((o) => {
        if (o.c === over) a += area(meet([where, rows(cols[under].strip(p.a, p.b)), rows(cols[over].strip(o.a, o.b))]));
      });
    });
    if (a >= SEEN) return true;
  }
  return false;
}

interface Good {
  shape: Shape;
  cut: Cut[];
  found: Found;
}

/** What the questions on one letter share: its columns as shortened, and their graphs. */
interface Prepared {
  /** How much each end left on top is shortened by: it follows from the drawing alone. */
  offs: Map<string, number>;
  shapes: Kept<Shape>;
  letters: Kept<Letter>;
}

/** How many mm come off an end left on top of another column. */
function takenOff(drawn: Column[], x: { c: number; end: number; under: number }): number {
  const c = drawn[x.c], o = drawn[x.under].whole;
  let d = 0;
  for (; d < c.length; d += 0.02) {
    const q = c.along(x.end ? c.length - d : d);
    if (!inside(o, q[0], q[1]) || edgeDist(o, q, 1e-6) < 1e-6) break;
  }
  // an end that never comes out of the other column stays as it is
  let off = d < c.length ? Math.round((d - ON_TOP) * 100) / 100 : 0;
  // where the two run nearly side by side the centre line stays on the other one longer than the stitches do:
  // next to nothing is taken off that no other column covers
  const others = drawn.filter((q) => q !== c).map((q) => q.rows);
  const bare = () => area(meet([rows(x.end ? c.strip(c.uAt(c.length - off), c.last) : c.strip(0, c.uAt(off)))], others));
  while (off > 0.05 && bare() > NAKED) off = Math.round((off - 0.1) * 100) / 100;
  return off;
}

/** The route, its ends on top shortened. */
function solve(drawn: Column[], ask: Ask, lim: DivideLimits, kept: Prepared) {
  let cut: Cut[] = drawn.map(() => [0, 0]), good: Good | null = null, tried = 0, complete = true;
  const places = [...ask.forced].map(([id, q]) => `${id} ${q.join(" ")}`).join("|");
  for (let turn = 0; turn < 4; turn++) {
    const id = `${cut.join(" ")}${ask.wide ? " wide" : ""}${ask.out ? ` out ${ask.out}` : ""} ${ask.margin}`, sh = kept.shapes.get(id, () => shape(cut.some((v) => v[0] || v[1]) ? drawn.map((c, i) => shorter(c, cut[i])) : drawn, ask.wide, ask.margin, ask.out)), { cols } = sh;
    const l = kept.letters.get(`${id}|${places}`, () => new Letter(sh, ask.forced));
    if (l.tooMany) return { good, tried, complete: false };
    let r = l.search(ask, lim.tries, 1, true);
    tried += r.tried;
    // found, or every way tried: there is none
    for (const w of [2, 4]) {
      if (r.found || !r.out) break;
      complete = false;
      r = l.search(ask, lim.tries, w, true);
      tried += r.tried;
    }
    if (!r.found) return { good, tried, complete: complete && !r.out };
    if (complete) {
      // the shortest runs, while the tries last; if they do not, the route found stays
      const s = l.search(ask, lim.refine, 1, false);
      tried += s.tried;
      if (s.found) r = s;
    }
    const found = r.found!;
    good = { shape: sh, cut, found };
    const next: Cut[] = drawn.map(() => [0, 0]);
    for (const x of onTop(cols, found)) {
      const name = `${x.c} ${x.end} ${x.under}`;
      let off = kept.offs.get(name);
      if (off === undefined) kept.offs.set(name, (off = takenOff(drawn, x)));
      if (off > 0.05) next[x.c][x.end] = off;
    }
    // the two ends would meet: nothing is left between them, so neither is shortened
    next.forEach((v, i) => {
      if (v[0] && v[1] && drawn[i].length - v[0] - v[1] - 2 * ON_TOP < SAME) next[i] = [0, 0];
    });
    if (next.every((v, i) => v[0] === cut[i][0] && v[1] === cut[i][1])) break;
    cut = next;
  }
  return { good, tried, complete };
}

/** The place asked for, as the search takes it: an end of a column, or a cut in one. */
function place(cols: Column[], q: Vec2, forced: Map<string, Vec2[]>): Vec2 | null {
  for (const c of cols) for (const p of [c.mid[0], c.mid[c.last]]) if (dist(p, q) < SAME) return p;
  let best: Column | null = null, far = Infinity;
  for (const c of cols) {
    const d = dist(q, c.at(c.mid, c.near(q)));
    if (d < far - 1e-9) (best = c), (far = d);
  }
  if (!best || far > 0.5) return null;
  const u = best.near(q), l = best.mm(u);
  if (l < END) return best.mid[0];
  if (l > best.length - END) return best.mid[best.last];
  const p = best.at(best.mid, u);
  forced.set(best.id, [...(forced.get(best.id) ?? []), p]);
  return p;
}

/**
 * A route through the whole letter from `start` to `end`, its columns divided where it takes it. The columns come in the
 * order of the drawing: the later ones lie on the earlier ones. What stands apart (a dot, an accent) is sewn from
 * the body and back, by the nearest points of the two. A start or an end off every centre line (0.5 mm) gives no route; nearer than 0.8 mm to an end
 * of its column, it is that end.
 */
export function divideLetter(columns: DivideColumn[], start: Vec2, end: Vec2, limits: DivideLimits = DIVIDE_LIMITS): DivideResult {
  return prepareLetter(columns, limits)(start, end);
}

/**
 * The same for many starts and ends of one letter: what they have in common is worked out once. Each answer is the one
 * `divideLetter` gives, whatever was asked before. It keeps what it has worked out as long as it is kept itself.
 */
export function prepareLetter(columns: DivideColumn[], limits: DivideLimits = DIVIDE_LIMITS): (start: Vec2, end: Vec2) => DivideResult {
  const none = (): DivideResult => ({ route: null, complete: true, tried: 0 });
  if (!columns.length || columns.some((c) => c.left.length !== c.right.length || c.left.length < 2)) return none;
  const cols = columns.map((c) => new Column(c.id, c.left, c.right));
  if (cols.some((c) => !(c.length > 0))) return none;
  const kept: Prepared = { offs: new Map(), shapes: new Kept(32), letters: new Kept(32) };
  let more: boolean | undefined, under: boolean | undefined;
  const narrow = columns.some((c) => c.left.some((p, i) => i > c.left.length / 8 && i < (c.left.length * 7) / 8 && dist(p, c.right[i]) < NARROW));
  const parts = partsOf(cols);
  return (start, end) => {
    // it begins and ends in the body, never in an accent or a dot; pieces as large as each other are asked for on their own
    if (!parts) return none();
    const forced = new Map<string, Vec2[]>(), body = cols.filter((_, i) => !parts[i]), s = place(body, start, forced), e = place(body, end, forced);
    if (!s || !e) return none();
    let tried = 0, complete = true;
    // the drawing's order first; then the same, a column that lies under another also cut where it comes out: only what is
    // covered goes first, and the letter may end in the rest; then the second choice: the piece in the middle lies under both its neighbours, no needle
    // goes through, and it may lie on one side only at its entry. Where neither gives a route, both again, looking farther
    // and last, only in a letter with a narrow column, all of it with the runs nearer to the edge
    for (const margin of narrow ? [MARGIN, TIGHT] : [MARGIN])
      for (const wide of !limits.plain && (more ??= wider(cols)) ? [false, true] : [false])
        for (const [ordered, out] of [[true, false], ...((under ??= drawnOrder(cols, true).length > 0) ? [[true, "all"], [true, true]] : []), ...(limits.plain ? [] : [[false, false]])] as [boolean, Out][]) {
          const r = solve(cols, { start: s, end: e, forced, ordered, out, wide, margin }, limits, kept);
          tried += r.tried;
          complete &&= r.complete;
          if (!r.good || (!ordered && turnedOver(r.good.shape, r.good.found))) continue;
          let good = r.good;
          // an end left on top of a column that lies on it in the drawing: better cut where it comes out, if there is a route
          if (ordered && out !== "all" && onTop(cols, good.found).some((x) => x.under > x.c)) {
            const all = solve(cols, { start: s, end: e, forced, ordered, out: "all", wide, margin }, limits, kept);
            tried += all.tried;
            if (all.good && !onTop(cols, all.good.found).some((x) => x.under > x.c)) good = all.good;
          }
          return { route: write(cols, good, !ordered), complete, tried };
        }
    return { route: null, complete, tried };
  };
}

function write(drawn: Column[], { shape: { cols }, cut, found }: Good, second: boolean): DividedRoute {
  // the runs are copied: the next answer may hold the same ones
  const P = found.pieces.map((p) => ({ ...p, run: p.run.map((q): Vec2 => [q[0], q[1]]) })), steps: DivideStep[] = [], joints: DivideJoint[] = [];
  const parts = cols.map((_, i) => P.filter((p) => p.c === i).length);
  // an end left on top: the stretch stops where the column comes out of the other one, and goes in by its pairs
  const taken = (p: Piece, u: number) => (u === 0 ? cut[p.c][0] : u === cols[p.c].last ? cut[p.c][1] : 0);
  /** Along the column as drawn, mm. */
  const mmAt = (p: Piece, u: number) => {
    const d = drawn[p.c], l = taken(p, u);
    if (l) return u ? d.length - l - ON_TOP : l + ON_TOP;
    return u === cols[p.c].last ? d.length : cut[p.c][0] + cols[p.c].mm(u);
  };
  const spanAt = (p: Piece, u: number) => (taken(p, u) ? drawn[p.c].along(mmAt(p, u)) : cols[p.c].at(cols[p.c].mid, u));
  P.forEach((p, i) => {
    const c = cols[p.c], [a, b] = p.back ? [p.b, p.a] : [p.a, p.b], next = P[i + 1];
    const step: DivideStep = {
      object: c.id,
      // after a run the column begins where the run arrives, a little inside; before one it ends where the run leaves
      start: p.run.length ? p.run[p.run.length - 1] : c.at(c.mid, a),
      end: next?.run.length ? next.run[0] : c.at(c.mid, b),
    };
    if (p.run.length) step.via = p.run;
    if (parts[p.c] > 1 || taken(p, a) || taken(p, b)) {
      step.span = { from: spanAt(p, a), to: spanAt(p, b) };
      step.at = [mmAt(p, a) / drawn[p.c].length, mmAt(p, b) / drawn[p.c].length];
    }
    steps.push(step);
    ([["from", a], ["to", b]] as const).forEach(([end, u]) => {
      if (taken(p, u)) joints.push({ step: i, end, pairs: ON_TOP / PAIR });
      else if (u !== 0 && u !== c.last && P.some((o, j) => j > i && o.c === p.c && (o.a === u || o.b === u))) joints.push({ step: i, end, pairs: 1 }); // under the stretch sewn later
    });
  });
  const turned: [string, string][] = [];
  if (second)
    for (const { under, over, where } of drawnOrder(drawn)) {
      const reach = (p: Piece) => {
        const d = drawn[p.c], at = (u: number) => (u === 0 ? 0 : u === cols[p.c].last ? d.last : d.uAt(mmAt(p, u)));
        return area(meet([where, rows(d.strip(at(p.a), at(p.b)))])) > 0.02;
      };
      const wrong = P.flatMap((p, i) => (p.c === under && reach(p) && P.slice(0, i).some((o) => o.c === over && reach(o)) ? [i] : []));
      if (!wrong.length) continue;
      turned.push([drawn[under].id, drawn[over].id]);
      wrong.forEach((i) => (steps[i].second = true));
    }
  // the passages to an accent or a dot
  const parted = partsOf(drawn);
  if (parted?.some(Boolean)) {
    const at = (q: Vec2) => parted[drawn.reduce((b, c, i) => (edgeOr(c.whole, q) < edgeOr(drawn[b].whole, q) ? i : b), 0)];
    for (const s of steps) s.via?.forEach((q, i, v) => i && at(v[i - 1]) !== at(q) && (s.hop = { after: i - 1, mm: dist(v[i - 1], q) * (1 - total(merge(drawn.map((c) => onStrip(c.whole, v[i - 1], q))))) }));
  }
  return { steps, joints, cuts: P.length - cols.length, on: found.on, run: found.run, turned };
}
