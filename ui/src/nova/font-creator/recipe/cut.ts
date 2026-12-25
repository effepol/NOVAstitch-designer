// Module q (B55, B59, PR 3): a letter that would be sewn without defects only by cutting a column. The recipe never cuts
// one (decision: whole columns), so the digitizer is told, and may cut it. Its own computation: «no whole route» alone
// may also mean a dot that stands apart, or a fill. Not said when the font already sews the letter without defects.

import type { DesignObject, StitchDocument } from "../../../types";
import { emptyDoc } from "../../../store";
import { groupMeasure, groupRoute, zeroAlong } from "../../optimizer/gruppo";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { recipeFits } from "./recipes";
import type { FontLetter } from "./types";

/**
 * Pieces that, cut in two, let the letter sew without defects, by id (called for a letter with no recipe). They are the
 * ones of the route found: not always the fewest. Empty: cutting changes nothing, or the letter is fine as it is.
 */
export function cutsThatHelp(letter: FontLetter, eng: StradaAEngine): string[] {
  if (letter.objects.length < 2 || !recipeFits(letter.objects)) return [];
  const inText = (o: DesignObject) => ({ ...o, text: { group: "recipe", letter: 0, glyph: letter.name } }) as unknown as DesignObject;
  const pieces = letter.objects.map((o) => {
    const { start: _s, end: _e, link: _l, ...rest } = o;
    void _s, void _e, void _l;
    return inText({ ...rest, trimAfter: false });
  });
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: pieces[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: pieces };
  const drawn = (letter.drawn ?? letter.objects).map(inText);
  if (zeroAlong(groupMeasure({ ...doc, objects: drawn }, drawn, eng))) return [];
  const r = groupRoute(doc, pieces.map((o) => o.id), eng);
  if (!r || !zeroAlong(r.measure)) return [];
  const visits = new Map<string, number>();
  // a visit is a stretch of its column; a run may carry the visitOf of the one it was made from
  for (const o of r.objects) if (o.visitOf && o.span) visits.set(o.visitOf, (visits.get(o.visitOf) ?? 0) + 1);
  return pieces.map((o) => o.id).filter((id) => (visits.get(id) ?? 0) > 1);
}
