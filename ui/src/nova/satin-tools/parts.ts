// Module m, part 3 — after an SVG import (the human decision-maker, 02/12, point 7): each
// outline of an imported shape, with the counters inside it, becomes an object of
// its own («ciao»: c, i, the dot of the i, a, o), so «Dividi e dirigi» works on one
// letter at a time. A pure pass, run by module 0's «dopo l'import» hook
// (install.ts); engine.importSvg and lib/actions.ts are not touched.

import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { flatten, uid } from "../../lib/geometry";
import { derivedName } from "../../lib/objectName";

function area(r: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = [r[i], r[(i + 1) % r.length]];
    s += a[0] * b[1] - a[1] * b[0];
  }
  return s / 2;
}
function inside(r: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = [r[i], r[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/**
 * An object's closed outlines grouped by part: each outline (an even number of
 * outlines around it) with the counters right inside it. Null: one part only, or
 * nothing to part (open paths, a text, a single outline).
 */
export function partsOf(o: DesignObject): SubPath[][] | null {
  if (o.text) return null;
  const closed = o.paths.filter((sp) => sp.closed && sp.nodes.length >= 3);
  if (closed.length < 2 || closed.length !== o.paths.length) return null;
  const rings = closed.map((sp) => flatten(sp, 16));
  if (rings.some((r) => r.length < 3 || Math.abs(area(r)) < 1e-9)) return null;
  const depth = rings.map((r, i) => rings.filter((q, j) => j !== i && inside(q, r[0])).length);
  const outers = rings.map((_, i) => i).filter((i) => depth[i] % 2 === 0);
  if (outers.length < 2) return null;
  const parts = outers.map((i) => [closed[i]]);
  rings.forEach((r, i) => {
    if (depth[i] % 2 === 0) return;
    // the smallest outline holding the counter
    let best = -1;
    outers.forEach((j, k) => {
      if (inside(rings[j], r[0]) && (best < 0 || Math.abs(area(rings[j])) < Math.abs(area(rings[outers[best]])))) best = k;
    });
    if (best >= 0) parts[best].push(closed[i]);
  });
  return parts;
}

/**
 * The shapes `ids` (all filled shapes when none) parted: each outline with its
 * counters an object of its own, in the shape's place in the sewing order, in
 * the order of the outlines; same thread, stitch and settings; the first keeps
 * the shape's id.
 */
export function separateParts(doc: StitchDocument, ids?: string[]): StitchDocument {
  const want = ids ? new Set(ids) : null;
  let changed = false;
  const objects = doc.objects.flatMap((o) => {
    if ((want && !want.has(o.id)) || o.stitch.type !== "fill") return [o];
    const parts = partsOf(o);
    if (!parts) return [o];
    changed = true;
    return parts.map((paths, k): DesignObject => ({ ...o, id: k ? uid() : o.id, name: k ? derivedName(o.name, `${o.name} ${k + 1}`) : o.name, paths }));
  });
  return changed ? { ...doc, objects } : doc;
}
