// The «sagoma» of a satin for its direction lines (decision of 06/12): the two rails of a
// two-rail satin, the column's edges (the middle line moved half the width either way) of a
// satin on a path. A guide goes from one edge to the other, its ends on them, and does not
// leave the column in between.

import type { DesignObject, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinRailIndices } from "../../lib/geometry";

type Line = [Vec2, Vec2];

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const dist = (a: Vec2, b: Vec2) => len(sub(a, b));
const unit = (a: Vec2): Vec2 => {
  const l = len(a);
  return l < 1e-12 ? [0, 0] : [a[0] / l, a[1] / l];
};

/** A polyline moved sideways by d (left of its way for d > 0), corners mitred (limited). */
function offset(pts: Vec2[], d: number, closed: boolean): Vec2[] {
  const n = pts.length;
  const normalOf = (a: Vec2, b: Vec2): Vec2 => {
    const t = unit(sub(b, a));
    return [-t[1], t[0]];
  };
  return pts.map((p, i) => {
    const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 2] : null;
    const next = i < n - 1 ? pts[i + 1] : closed ? pts[1] : null;
    const n0 = prev ? normalOf(prev, p) : null;
    const n1 = next ? normalOf(p, next) : null;
    const m = n0 && n1 ? unit([n0[0] + n1[0], n0[1] + n1[1]]) : (n0 ?? n1 ?? [0, 0]);
    // the mitre: as far as both sides need, at most twice
    const c = n0 && n1 ? Math.max(0.5, m[0] * n0[0] + m[1] * n0[1]) : 1;
    return [p[0] + (m[0] * d) / c, p[1] + (m[1] * d) / c];
  });
}

/** The satin's two edges (null: not a satin, or no column). */
export function satinEdges(o: DesignObject): [Vec2[], Vec2[]] | null {
  if (o.stitch.type !== "satin") return null;
  const usable = o.paths.filter((sp) => sp.nodes.length >= 2);
  if (usable.length === 1) {
    const sp = usable[0];
    const c = flattenSubPath(sp, 0.2);
    const pts = sp.closed && dist(c[0], c[c.length - 1]) > 1e-9 ? [...c, c[0]] : c;
    if (pts.length < 2) return null;
    const w = Math.max(0.1, (o.stitch as { width: number }).width) / 2;
    return [offset(pts, -w, !!sp.closed), offset(pts, w, !!sp.closed)];
  }
  const idx = satinRailIndices(o.paths);
  if (!idx) return null;
  return [flattenSubPath(o.paths[idx[0]], 0.2), flattenSubPath(o.paths[idx[1]], 0.2)];
}

/** The point of a polyline nearest q, and how far it is. */
function nearestOn(pts: Vec2[], q: Vec2): { p: Vec2; d: number } {
  let best = { p: pts[0], d: dist(pts[0], q) };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const e = sub(pts[i], a);
    const l2 = e[0] * e[0] + e[1] * e[1];
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2));
    const p: Vec2 = [a[0] + e[0] * t, a[1] + e[1] * t];
    const d = dist(p, q);
    if (d < best.d) best = { p, d };
  }
  return best;
}

/** Where q goes on the satin's edges: the nearest point of either, and which edge (0 or 1). */
export function snapToEdges(edges: [Vec2[], Vec2[]], q: Vec2): { p: Vec2; edge: 0 | 1 } {
  const a = nearestOn(edges[0], q);
  const b = nearestOn(edges[1], q);
  return a.d <= b.d ? { p: a.p, edge: 0 } : { p: b.p, edge: 1 };
}

/** Where the line through a and b (both ways, without end) crosses a polyline: each crossing. */
export function edgeCrossings(pts: Vec2[], a: Vec2, b: Vec2): Vec2[] {
  const d = sub(b, a);
  const out: Vec2[] = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const e = sub(pts[i], p);
    const den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(p, a);
    const u = (w[0] * d[1] - w[1] * d[0]) / den; // along the edge segment
    if (u < -1e-9 || u > 1 + 1e-9) continue;
    out.push([p[0] + e[0] * u, p[1] + e[1] * u]);
  }
  return out;
}

/**
 * The guide along the line through a and b, its ends on the two edges: on each edge the crossing
 * nearest the line's middle (as the stitch engine reads a guide, crates/core satin.rs guide_cuts).
 * null when the line does not cross both.
 */
export function clipToEdges(edges: [Vec2[], Vec2[]], a: Vec2, b: Vec2, near: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]): Line | null {
  if (dist(a, b) < 1e-9) return null;
  const pick = (pts: Vec2[]) => edgeCrossings(pts, a, b).reduce<Vec2 | null>((best, q) => (!best || dist(q, near) < dist(best, near) ? q : best), null);
  const p = pick(edges[0]);
  const q = pick(edges[1]);
  if (!p || !q || dist(p, q) < 1e-9) return null;
  // the same way as the line drawn
  return (q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1]) >= 0 ? [p, q] : [q, p];
}

function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** The column as one outline: edge 0, then edge 1 backwards (or forwards, when the two run against each other). */
function columnOutline(edges: [Vec2[], Vec2[]]): Vec2[] {
  const [a, b] = edges;
  const back = dist(a[0], b[0]) + dist(a[a.length - 1], b[b.length - 1]) > dist(a[0], b[b.length - 1]) + dist(a[a.length - 1], b[0]);
  return [...a, ...(back ? b : [...b].reverse())];
}

/** Whether a guide keeps the rule: one end on each edge, and nothing of it outside the column. */
export function guideOnEdges(edges: [Vec2[], Vec2[]], g: Line, tol = 0.05): boolean {
  const e0 = [nearestOn(edges[0], g[0]).d, nearestOn(edges[1], g[0]).d];
  const e1 = [nearestOn(edges[0], g[1]).d, nearestOn(edges[1], g[1]).d];
  const onBoth = (e0[0] <= tol && e1[1] <= tol) || (e0[1] <= tol && e1[0] <= tol);
  if (!onBoth || dist(g[0], g[1]) < 1e-6) return false;
  return lineInside([columnOutline(edges)], g, tol);
}

/** Whether every point of the line between its ends is inside the outlines (even-odd: counters count as outside), or within tol of them. */
export function lineInside(rings: Vec2[][], g: Line, tol: number): boolean {
  const n = Math.max(8, Math.ceil(dist(g[0], g[1]) / 0.1));
  for (let k = 1; k < n; k++) {
    const q: Vec2 = [g[0][0] + ((g[1][0] - g[0][0]) * k) / n, g[0][1] + ((g[1][1] - g[0][1]) * k) / n];
    if (rings.filter((r) => insidePoly(r, q)).length % 2 === 1) continue;
    if (rings.some((r) => nearestOn([...r, r[0]], q).d <= tol)) continue;
    return false;
  }
  return true;
}
