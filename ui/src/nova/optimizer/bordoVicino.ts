// Module r (board B174, rev 2709): the nearest side of a fill's outline and «is it inside», asked again and again of the
// same outline (hundreds of sides, millions of points in a letter with a drawing). The sides stand in groups of SIDES,
// each with its box: a group farther than a side already found (or than the distance asked), or that a level line through
// the point cannot meet, is not looked at. The answers are the ones of looking at every side in order, to the last bit: the same sums on the sides that
// are left, and of two sides as near the first one.

import type { Vec2 } from "../../types";

/** Sides in a group. */
const SIDES = 16;
/** Left between a group's box and the nearest side so far (part of the distance, and mm): beyond any rounding. */
const SLACK = 1e-9;

interface Group { x0: number; y0: number; x1: number; y1: number; r: Vec2[]; from: number; to: number }
const ofRing = new WeakMap<Vec2[], Group[]>();
const ofRings = new WeakMap<Vec2[][], Group[]>();

/** The sides of a ring, in order, in groups: side i goes from point i to the next one (the last to the first). */
function sidesOf(r: Vec2[]): Group[] {
  let out = ofRing.get(r);
  if (!out) {
    out = [];
    for (let from = 0; from < r.length; from += SIDES) {
      const to = Math.min(r.length, from + SIDES), g: Group = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, r, from, to };
      for (let i = from; i <= to; i++) {
        const [x, y] = r[i % r.length];
        if (x < g.x0) g.x0 = x;
        if (y < g.y0) g.y0 = y;
        if (x > g.x1) g.x1 = x;
        if (y > g.y1) g.y1 = y;
      }
      out.push(g);
    }
    ofRing.set(r, out);
  }
  return out;
}
/** The groups of all the rings, in order. */
function groupsOf(rings: Vec2[][]): Group[] {
  let out = ofRings.get(rings);
  if (!out) ofRings.set(rings, (out = rings.flatMap(sidesOf)));
  return out;
}

/** Whether q lies within `m` mm of a ring's line. */
export function nearRing(q: Vec2, ring: Vec2[], m: number): boolean {
  const qx = q[0], qy = q[1], wide = m + SLACK;
  for (const g of sidesOf(ring)) {
    if (qx < g.x0 - wide || qx > g.x1 + wide || qy < g.y0 - wide || qy > g.y1 + wide) continue;
    for (let i = g.from; i < g.to; i++) {
      const a = ring[i], b = ring[i + 1 === ring.length ? 0 : i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      const u = l ? Math.max(0, Math.min(1, ((qx - a[0]) * dx + (qy - a[1]) * dy) / l)) : 0;
      if (Math.hypot(qx - a[0] - u * dx, qy - a[1] - u * dy) <= m) return true;
    }
  }
  return false;
}

/** Whether a point lies inside the rings (even-odd: holes are rings too). */
export function insideRings(q: Vec2, rings: Vec2[][]): boolean {
  let c = false;
  const y = q[1];
  for (const g of groupsOf(rings)) {
    if (g.y0 > y || g.y1 <= y) continue; // every point above the level line, or none
    const r = g.r;
    for (let i = g.from; i < g.to; i++) {
      const a = r[i + 1 === r.length ? 0 : i + 1], b = r[i];
      if (a[1] > y !== b[1] > y && q[0] < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
  }
  return c;
}

/** Distance from q to the nearest side of the rings, the nearest point there and the side's inward normal. */
export function ringNear(q: Vec2, rings: Vec2[][]): { d: number; p: Vec2; n: Vec2 } {
  const groups = groupsOf(rings), qx = q[0], qy = q[1];
  const away = (g: Group) => { const x = Math.max(g.x0 - qx, 0, qx - g.x1), y = Math.max(g.y0 - qy, 0, qy - g.y1); return x * x + y * y; };
  let d = Infinity, at: Vec2 | null = null, ring: Vec2[] = [], side = 0, order = 0;
  /** The square of the distance a group must be within to be looked at. */
  let limit = Infinity;
  const look = (k: number) => {
    const g = groups[k], r = g.r;
    for (let i = g.from; i < g.to; i++) {
      const a = r[i], b = r[i + 1 === r.length ? 0 : i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      if (!l) continue;
      const u = Math.max(0, Math.min(1, ((qx - a[0]) * dx + (qy - a[1]) * dy) / l)), px = a[0] + u * dx, py = a[1] + u * dy, ex = qx - px, ey = qy - py;
      if (ex * ex + ey * ey > limit) continue;
      const dd = Math.hypot(qx - px, qy - py);
      if (dd < d || (dd === d && k < order)) { d = dd; at = [px, py]; ring = r; side = i; order = k; limit = d * d * (1 + SLACK) + SLACK; }
    }
  };
  // the group with the nearest box first: it often holds the nearest side, and leaves few others to look at
  let first = -1, nearest = Infinity;
  for (let k = 0; k < groups.length; k++) { const a = away(groups[k]); if (a < nearest) (nearest = a), (first = k); }
  if (first >= 0) look(first);
  for (let k = 0; k < groups.length; k++) if (k !== first && away(groups[k]) <= limit) look(k);
  if (!at) return { d: Infinity, p: q, n: [0, 0] };
  const r = ring, a = r[side], b = r[side + 1 === r.length ? 0 : side + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy), n: Vec2 = [-dy / L, dx / L];
  // the normal pointing inside, tried at the side's middle (at a corner the point is on the next side too)
  const t: Vec2 = [(a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01];
  return { d, p: at, n: insideRings(t, rings) ? n : [-n[0], -n[1]] };
}

export type Box = [number, number, number, number];
/** The box of some points, `m` mm wider. */
export const boxAround = (pts: readonly Vec2[], m: number): Box => [Math.min(...pts.map((q) => q[0])) - m, Math.min(...pts.map((q) => q[1])) - m, Math.max(...pts.map((q) => q[0])) + m, Math.max(...pts.map((q) => q[1])) + m];
/** Things with a box by the squares of 1 mm their boxes meet (a hair wider): whether one of those near q says yes (a thing
 *  says yes only inside its box). One
 *  that meets more than WIDE squares is asked always. */
export function cellsOf<T extends { bb: Readonly<Box> }>(things: readonly T[]): (q: Vec2, says: (x: T) => boolean) => boolean {
  const WIDE = 2500, HAIR = 1e-6, cells = new Map<number, T[]>(), wide: T[] = [], id = (x: number, y: number) => x * 100003 + y;
  for (const t of things) {
    const [x0, y0, x1, y1] = [Math.floor(t.bb[0] - HAIR), Math.floor(t.bb[1] - HAIR), Math.floor(t.bb[2] + HAIR), Math.floor(t.bb[3] + HAIR)];
    if (!((x1 - x0 + 1) * (y1 - y0 + 1) <= WIDE)) { wide.push(t); continue; }
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = id(x, y), c = cells.get(k); if (c) c.push(t); else cells.set(k, [t]); }
  }
  return (q, says) => { const c = cells.get(id(Math.floor(q[0]), Math.floor(q[1]))); const near = (t: T) => q[0] >= t.bb[0] - HAIR && q[0] <= t.bb[2] + HAIR && q[1] >= t.bb[1] - HAIR && q[1] <= t.bb[3] + HAIR && says(t); return (!!c && c.some(near)) || wide.some(near); };
}
