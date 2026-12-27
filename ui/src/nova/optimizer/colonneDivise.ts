// Module r: a letter's column its font's recipe sews in stretches (Object.span, B112), as the route needs it. The route cuts
// a column where it wants, from its whole sides: given the stretches, it sewed the whole column once for each.

import type { DesignObject, StitchDocument } from "../../types";
import { wholeColumn } from "../font-creator/recipe/divided";

const key = (o: DesignObject) => `${o.text!.group}/${o.text!.letter}/${o.visitOf}`;

/** The design with those columns whole, each where its first stretch is sewn, without the start and end the recipe gave it.
 *  One that can't be put together (a stretch changed or missing) stays as it is, locked: `still` names its stretches. */
export function columnsWhole(doc: StitchDocument): { doc: StitchDocument; still: ReadonlySet<string> } {
  const by = new Map<string, DesignObject[]>();
  for (const o of doc.objects) if (o.span && o.visitOf && o.text?.letter !== undefined && !o.locked) by.set(key(o), [...(by.get(key(o)) ?? []), o]);
  const still = new Set<string>();
  if (!by.size) return { doc, still };
  const put = new Map<string, DesignObject | null>();
  for (const own of by.values()) {
    const whole = wholeColumn(own, own[0].nova?.letterPiece?.stretches ?? 1);
    if (whole) own.forEach((o, i) => put.set(o.id, i ? null : { ...whole, start: undefined, end: undefined }));
    else for (const o of own) still.add(o.id), put.set(o.id, { ...o, locked: true });
  }
  return { doc: { ...doc, objects: doc.objects.flatMap((o) => { const x = put.get(o.id); return x === undefined ? [o] : x ? [x] : []; }) }, still };
}
