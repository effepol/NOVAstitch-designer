// NOVAstitch (module m, B22, moved for B219): a satin column's width as the engine pairs its rails, on its own so a
// worker (Dividi e dirigi's) can measure it without the Font Creator's checks and their window.

import type { DesignObject, SatinParams, SubPath, Vec2 } from "../../types";
import { satinRails } from "../../lib/multicolorSatin";
import { flattenSubPath } from "../../lib/bezier";
import { satinRailIndices } from "../../lib/geometry";

/** k.19: a satin column narrower than this (mm) does not sew. */
export const SATIN_MIN = 1.0;

/** A satin column's widths along it (null: not a satin, or no rails). */
export function widths(o: DesignObject): { w: number[]; mid: Vec2[] } | null {
  // NOVAstitch (module m, B22): two rails are paired as the engine sews them (sections), not whole rail to whole rail
  const sewn = sectionPairs(o);
  if (sewn) return sewn;
  const rails = satinRails(o);
  if (!rails) return null;
  const [a, b] = rails;
  return {
    w: a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])),
    mid: a.map((p, i) => [(p[0] + b[i][0]) / 2, (p[1] + b[i][1]) / 2] as Vec2),
  };
}

// ---- NOVAstitch (module m, B21–B22): the column's pairs as the engine makes them (crates/core/src/stitches/satin.rs,
// satin_geometry and plot_pairs). The engine cuts the rails into sections, at the rungs, at the direction guides, or at
// the nodes when both rails have as many (Ink/Stitch's rule), and pairs the two rails by length inside each section.
// Paired whole rail to whole rail (satinRails), an «s» was measured on a slant: 7.2 / 7.5 mm for stitches of 2.9 / 2.3.
// Only measuring: satinRails, which the multicolour satin sews with, does not change.

const dist2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A rail flattened segment by segment (as the engine, 0.05 mm), with the point index of every node. */
function railWithNodes(sp: SubPath): { pts: Vec2[]; nodes: number[] } {
  const n = sp.nodes.length;
  const pts: Vec2[] = [sp.nodes[0].p];
  const nodes = [0];
  const segs = sp.closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const f = flattenSubPath({ closed: false, nodes: [sp.nodes[s], sp.nodes[(s + 1) % n]] }, 0.05);
    pts.push(...f.slice(1));
    nodes.push(pts.length - 1);
  }
  return { pts, nodes };
}

function cumulative(pts: Vec2[]): number[] {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + dist2(pts[i - 1], pts[i]));
  return c;
}

