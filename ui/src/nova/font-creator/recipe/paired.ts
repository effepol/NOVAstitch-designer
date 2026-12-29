// Module q (B126): a column's two sides paired as the engine pairs them (crates/core/src/stitches/satin.rs, satin_geometry):
// from rung to rung, or from node to node where the two have as many, or by equal parts of their length. A middle line
// drawn by equal parts alone can run through the hole of a ring whose sides are drawn in opposite directions: a point on
// it is then nowhere on the column for the engine, and a part of the letter stays not sewn.

import type { DesignObject, SatinParams, SubPath, Vec2 } from "../../../types";
import { FLAT, flattenSubPath } from "../../optimizer/outline";
import { rails } from "../../optimizer/postman";

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A line with the length up to each of its points. */
interface Line {
  p: Vec2[];
  at: number[];
}
const measured = (p: Vec2[]): Line => {
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + dist(p[i - 1], p[i]));
  return { p, at };
};
const lengthOf = (l: Line) => l.at[l.at.length - 1];
/** The point of the line at a length; asked for in order, `from` is where the last one was. */
function pointAt(l: Line, x: number, from = { i: 1 }): Vec2 {
  while (from.i > 1 && l.at[from.i - 1] > x) from.i--;
  while (from.i < l.p.length - 1 && l.at[from.i] < x) from.i++;
  const i = from.i;
  const u = l.at[i] > l.at[i - 1] ? Math.max(0, Math.min(1, (x - l.at[i - 1]) / (l.at[i] - l.at[i - 1]))) : 0;
  return [l.p[i - 1][0] + (l.p[i][0] - l.p[i - 1][0]) * u, l.p[i - 1][1] + (l.p[i][1] - l.p[i - 1][1]) * u];
}

/** Flattened segment by segment, and the length up to each node. */
function withNodes(s: SubPath): { line: Line; nodes: number[] } {
  const p: Vec2[] = [s.nodes[0].p];
  const index = [0];
  const n = s.nodes.length;
  for (let k = 0; k < (s.closed ? n : n - 1); k++) {
    p.push(...flattenSubPath({ closed: false, nodes: [s.nodes[k], s.nodes[(k + 1) % n]] }, FLAT.satin).slice(1));
    index.push(p.length - 1);
  }
  const line = measured(p);
  return { line, nodes: index.map((i) => line.at[i]) };
}

