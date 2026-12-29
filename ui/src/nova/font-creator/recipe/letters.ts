// Module q (B55, PR 2): in a lettering, the letters whose font has a recipe are sewn by it. Not when the lettering chose
// the start or the end of the letter, or the rule «near»/«far»; nor when its objects are no longer the font's, one for one
// (colours sorted, auto-satin). A font without recipes is laid out as before.
//
// Whether a recipe is good in its word is measured (measured.ts): here only which letters have one.

import type { LetterPlace } from "../../../lib/textLayout";
import type { DesignObject, LetterPiece } from "../../../types";
import { pointOf, refOf, type LetteringNova, type PlacedLetter } from "../lettering";
import { applyRecipe } from "./apply";
import type { RouteStep } from "./types";

/** The start and the end the font sets by hand, on the letter as laid out. */
export function fontEnds(l: PlacedLetter, at: LetterPlace | undefined): Pick<PlacedLetter, "font"> {
  const { start, end } = at?.glyph ?? {};
  if (!at || (!start && !end)) return {};
  const on = (p: typeof start) => {
    const o = p && l.objs.find((x) => at.ids.get(x.id) === p.object);
    return (o && pointOf([o], { piece: 0, t: p.t })) ?? undefined;
  };
  return { font: { start: on(start), end: on(end) } };
}

/** What the recipe changes on each piece, to sew the letter without it (NSD standard, objects[].nova.letterPiece). */
function letterPieces(l: PlacedLetter, at: LetterPlace): Map<string, LetterPiece> {
  const last = l.objs.length - 1;
  return new Map(
    l.objs.map((o, piece) => {
      const here = at.ids.get(o.id);
      // a point of the font's own, or one set on its first or last object
      const placeOf = (side: "start" | "end", k: number) => {
        const p = at.glyph[side];
        if (p) return p.object === here ? p.t : undefined;
        return piece === k && o[side] ? refOf([o], o[side])?.t : undefined;
      };
      const start = placeOf("start", 0);
      const end = placeOf("end", last);
      return [o.id, { piece, ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}), ...(o.link ? { link: o.link } : {}), ...(o.trimAfter ? { trimAfter: true } : {}) }];
    }),
  );
}

/** A letter by its recipe; null: it has none that counts here. */
function sewn(l: PlacedLetter, nova: LetteringNova, at: LetterPlace | undefined, route = at?.glyph.route): DesignObject[] | null {
  if (!at || !route || !at.asFont) return null;
  const m = nova.manual?.[l.letter];
  if (m && m.char === l.char && (m.start || m.end)) return null;
  const here = new Map([...at.ids].map(([id, font]) => [font, id]));
  const out = applyRecipe(l.objs, route, (id) => here.get(id) ?? "", at.place);
  return out && marked(out, l, at);
}

/** `objs` with, on each piece of the letter, how it is without what was changed on it. */
export function marked(objs: DesignObject[], l: PlacedLetter, at: LetterPlace): DesignObject[] {
  const pieces = letterPieces(l, at);
  // the stretches of a divided column are one piece: the same is written on each, with how many they are
  const idOf = (o: DesignObject) => (o.span && o.visitOf ? o.visitOf : o.id);
  const stretches = new Map<string, number>();
  for (const o of objs) stretches.set(idOf(o), (stretches.get(idOf(o)) ?? 0) + 1);
  return objs.map((o) => {
    const piece = pieces.get(idOf(o));
    const n = stretches.get(idOf(o))!;
    return piece ? { ...o, nova: { ...o.nova, letterPiece: { ...piece, ...(n > 1 ? { stretches: n } : {}) } } } : o;
  });
}

/** The letters sewn by their recipe, null where it does not count; null for all when no letter has one that does. `routes`:
 *  for each letter the route to use, in place of its recipe. */
export function recipesOf(letters: PlacedLetter[], nova: LetteringNova, places: ReadonlyMap<number, LetterPlace>, routes?: (RouteStep[] | undefined)[]): (DesignObject[] | null)[] | null {
  if ((nova.ends ?? "font") !== "font") return null;
  const out = letters.map((l, i) => sewn(l, nova, places.get(l.letter), routes?.[i]));
  return out.some(Boolean) ? out : null;
}
