// Module r (optimizer): what covers a run of straight stitches. A run sewn before a cover, and lying
// under it, does not show (contract, «Percorsi ottimizzati» and the decisions of 07/12):
// - a satin column covers where it is at least coverMinWidth wide;
// - a fill covers inside its outline, at least fillMargin from the border (the run stays inside with a
//   margin, so it does not come out in sight);
// - a satin over 3D foam is not a cover (it is left out of the optimization altogether), nor is a run.
// A stretch not covered by anything sewn later shows if it is longer than VISIBLE_STRETCH (the engine's
// own rule). Pure geometry, millimetres.

import type { Vec2 } from "../../types";
import { SAMPLE_STEP, VISIBLE_STRETCH } from "./internals";

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function pathLength(pl: readonly Vec2[]): number {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1], pl[i]);
  return s;
}

/** Points along a polyline every `step` mm (both ends included). */
export function sample(pl: readonly Vec2[], step: number): Vec2[] {
  if (pl.length < 2) return pl.map((p) => [p[0], p[1]]);
  const out: Vec2[] = [[pl[0][0], pl[0][1]]];
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1];
    const b = pl[i];
    const n = Math.max(1, Math.ceil(dist(a, b) / step - 1e-9));
    for (let k = 1; k <= n; k++)
      out.push([
        a[0] + ((b[0] - a[0]) * k) / n,
        a[1] + ((b[1] - a[1]) * k) / n,
      ]);
  }
  return out;
}

/** Inside the rings (even-odd: holes are rings too). */
export function insideRings(
  rings: readonly (readonly Vec2[])[],
  q: Vec2,
): boolean {
  let c = false;
  for (const poly of rings) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const p = poly[i];
      const t = poly[j];
      if (
        p[1] > q[1] !== t[1] > q[1] &&
        q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]
      )
        c = !c;
    }
  }
  return c;
}

/** The nearest point of a segment to q. */
export function nearestOnSegment(a: Vec2, b: Vec2, q: Vec2): Vec2 {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const l2 = ex * ex + ey * ey;
  const t =
    l2 < 1e-18
      ? 0
      : Math.max(
          0,
          Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2),
        );
  return [a[0] + ex * t, a[1] + ey * t];
}

/** Distance from q to the nearest border of the rings (closed). */
export function distToRings(
  rings: readonly (readonly Vec2[])[],
  q: Vec2,
): number {
  let best = Infinity;
  for (const poly of rings)
    for (let i = 0; i < poly.length; i++)
      best = Math.min(
        best,
        dist(q, nearestOnSegment(poly[i], poly[(i + 1) % poly.length], q)),
      );
  return best;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
function boxOf(pts: Iterable<Vec2>): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of pts) {
    b.x0 = Math.min(b.x0, p[0]);
    b.y0 = Math.min(b.y0, p[1]);
    b.x1 = Math.max(b.x1, p[0]);
    b.y1 = Math.max(b.y1, p[1]);
  }
  return b;
}
const inBox = (b: Box, q: Vec2) =>
  q[0] >= b.x0 && q[0] <= b.x1 && q[1] >= b.y0 && q[1] <= b.y1;

/** Something sewn that can hide runs made before it. */
export interface Cover {
  /** The piece it belongs to. */
  id: string;
  contains(q: Vec2): boolean;
  /** Points inside it, for runs that go round under it. */
  inner: Vec2[];
}

/** A satin column (two rails, node by node, each pair a rung): covers where its rung is at least minWidth wide. */
export function satinCover(
  id: string,
  rails: readonly [readonly Vec2[], readonly Vec2[]],
  minWidth: number,
): Cover | null {
  const [a, b] = rails;
  const n = Math.min(a.length, b.length);
  if (n < 2) return null;
  const ring: Vec2[] = [...a.slice(0, n), ...[...b.slice(0, n)].reverse()];
  const mid: Vec2[] = [];
  const width: number[] = [];
  for (let i = 0; i < n; i++) {
    mid.push([(a[i][0] + b[i][0]) / 2, (a[i][1] + b[i][1]) / 2]);
    width.push(dist(a[i], b[i]));
  }
  if (!width.some((w) => w >= minWidth)) return null;
  const box = boxOf(ring);
  // the width where q is: the rung of the nearest stretch of the middle line, interpolated
  const widthAt = (q: Vec2): number => {
    let bestD = Infinity;
    let bestW = 0;
    for (let i = 1; i < n; i++) {
      const p = nearestOnSegment(mid[i - 1], mid[i], q);
      const d = dist(p, q);
      if (d < bestD) {
        const l = dist(mid[i - 1], mid[i]);
        const t = l < 1e-12 ? 0 : dist(mid[i - 1], p) / l;
        bestD = d;
        bestW = width[i - 1] + (width[i] - width[i - 1]) * t;
      }
    }
    return bestW;
  };
  const inner = sample(mid, 1).filter(
    (_, i, all) => widthAt(all[i]) >= minWidth,
  );
  return {
    id,
    contains: (q) =>
      inBox(box, q) && insideRings([ring], q) && widthAt(q) >= minWidth,
    inner,
  };
}

/** A fill: covers inside its outline, at least `margin` from the border. */
export function fillCover(
  id: string,
  rings: readonly (readonly Vec2[])[],
  margin: number,
): Cover | null {
  if (!rings.length || rings[0].length < 3) return null;
  const box = boxOf(rings.flat());
  const contains = (q: Vec2) =>
    inBox(box, q) &&
    insideRings(rings, q) &&
    distToRings(rings, q) >= margin - 1e-9;
  // a grid of inner points, 1 mm apart, for runs that turn under the fill
  const inner: Vec2[] = [];
  for (let y = Math.ceil(box.y0); y <= box.y1; y++)
    for (let x = Math.ceil(box.x0); x <= box.x1; x++)
      if (contains([x, y])) inner.push([x, y]);
  return { id, contains, inner };
}

/** A run of straight stitches, sampled, with the covers over each sample: judged once, priced for any order. */
export interface Coverage {
  path: Vec2[];
  length: number;
  /** Per sample: the covers (indices in the list given) over it. */
  over: number[][];
  /** mm between samples along the path. */
  steps: number[];
}

export function coverage(path: Vec2[], covers: readonly Cover[]): Coverage {
  const pts = sample(path, SAMPLE_STEP);
  const over = pts.map((q) =>
    covers.flatMap((c, i) => (c.contains(q) ? [i] : [])),
  );
  const steps = pts.map((q, i) => (i ? dist(pts[i - 1], q) : 0));
  return { path, length: pathLength(path), over, steps };
}

/** mm of the run in sight when only the covers for which `later` is true are sewn after it. */
export function sightOf(
  c: Coverage,
  later: (cover: number) => boolean,
): number {
  let total = 0;
  let stretch = 0;
  const close = () => {
    if (stretch > VISIBLE_STRETCH + 1e-9) total += stretch;
    stretch = 0;
  };
  for (let i = 0; i < c.over.length; i++) {
    const hidden = c.over[i].some(later);
    if (hidden) close();
    else if (i) stretch += c.steps[i];
  }
  close();
  return total;
}
