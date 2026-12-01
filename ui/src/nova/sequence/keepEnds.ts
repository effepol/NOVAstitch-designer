// Module b, part 3 (contract «b parte 3», 01/12): the functions that remake an object keep
// the start (S) and end (E) the user set. Moved, copied or cloned with the object: they are
// transformed with it (transformObject does it). Split into several objects: S goes to the
// piece that holds it, or to the nearest within 2 mm; the same for E; further from every
// piece than that, they are lost.

import type { DesignObject, Vec2 } from "../../types";
import { flatten } from "../../lib/geometry";

/** How far from a piece S or E may lie and still go to it, mm. */
export const KEEP_REACH = 2;

const segDist = (p: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 > 1e-18 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};

/** Inside the closed paths (even-odd, holes count). */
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

/** How far a point is from an object: 0 inside its closed shape, else from its paths. */
export function distanceTo(o: Pick<DesignObject, "paths">, p: Vec2): number {
  const lines = o.paths.map((sp) => flatten(sp, 12));
  const rings = o.paths.map((sp, i) => (sp.closed ? lines[i] : null)).filter((r): r is Vec2[] => !!r && r.length >= 3);
  if (rings.length && inside(p, rings)) return 0;
  let best = Infinity;
  o.paths.forEach((sp, i) => {
    const pts = lines[i];
    const segs = sp.closed ? pts.length : pts.length - 1;
    for (let k = 0; k < segs; k++) best = Math.min(best, segDist(p, pts[k], pts[(k + 1) % pts.length]));
  });
  return best;
}

/** An object without its start or end (the field disappears from the file). */
function without(o: DesignObject, key: "start" | "end"): DesignObject {
  if (!(key in o)) return o;
  const { [key]: _, ...rest } = o;
  return rest as DesignObject;
}

/**
 * The pieces an object `from` was remade into, with its start and end: each goes to the
 * piece that holds it, or the nearest within `reach` mm; else to none. A piece that gets
 * neither keeps none (whatever it was given).
 */
export function keepEnds(from: Pick<DesignObject, "start" | "end">, pieces: DesignObject[], reach = KEEP_REACH): DesignObject[] {
  const owner = (p: Vec2 | undefined): number => {
    if (!p) return -1;
    let best = -1;
    let bestD = Infinity;
    pieces.forEach((o, i) => {
      const d = distanceTo(o, p);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return bestD <= reach ? best : -1;
  };
  const s = owner(from.start);
  const e = owner(from.end);
  return pieces.map((o, i) => {
    let out = without(without(o, "start"), "end");
    if (i === s && from.start) out = { ...out, start: from.start };
    if (i === e && from.end) out = { ...out, end: from.end };
    return out;
  });
}
