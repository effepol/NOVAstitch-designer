// NOVAstitch (module m, B205, the human decision-maker, 31/12): the parts of «Dividi e dirigi» cover the whole shape,
// no hole. How much of a shape no column covers: the shape sampled on a grid, a sample counts as covered when it lies in
// a satin column (its two rails as one outline) or in another object of the group (a fill); the samples left uncovered,
// joined by side, are the bare zones.

import type { DesignObject, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinEdges } from "./edges";

/** The grid's step (mm): a sample stands for a square this wide. */
export const BARE_STEP = 0.25;

export interface BareZone {
  /** mm² */
  area: number;
  /** the zone's middle (the mean of its samples) */
  at: Vec2;
  /** its box: x0, y0, x1, y1 */
  box: [number, number, number, number];
}

const ringsOf = (o: DesignObject): Vec2[][] => o.paths.filter((p) => p.closed && p.nodes.length > 2).map((p) => flattenSubPath(p, 0.1));

/** The bare zones of `shape` (its rings, even-odd) left by `pieces`, the biggest first. */
export function bareZones(shape: Vec2[][], pieces: readonly DesignObject[], step = BARE_STEP): BareZone[] {
  const covers: { box: [number, number, number, number]; rings: Vec2[][] }[] = [];
  for (const o of pieces) {
    let rings: Vec2[][] = [];
    if (o.stitch.type === "satin") {
      const e = satinEdges(o);
      if (e) rings = [[...e[0], ...[...e[1]].reverse()]];
    } else if (o.stitch.type === "fill") rings = ringsOf(o);
    if (!rings.length) continue;
    const xs = rings.flat().map((q) => q[0]), ys = rings.flat().map((q) => q[1]);
    covers.push({ box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], rings });
  }
  const all = shape.flat();
  const x0 = Math.min(...all.map((q) => q[0])), y0 = Math.min(...all.map((q) => q[1]));
  const nx = Math.ceil((Math.max(...all.map((q) => q[0])) - x0) / step), ny = Math.ceil((Math.max(...all.map((q) => q[1])) - y0) / step);
  const bare = new Uint8Array(nx * ny);
  // row by row: where each outline crosses the row, the samples between (the same even-odd count as `inside`, a sample
  // inside where an odd number of crossings lie to its right), not every sample against every outline
  const row = new Uint8Array(nx);
  const mark = (rings: Vec2[][], y: number, put: (i: number) => void) => {
    const xs: number[] = [];
    for (const poly of rings)
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [a, b] = [poly[i], poly[j]];
        if (a[1] > y !== b[1] > y) xs.push(((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]);
      }
    xs.sort((u, v) => u - v);
    // between crossings 2k and 2k+1 (counted from the right, the same as from the left when their number is even)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k] - x0) / step - 0.5));
      for (let i = from; i < nx; i++) {
        const x = x0 + (i + 0.5) * step;
        if (x <= xs[k]) continue;
        if (x >= xs[k + 1]) break;
        put(i);
      }
    }
  };
  for (let j = 0; j < ny; j++) {
    const y = y0 + (j + 0.5) * step;
    row.fill(0);
    mark(shape, y, (i) => (row[i] = 1));
    for (const c of covers) if (y >= c.box[1] && y <= c.box[3]) mark(c.rings, y, (i) => (row[i] = 0));
    for (let i = 0; i < nx; i++) if (row[i]) bare[j * nx + i] = 1;
  }
  const zones: BareZone[] = [];
  const seen = new Uint8Array(nx * ny);
  for (let k = 0; k < bare.length; k++) {
    if (!bare[k] || seen[k]) continue;
    const stack = [k];
    seen[k] = 1;
    let n = 0, sx = 0, sy = 0, bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    while (stack.length) {
      const c = stack.pop()!;
      const i = c % nx, j = (c - i) / nx;
      const x = x0 + (i + 0.5) * step, y = y0 + (j + 0.5) * step;
      n++, (sx += x), (sy += y);
      bx0 = Math.min(bx0, x), by0 = Math.min(by0, y), bx1 = Math.max(bx1, x), by1 = Math.max(by1, y);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const m = b * nx + a;
        if (bare[m] && !seen[m]) (seen[m] = 1), stack.push(m);
      }
    }
    zones.push({ area: n * step * step, at: [sx / n, sy / n], box: [bx0, by0, bx1, by1] });
  }
  return zones.sort((a, b) => b.area - a.area);
}
