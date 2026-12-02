// Module b, part 4 (contract «b parte 4», 02/12): the start (S) and end (E) pins stay on the
// object. Fills, appliqué, satin columns: inside the shape or on its edge; dragged outside,
// they go to the nearest point of the edge. Lines: on the line, at its nearest point.
// Motif and 3D foam sew from one end only: S goes to the nearest end, E to the other one
// (dragging E does the same the other way round).

import type { DesignObject, SatinParams, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinRails } from "../../lib/multicolorSatin";

type Ring = { pts: Vec2[]; closed: boolean };

const nearestOnSeg = (p: Vec2, a: Vec2, b: Vec2): Vec2 => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 1e-18 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The nearest point of some lines (closed ones close back on their first point). */
function nearestOn(p: Vec2, lines: Ring[]): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const { pts, closed } of lines) {
    if (pts.length === 1 && dist(p, pts[0]) < bestD) (best = pts[0]), (bestD = dist(p, pts[0]));
    const segs = closed ? pts.length : pts.length - 1;
    for (let k = 0; k < segs; k++) {
      const q = nearestOnSeg(p, pts[k], pts[(k + 1) % pts.length]);
      const d = dist(p, q);
      if (d < bestD) (best = q), (bestD = d);
    }
  }
  return best;
}

/** Inside the closed rings (even-odd: holes count). */
function inside(p: Vec2, rings: Vec2[][]): boolean {
  let n = 0;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i];
      const [xj, yj] = r[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) n++;
    }
  return n % 2 === 1;
}

/** A satin-like column's rails (satin, bisatin, foam, 3D layers); null when it has none. */
function rails(o: DesignObject): [Vec2[], Vec2[]] | null {
  const st = o.stitch;
  if (st.type === "satin") return satinRails(o);
  if (st.type === "layered3d") return satinRails({ ...o, stitch: { ...(st as SatinParams), type: "satin" } as DesignObject["stitch"] });
  return null;
}

const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The two ends an object sewn from one end only starts from (motif, 3D foam); null for the others. */
export function oneEndCaps(o: DesignObject): [Vec2, Vec2] | null {
  const st = o.stitch;
  if (st.type === "satin" && (st as SatinParams).foam) {
    const r = rails(o);
    if (!r) return null;
    const [a, b] = r;
    return [mid(a[0], b[0]), mid(a[a.length - 1], b[b.length - 1])];
  }
  if (st.type === "running" && st.motif) {
    const open = o.paths.filter((sp) => !sp.closed && sp.nodes.length >= 2);
    if (open.length !== 1 || o.paths.length !== 1) return null;
    const pts = flattenSubPath(open[0], 0.1);
    return [pts[0], pts[pts.length - 1]];
  }
  return null;
}

/** Where a pin dropped at `p` lands on the object (b.29, b.30): inside or on its edge, or on its line. */
export function snapPoint(o: DesignObject, p: Vec2): Vec2 {
  const st = o.stitch;
  const col = rails(o);
  if (col) {
    const ring = [...col[0], ...[...col[1]].reverse()];
    return inside(p, [ring]) ? p : (nearestOn(p, [{ pts: ring, closed: true }]) ?? p);
  }
  const lines: Ring[] = o.paths.filter((sp) => sp.nodes.length >= 1).map((sp) => ({ pts: flattenSubPath(sp, 0.1), closed: sp.closed }));
  if (!lines.length) return p;
  if (st.type === "fill" || st.type === "applique") {
    const rings = lines.filter((l) => l.closed && l.pts.length >= 3).map((l) => l.pts);
    if (rings.length && inside(p, rings)) return p;
  }
  return nearestOn(p, lines) ?? p;
}

/**
 * The start and end after dragging one pin to `p`: the pin snaps onto the object; on a
 * motif or a 3D foam, it goes to the nearest end and the other pin to the other end.
 */
export function snapPins(o: DesignObject, kind: "start" | "end", p: Vec2): { start?: Vec2; end?: Vec2 } {
  const caps = oneEndCaps(o);
  if (caps) {
    const near = dist(p, caps[0]) <= dist(p, caps[1]) ? 0 : 1;
    const here = caps[near];
    const there = caps[1 - near];
    return kind === "start" ? { start: here, end: there } : { start: there, end: here };
  }
  return { [kind]: snapPoint(o, p) };
}
