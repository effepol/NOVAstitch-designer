// Cross stitch (Ink/Stitch extensions/cross_stitch_assistant.py): fill shapes
// are snapped to the grid (pixelated) and get cross stitch settings. The cells
// of a shape are traced into outlines with holes, so its crosses land exactly
// on the grid.

import type { FillParams, SubPath, Vec2 } from "../types";

export interface CrossGrid {
  /** Cell size (mm). */
  sx: number;
  sy: number;
  /** Top-left of the grid (mm), on whole cells of the page grid. */
  x0: number;
  y0: number;
  cols: number;
  rows: number;
}

/**
 * Outlines of the cells where `inside(c, r)` (grid corners, mm): closed
 * rings, outer ones and holes, traced along the cell edges.
 */
export function traceCells(grid: CrossGrid, inside: (c: number, r: number) => boolean): Vec2[][] {
  const { cols, rows, sx, sy, x0, y0 } = grid;
  const at = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && inside(c, r);
  // directed edges with the cell on the left (clockwise on screen with y down)
  const next = new Map<string, string[]>();
  const key = (x: number, y: number) => `${x},${y}`;
  const edge = (a: [number, number], b: [number, number]) => {
    const k = key(...a);
    if (!next.has(k)) next.set(k, []);
    next.get(k)!.push(key(...b));
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!at(c, r)) continue;
      if (!at(c, r - 1)) edge([c, r], [c + 1, r]);
      if (!at(c + 1, r)) edge([c + 1, r], [c + 1, r + 1]);
      if (!at(c, r + 1)) edge([c + 1, r + 1], [c, r + 1]);
      if (!at(c - 1, r)) edge([c, r + 1], [c, r]);
    }
  const rings: Vec2[][] = [];
  for (const start of [...next.keys()]) {
    while ((next.get(start) ?? []).length) {
      const ring: [number, number][] = [];
      let cur = start;
      let guard = 0;
      do {
        const [x, y] = cur.split(",").map(Number) as [number, number];
        ring.push([x, y]);
        const outs = next.get(cur)!;
        const nx = outs.pop()!;
        cur = nx;
      } while (cur !== start && (next.get(cur) ?? []).length && guard++ < 1e6);
      // straight runs merged
      const pts = ring.filter((p, i) => {
        const a = ring[(i + ring.length - 1) % ring.length];
        const b = ring[(i + 1) % ring.length];
        return (b[0] - p[0]) * (p[1] - a[1]) - (b[1] - p[1]) * (p[0] - a[0]) !== 0;
      });
      if (pts.length >= 3) rings.push(pts.map(([x, y]) => [x0 + x * sx, y0 + y * sy] as Vec2));
    }
  }
  return rings;
}

/** Cross stitch settings for a grid (Ink/Stitch set_element_cross_stitch_params). */
export function crossParams(sx: number, sy: number, kind: FillParams["crossKind"], coverage: number): Partial<FillParams> {
  return {
    method: "cross",
    crossSize: sx,
    crossSizeY: Math.abs(sx - sy) > 1e-9 ? sy : 0,
    crossKind: kind ?? "cross",
    crossCoverage: coverage,
    crossGridCanvas: true,
    crossOffset: [0, 0],
    expand: 0.1,
    underlay: false,
  };
}

/** A grid of whole page cells covering a box (mm). */
export function gridOver(x: number, y: number, w: number, h: number, sx: number, sy: number): CrossGrid {
  const x0 = Math.floor(x / sx) * sx;
  const y0 = Math.floor(y / sy) * sy;
  return { sx, sy, x0, y0, cols: Math.max(1, Math.ceil((x + w - x0) / sx)), rows: Math.max(1, Math.ceil((y + h - y0) / sy)) };
}

const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
export const ringsToPaths = (rings: Vec2[][]): SubPath[] => rings.map(ring);

/** Even-odd containment of a point in polygons (fills with holes). */
export function insidePaths(rings: Vec2[][], p: Vec2): boolean {
  let inside = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[i], r[j]];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1] || 1e-12) + a[0]) inside = !inside;
    }
  return inside;
}

/**
 * Pixelate shapes onto the grid (Ink/Stitch pixelate): a cell belongs to a
 * shape when at least `coverage` of it is inside (sampled 3 × 3). With
 * `removeOverlaps`, later shapes take the cells they cover from earlier ones.
 */
export function pixelate(shapes: { rings: Vec2[][] }[], grid: CrossGrid, coverage: number, removeOverlaps: boolean): Vec2[][][] {
  const owner = new Int32Array(grid.cols * grid.rows).fill(-1);
  const cellsOf: Set<number>[] = shapes.map(() => new Set());
  shapes.forEach((s, k) => {
    for (let r = 0; r < grid.rows; r++)
      for (let c = 0; c < grid.cols; c++) {
        let n = 0;
        for (let u = 0; u < 3; u++)
          for (let v = 0; v < 3; v++) if (insidePaths(s.rings, [grid.x0 + (c + (u + 0.5) / 3) * grid.sx, grid.y0 + (r + (v + 0.5) / 3) * grid.sy])) n++;
        if (n / 9 < coverage - 1e-9) continue;
        const i = r * grid.cols + c;
        if (removeOverlaps && owner[i] >= 0) cellsOf[owner[i]].delete(i);
        owner[i] = k;
        cellsOf[k].add(i);
      }
  });
  return cellsOf.map((set) => traceCells(grid, (c, r) => set.has(r * grid.cols + c)));
}
