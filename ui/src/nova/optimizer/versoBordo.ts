// Module r, boards B265 and the rule of the human decision-maker (rev 1928: over what is already sewn, 1 mm at most).
// A stretch of a column can end on one of its sides while what comes next begins on the other: the thread goes back across
// the rows just sewn. The route measures from point to point and does not see it: of the walks it finds none is free of it.
// Begun from its other side (`swapRails`, the same rows) the column does not cross. So, on the design as chosen, where a
// piece over the sewing is longer than allowed, the column before it and the one after it are tried from their other side.

import type { DesignObject, Vec2 } from "../../types";
import { satinRailIndices } from "../../lib/geometry";
import { heldByOptimize } from "../core/noOptimize";
import { drawnLines, isPassage } from "./doc";
import { NET_TOL, netSide } from "./maiPeggio";
import { measurePlan } from "./planMeasure";
import type { Sewn } from "./tratti";

/** The column begun from its other side; null: not a column whose side can be chosen. */
function turned(o: DesignObject | undefined): DesignObject | null {
  if (!o || heldByOptimize(o) || o.stitch.type !== "satin" || o.stitch.multi || !satinRailIndices(o.paths)) return null;
  return { ...o, stitch: { ...o.stitch, swapRails: !o.stitch.swapRails } };
}

/** The objects a stretch from `a` to `b` is sewn between, by their places in the list; null: not in the plan. */
function sewnAt({ plan }: Sewn, { a, b }: { a: Vec2; b: Vec2 }): [number, number] | null {
  const on = (i: number, q: Vec2) => Math.hypot(plan.coords[2 * i] - q[0], plan.coords[2 * i + 1] - q[1]) < 1e-3;
  for (let i = 1; i < plan.objects.length; i++) if (on(i, b) && on(i - 1, a)) return [plan.objects[i - 1], plan.objects[i]];
  return null;
}

/**
 * The design with the pieces over the sewing beyond `overMax` (mm) taken away where turning a column does it: two tries a
 * piece, three where it is all inside one column. The same one when there is none. `fine`: whether the new design is no
 * worse than the old for the rest.
 */
export function sidesTurned(start: Sewn, overMax: number, sew: (doc: Sewn["doc"]) => Sewn, fine: (now: Sewn, was: Sewn) => boolean): Sewn {
  const long = (x: Sewn) => netSide(x.m).piecesLen;
  if (long(start) <= NET_TOL) return start;
  const m = measurePlan(start.doc.objects, start.plan, { overMax, bySeg: true, drawn: drawnLines(start.doc) });
  let now = start;
  for (const p of m.pieces) {
    if (p.length <= overMax + 1e-9) continue;
    // turning a column moves nothing in the list: the places found at the start hold to the end
    const first = sewnAt(start, m.segments[p.partSegs![0]]), last = sewnAt(start, m.segments[p.partSegs![p.partSegs!.length - 1]]);
    if (!first || !last) continue;
    const objs = now.doc.objects;
    const back = (k: number) => { while (k > 0 && isPassage(objs[k])) k--; return k; };
    const on = (k: number) => { while (k < objs.length - 1 && isPassage(objs[k])) k++; return k; };
    const a = back(first[0]), b = on(last[1]);
    let best = now;
    for (const k of a === b ? [back(a - 1), a, on(a + 1)] : [a, b]) {
      const o = turned(objs[k]);
      if (!o) continue;
      const one = sew({ ...now.doc, objects: objs.map((x, i) => (i === k ? o : x)) }), less = long(one) - long(best);
      if ((less < -NET_TOL || (best !== now && less <= NET_TOL && one.m.sight < best.m.sight)) && fine(one, now)) best = one;
    }
    now = best;
  }
  return now;
}
