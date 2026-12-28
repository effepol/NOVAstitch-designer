// Module r: a column sewn in stretches (Object.span, B112), as the route needs it. The route cuts a column where it wants,
// from its whole sides: given the stretches, it sewed the whole column once for each. The stretches are a font's recipe's,
// or a route's of before whose record is gone (its objects copied into another design).

import { heldByOptimize } from "../core/noOptimize";
import type { DesignObject, StitchDocument } from "../../types";
import { wholeColumn } from "../font-creator/recipe/divided";

const key = (o: DesignObject) => `${o.text?.group}/${o.text?.letter}/${o.visitOf}/${JSON.stringify(o.paths)}`;

/** The design with those columns whole, each where its first stretch is sewn. One that
 *  can't be put together (a stretch changed, given a start or an end by hand, or missing) stays as it is, locked: `still` names its stretches. */
export function columnsWhole(doc: StitchDocument): { doc: StitchDocument; still: ReadonlySet<string> } {
  const by = new Map<string, DesignObject[]>(), still = new Set<string>();
  for (const o of doc.objects) if (o.span && o.visitOf && !heldByOptimize(o) && o.visible !== false) by.set(key(o), [...(by.get(key(o)) ?? []), o]);
  if (!by.size) return { doc, still };
  const put = new Map<string, DesignObject | null>();
  for (const own of by.values()) {
    const piece = own[0].nova?.letterPiece, whole = wholeColumn(own, piece ? (piece.stretches ?? 1) : own.length);
    if (whole) own.forEach((o, i) => put.set(o.id, i ? null : whole));
    else for (const o of own) still.add(o.id), put.set(o.id, { ...o, locked: true });
  }
  return { doc: { ...doc, objects: doc.objects.flatMap((o) => { const x = put.get(o.id); return x === undefined ? [o] : x ? [x] : []; }) }, still };
}