function pointAt(pts: Vec2[], cum: number[], d: number): Vec2 {
  if (d <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++)
    if (cum[i] >= d) {
      const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
  return pts[pts.length - 1];
}

/** Where segment a–b crosses c–d (null: it doesn't). */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Vec2 | null {
  const r: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const s: Vec2 = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

/** The engine's rails_should_reverse: the second rail runs the other way. */
function shouldReverse(r0: Vec2[], r1: Vec2[]): boolean {
  const [c0, c1] = [cumulative(r0), cumulative(r1)];
  const [l0, l1] = [c0[c0.length - 1], c1[c1.length - 1]];
  let same = 0;
  let rev = 0;
  for (let i = 0; i < 10; i++) {
    const p0 = pointAt(r0, c0, (i / 10) * l0);
    same += dist2(p0, pointAt(r1, c1, (i / 10) * l1));
    rev += dist2(p0, pointAt(r1, c1, (1 - i / 10) * l1));
  }
  return same > rev;
}

/** The pairs of a two-rail column, section by section, one every 0.1 mm of the longer rail (null: not two rails). */
function sectionPairs(o: DesignObject): { w: number[]; mid: Vec2[] } | null {
  if (o.stitch.type !== "satin") return null;
  const st = o.stitch as SatinParams;
  const usable = o.paths.filter((sp) => sp.nodes.length >= 2);
  if (usable.length < 2) return null;
  const ri = satinRailIndices(o.paths);
  if (!ri) return null;
  let [A, B] = [railWithNodes(o.paths[ri[0]]), railWithNodes(o.paths[ri[1]])];
  if (st.swapRails) [A, B] = [B, A];
  const mode = st.reverseRails ?? "automatic";
  const flip = (x: { pts: Vec2[]; nodes: number[] }) => {
    const last = x.pts.length - 1;
    return { pts: [...x.pts].reverse(), nodes: x.nodes.map((i) => last - i).reverse() };
  };
  if (mode === "first" || mode === "both") A = flip(A);
  if (mode === "second" || mode === "both" || (mode === "automatic" && shouldReverse(A.pts, B.pts))) B = flip(B);
  const [r0, r1] = [A.pts, B.pts];
  const [c0, c1] = [cumulative(r0), cumulative(r1)];
  const [l0, l1] = [c0[c0.length - 1], c1[c1.length - 1]];
  const along = (rail: Vec2[], cum: number[], i: number, q: Vec2) => cum[i - 1] + dist2(rail[i - 1], q);
  const cuts: [number, number][] = [];
  // rungs: the other paths, a little longer so they reliably cross (0.5 mm each end)
  o.paths.forEach((sp, k) => {
    if (k === ri[0] || k === ri[1] || sp.nodes.length < 2) return;
    const rung = flattenSubPath(sp, 0.1);
    const hit = (rail: Vec2[], cum: number[]): number | null => {
      for (let j = 1; j < rung.length; j++) {
        const [p, q] = [rung[j - 1], rung[j]];
        const d = dist2(p, q) || 1;
        const u: Vec2 = [((q[0] - p[0]) / d) * 0.5, ((q[1] - p[1]) / d) * 0.5];
        const [a, b]: [Vec2, Vec2] = [[p[0] - u[0], p[1] - u[1]], [q[0] + u[0], q[1] + u[1]]];
        for (let i = 1; i < rail.length; i++) {
          const x = crossing(a, b, rail[i - 1], rail[i]);
          if (x) return along(rail, cum, i, x);
        }
      }
      return null;
    };
    const [d0, d1] = [hit(r0, c0), hit(r1, c1)];
    if (d0 !== null && d1 !== null) cuts.push([d0, d1]);
  });
  // direction guides: lines lengthened by 1.5 × the column's width, cut at the crossing nearest their middle
  let width = 0;
  for (let k = 0; k < 10; k++) width = Math.max(width, dist2(pointAt(r0, c0, (l0 * k) / 9), pointAt(r1, c1, (l1 * k) / 9)));
  const reach = Math.max(width, 1) * 1.5;
  for (const [g0, g1] of st.guides ?? []) {
    const d = dist2(g0, g1);
    if (d < 1e-6) continue;
    const u: Vec2 = [(g1[0] - g0[0]) / d, (g1[1] - g0[1]) / d];
    const [ea, eb]: [Vec2, Vec2] = [[g0[0] - u[0] * reach, g0[1] - u[1] * reach], [g1[0] + u[0] * reach, g1[1] + u[1] * reach]];
    const mid: Vec2 = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
    const hit = (rail: Vec2[], cum: number[]): number | null => {
      let best: [number, number] | null = null;
      for (let i = 1; i < rail.length; i++) {
        const x = crossing(ea, eb, rail[i - 1], rail[i]);
        if (x && (!best || dist2(x, mid) < best[0])) best = [dist2(x, mid), along(rail, cum, i, x)];
      }
      return best ? best[1] : null;
    };
    const [d0, d1] = [hit(r0, c0), hit(r1, c1)];
    if (d0 !== null && d1 !== null) cuts.push([d0, d1]);
  }
  // Ink/Stitch: as many nodes on both rails, and nothing else → the nodes are rungs
  if (!cuts.length && A.nodes.length === B.nodes.length && A.nodes.length > 2)
    for (let k = 1; k < A.nodes.length - 1; k++) cuts.push([c0[A.nodes[k]], c1[B.nodes[k]]]);
  cuts.sort((x, y) => x[0] - y[0]);
  const w: number[] = [];
  const mid: Vec2[] = [];
  let [s0, s1] = [0, 0];
  for (const [d0, d1raw] of [...cuts, [l0, l1] as [number, number]]) {
    if (d0 - s0 < 1e-6 && d1raw - s1 < 1e-6) continue;
    const d1 = Math.max(d1raw, s1);
    const n = Math.max(2, Math.ceil(Math.max(d0 - s0, d1 - s1) / 0.1));
    for (let k = w.length ? 1 : 0; k <= n; k++) {
      const p = pointAt(r0, c0, s0 + ((d0 - s0) * k) / n);
      const q = pointAt(r1, c1, s1 + ((d1 - s1) * k) / n);
      w.push(dist2(p, q));
      mid.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    }
    [s0, s1] = [d0, d1];
  }
  return w.length ? { w, mid } : null;
}

/** A column's width (median, k.19) and its widest point. */
export function columnWidth(o: DesignObject): { width: number; at: Vec2; widest: number; widestAt: Vec2 } | null {
  const m = widths(o);
  if (!m || !m.w.length) return null;
  const order = m.w.map((_, i) => i).sort((i, j) => m.w[i] - m.w[j]);
  const med = order[Math.floor(order.length / 2)];
  const top = order[order.length - 1];
  return { width: m.w[med], at: m.mid[med], widest: m.w[top], widestAt: m.mid[top] };
}