/** Where the segment a–b crosses c–d, as a part of c–d; null: it does not. */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number | null {
  const [rx, ry, sx, sy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-12) return null;
  const [t, u] = [((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k];
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
}
/** How far a rung is lengthened, each way, so that it meets the side it ends on. */
const RUNG = 0.5;
function rungHit(rung: Vec2[], side: Line): number | null {
  for (let k = 1; k < rung.length; k++) {
    const l = dist(rung[k - 1], rung[k]) || 1;
    const [x, y] = [((rung[k][0] - rung[k - 1][0]) / l) * RUNG, ((rung[k][1] - rung[k - 1][1]) / l) * RUNG];
    const [a, b]: Vec2[] = [[rung[k - 1][0] - x, rung[k - 1][1] - y], [rung[k][0] + x, rung[k][1] + y]];
    for (let i = 1; i < side.p.length; i++) {
      const u = crossing(a, b, side.p[i - 1], side.p[i]);
      if (u !== null) return side.at[i - 1] + (side.at[i] - side.at[i - 1]) * u;
    }
  }
  return null;
}
/** A direction guide: a line lengthened by `reach`, met where it is nearest the guide's middle. */
function guideHit([a, b]: [Vec2, Vec2], side: Line, reach: number): number | null {
  const l = dist(a, b);
  if (l < 1e-6) return null;
  const [x, y] = [((b[0] - a[0]) / l) * reach, ((b[1] - a[1]) / l) * reach];
  const [from, to, mid]: Vec2[] = [[a[0] - x, a[1] - y], [b[0] + x, b[1] + y], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]];
  let best = Infinity;
  let at: number | null = null;
  for (let i = 1; i < side.p.length; i++) {
    const u = crossing(from, to, side.p[i - 1], side.p[i]);
    if (u === null) continue;
    const x = side.at[i - 1] + (side.at[i] - side.at[i - 1]) * u;
    const d = dist(pointAt(side, x), mid);
    if (d < best) [best, at] = [d, x];
  }
  return at;
}

/** Drawn the other way round: by the ten places the engine looks at. */
function against(a: Line, b: Line): boolean {
  let same = 0;
  let turned = 0;
  for (let i = 0; i < 10; i++) {
    const p = pointAt(a, (lengthOf(a) * i) / 10);
    same += dist(p, pointAt(b, (lengthOf(b) * i) / 10));
    turned += dist(p, pointAt(b, lengthOf(b) * (1 - i / 10)));
  }
  return same > turned;
}

/** A place of the column: its point on each side, the middle one, and how far along the middle line it is (mm). */
export interface Pair {
  left: Vec2;
  right: Vec2;
  mid: Vec2;
  mm: number;
}

function pairsOf(o: DesignObject, every: number): Pair[] | null {
  if (o.stitch.type !== "satin") return null;
  const st = o.stitch as SatinParams;
  // as drawn: turned round as a whole, or its sides exchanged, the places along it are the same
  const drawn = { ...o, stitch: { ...st, reverse: false, swapRails: false } } as DesignObject;
  const r = rails(drawn);
  if (!r || r.some((l) => l.length < 2)) return null;
  const usable = o.paths.filter((p) => p.nodes.length >= 2);
  const guides = st.guides ?? [];
  let [a, b] = r.map(measured);
  let cuts: [number, number][] = [];
  if (usable.length === 1) {
    // a line with a width: its two sides have a point each for every point of the line
    cuts = guides.length ? guides.flatMap((g) => { const [x, y] = [guideHit(g, a, Math.max(st.width, 0.1) * 2), guideHit(g, b, Math.max(st.width, 0.1) * 2)]; return x !== null && y !== null ? [[x, y] as [number, number]] : []; }) : [];
    if (!cuts.length && a.p.length === b.p.length) cuts = a.at.slice(1, -1).map((x, i) => [x, b.at[i + 1]]);
  } else {
    const [ia, ib] = r.map((l) => usable.findIndex((s) => s.nodes.some((n) => l.includes(n.p))));
    if (ia < 0 || ib < 0 || ia === ib) return null;
    const [first, second] = [withNodes(usable[ia]), withNodes(usable[ib])];
    [a, b] = [first.line, second.line];
    const how = st.reverseRails ?? "automatic";
    if (how === "automatic" ? against(a, b) : how === "first" || how === "second") {
      const l = lengthOf(b);
      b = measured([...b.p].reverse());
      second.nodes = second.nodes.map((x) => l - x).reverse();
    }
    for (const [k, s] of usable.entries()) {
      if (k === ia || k === ib) continue;
      const rung = flattenSubPath(s, FLAT.satin);
      const [x, y] = [rungHit(rung, a), rungHit(rung, b)];
      if (x !== null && y !== null) cuts.push([x, y]);
    }
    if (guides.length) {
      const width = Math.max(1, ...Array.from({ length: 10 }, (_, k) => dist(pointAt(a, (lengthOf(a) * k) / 9), pointAt(b, (lengthOf(b) * k) / 9))));
      for (const g of guides) {
        const [x, y] = [guideHit(g, a, width * 1.5), guideHit(g, b, width * 1.5)];
        if (x !== null && y !== null) cuts.push([x, y]);
      }
    }
    if (!cuts.length && first.nodes.length === second.nodes.length && first.nodes.length > 2) cuts = first.nodes.slice(1, -1).map((x, i) => [x, second.nodes[i + 1]]);
  }
  cuts.sort((x, y) => x[0] - y[0]);
  const out: Pair[] = [];
  let [s0, s1] = [0, 0];
  const [i0, i1] = [{ i: 1 }, { i: 1 }];
  for (const [d0, d1] of [...cuts, [lengthOf(a), lengthOf(b)]]) {
    if (d0 - s0 < 1e-6 && d1 - s1 < 1e-6) continue;
    // one that would turn back along the second side is held at the last
    const to = Math.max(d1, s1);
    const n = Math.min(4000, Math.max(1, Math.ceil(Math.max(d0 - s0, to - s1) / every)));
    for (let k = out.length ? 1 : 0; k <= n; k++) {
      const [left, right] = [pointAt(a, s0 + ((d0 - s0) * k) / n, i0), pointAt(b, s1 + ((to - s1) * k) / n, i1)];
      const mid: Vec2 = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
      out.push({ left, right, mid, mm: out.length ? out[out.length - 1].mm + dist(out[out.length - 1].mid, mid) : 0 });
    }
    [s0, s1] = [d0, to];
  }
  return out;
}

/** The column's places, one at least every `EVERY` mm of its sides, worked out once; null: it has no two sides. */
const EVERY = 0.2;
const known = new WeakMap<DesignObject, Pair[] | null>();
export function pairedSides(o: DesignObject): Pair[] | null {
  let x = known.get(o);
  if (x === undefined) known.set(o, (x = pairsOf(o, EVERY)));
  return x;
}

/** The two sides with as many points, `parts` + 1, at equal parts of the middle line. */
export function evenSides(o: DesignObject, parts: number): [Vec2[], Vec2[]] | null {
  const pairs = pairedSides(o);
  if (!pairs) return null;
  const total = pairs[pairs.length - 1].mm;
  const [left, right]: [Vec2[], Vec2[]] = [[], []];
  let i = 1;
  for (let k = 0; k <= parts; k++) {
    const x = (total * k) / parts;
    while (i < pairs.length - 1 && pairs[i].mm < x) i++;
    const [a, b] = [pairs[i - 1], pairs[i]];
    const u = k === parts ? 1 : b.mm > a.mm ? Math.max(0, Math.min(1, (x - a.mm) / (b.mm - a.mm))) : 0;
    const on = (p: Vec2, q: Vec2): Vec2 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    left.push(on(a.left, b.left));
    right.push(on(a.right, b.right));
  }
  return [left, right];
}
