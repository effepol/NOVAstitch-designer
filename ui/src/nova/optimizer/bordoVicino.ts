// Module r (board B174, rev 2709): the nearest side of a fill's outline and «is it inside», asked again and again of the
// same outline (hundreds of sides, millions of points in a letter with a drawing). The sides stand in groups of SIDES,
// each with its box: a group farther than a side already found, or that a level line through the point cannot meet, is not
// looked at. The answers are the ones of looking at every side in order, to the last bit: the same sums on the sides that
// are left, and of two sides as near the first one.

import type { Vec2 } from "../../types";

/** Sides in a group. */
const SIDES = 16;
/** Left between a group's box and the nearest side so far (part of the distance, and mm): beyond any rounding. */
const SLACK = 1e-9;

interface Group { x0: number; y0: number; x1: number; y1: number; ring: number; from: number; to: number }
const known = new WeakMap<Vec2[][], Group[]>();

/** The sides of the rings, in order, in groups: side i goes from point i to the next one (the last to the first). */
function groupsOf(rings: Vec2[][]): Group[] {
  let out = known.get(rings);
  if (out) return out;
  out = [];
  for (let ring = 0; ring < rings.length; ring++) {
    const r = rings[ring];
    for (let from = 0; from < r.length; from += SIDES) {
      const to = Math.min(r.length, from + SIDES), g: Group = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, ring, from, to };
      for (let i = from; i <= to; i++) {
        const [x, y] = r[i % r.length];
        if (x < g.x0) g.x0 = x;
        if (y < g.y0) g.y0 = y;
        if (x > g.x1) g.x1 = x;
        if (y > g.y1) g.y1 = y;
      }
      out.push(g);
    }
  }
  known.set(rings, out);
  return out;
}

/** Whether a point lies inside the rings (even-odd: holes are rings too). */
export function insideRings(q: Vec2, rings: Vec2[][]): boolean {
  let c = false;
  const y = q[1];
  for (const g of groupsOf(rings)) {
    if (g.y0 > y || g.y1 <= y) continue; // every point above the level line, or none
    const r = rings[g.ring];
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
  let d = Infinity, at: Vec2 | null = null, ring = 0, side = 0, order = 0;
  /** The square of the distance a group must be within to be looked at. */
  let limit = Infinity;
  const look = (k: number) => {
    const g = groups[k], r = rings[g.ring];
    for (let i = g.from; i < g.to; i++) {
      const a = r[i], b = r[i + 1 === r.length ? 0 : i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      if (!l) continue;
      const u = Math.max(0, Math.min(1, ((qx - a[0]) * dx + (qy - a[1]) * dy) / l)), px = a[0] + u * dx, py = a[1] + u * dy, ex = qx - px, ey = qy - py;
      if (ex * ex + ey * ey > limit) continue;
      const dd = Math.hypot(qx - px, qy - py);
      if (dd < d || (dd === d && k < order)) { d = dd; at = [px, py]; ring = g.ring; side = i; order = k; limit = d * d * (1 + SLACK) + SLACK; }
    }
  };
  // the group with the nearest box first: it often holds the nearest side, and leaves few others to look at
  let first = -1, nearest = Infinity;
  for (let k = 0; k < groups.length; k++) { const a = away(groups[k]); if (a < nearest) (nearest = a), (first = k); }
  if (first >= 0) look(first);
  for (let k = 0; k < groups.length; k++) if (k !== first && away(groups[k]) <= limit) look(k);
  if (!at) return { d: Infinity, p: q, n: [0, 0] };
  const r = rings[ring], a = r[side], b = r[side + 1 === r.length ? 0 : side + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy), n: Vec2 = [-dy / L, dx / L];
  // the normal pointing inside, tried at the side's middle (at a corner the point is on the next side too)
  const t: Vec2 = [(a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01];
  return { d, p: at, n: insideRings(t, rings) ? n : [-n[0], -n[1]] };
}
