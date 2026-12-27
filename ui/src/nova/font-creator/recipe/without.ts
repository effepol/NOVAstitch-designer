// Module q (B61, B63; SPEC §8 and §16): the letterings of a design as they are sewn without their fonts' recipes.
// «Ottimizza» starts from here, so its result is the same with and without a recipe. Without the font: what the recipe
// changed is written on the pieces (objects[].nova.letterPiece); the runs it added have nothing written, and go.
// A start, an end or a link set by hand on a piece in the design, not in the lettering, goes too: the program can't tell
// it from the recipe's.

import type { DesignObject, LetterPiece, StitchDocument } from "../../../types";
import { wholeColumn } from "./divided";
import { isLetterLink, letterEnds, linked, pointOf, sewLetter, type LetteringNova, type PlacedLetter } from "../lettering";

const pieceOf = (o: DesignObject): LetterPiece | undefined => o.nova?.letterPiece;

/** A run between the pieces: by its id, or, in a copied lettering (new ids), as recipe/apply.ts makes it. */
const isRun = (o: DesignObject): boolean =>
  !pieceOf(o) && (isLetterLink(o) || (o.stitch.type === "running" && o.link === "join" && o.ties === "none" && o.paths.length === 1 && !o.paths[0].closed));

/** The letter's pieces in the font's order, as the font has them; null: it can't be told, the letter stays as it is. */
function clean(objs: DesignObject[]): PlacedLetter | null {
  // something that is neither a piece nor a run was put there by the user: nothing may go
  if (objs.some((o) => !pieceOf(o) && !isRun(o))) return null;
  // the stretches of a divided column are one piece (B112)
  const by = new Map<number, DesignObject[]>();
  for (const o of objs) if (pieceOf(o)) by.set(pieceOf(o)!.piece, [...(by.get(pieceOf(o)!.piece) ?? []), o]);
  const pieces: DesignObject[] = [];
  for (const [, own] of [...by].sort(([a], [b]) => a - b)) {
    const o = own.length > 1 || own[0].span ? wholeColumn(own, pieceOf(own[0])!.stretches ?? 1) : own[0];
    if (!o) return null;
    pieces.push(o);
  }
  if (!pieces.length || pieces.some((o, i) => pieceOf(o)!.piece !== i)) return null;
  const font: NonNullable<PlacedLetter["font"]> = {};
  const back = pieces.map((o) => {
    const { start, end, link, trimAfter } = pieceOf(o)!;
    if (start !== undefined) font.start = pointOf([o], { piece: 0, t: start }) ?? undefined;
    if (end !== undefined) font.end = pointOf([o], { piece: 0, t: end }) ?? undefined;
    const { start: _s, end: _e, link: _l, nova, ...rest } = o;
    void _s, void _e, void _l;
    const { letterPiece: _p, ...kept } = nova!;
    void _p;
    return { ...rest, ...(Object.keys(kept).length ? { nova: kept } : {}), visible: true, trimAfter: !!trimAfter, ...(link ? { link } : {}) } as DesignObject;
  });
  return { letter: back[0].text!.letter!, char: back[0].text!.glyph ?? "", objs: back, font };
}

/** The design with every letter sewn by a recipe sewn without it; `doc` itself when there is none. */
export function withoutRecipe(doc: StitchDocument): StitchDocument {
  if (!doc.objects.some((o) => o.text?.letter !== undefined && pieceOf(o))) return doc;
  // the letters: one lettering's objects with one number, one after the other
  const letters: DesignObject[][] = [];
  for (const o of doc.objects) {
    const last = letters[letters.length - 1];
    const same = last && o.text?.letter !== undefined && last[0].text?.group === o.text.group && last[0].text.letter === o.text.letter;
    if (same) last.push(o);
    else letters.push([o]);
  }
  // the last letter even when hidden: a lettering is laid out with every letter in sight, and hidden after
  const lastOf = new Map(letters.map((l, i) => [l[0].text?.group, i]));
  const objects = letters.flatMap((objs, i) => {
    const l = objs[0].text?.letter !== undefined ? clean(objs) : null;
    if (!l) return objs;
    const text = l.objs[0].text!;
    const nova = (text.nova ?? {}) as LetteringNova;
    const e = letterEnds([l], 0, nova);
    const sewn = e ? sewLetter(l.objs, e.start, e.end) : l.objs;
    // sewn as if in sight, then hidden as it was; a new run is hidden when the whole letter is
    const seen = new Map(objs.filter(pieceOf).map((o) => [o.span && o.visitOf ? o.visitOf : o.id, o.visible]));
    const none = [...seen.values()].every((v) => v === false);
    return (lastOf.get(text.group) === i ? sewn : linked(sewn, nova.link)).map((o) => ({ ...o, text: o.text ?? text, visible: seen.has(o.id) ? seen.get(o.id)! : !none }));
  });
  return { ...doc, objects };
}

/** The letterings as they are, but every divided column whole, where its first stretch was; `doc` itself when there is
 *  none. «Ottimizza» divides a column itself: a stretch taken for a column would be sewn whole, once a stretch.
 *  Null: a column can't be made whole (a stretch deleted or changed by hand), the design may not be taken in pieces. */
export function wholeColumns(doc: StitchDocument): StitchDocument | null {
  const columnOf = (o: DesignObject) => (pieceOf(o) && o.span && o.visitOf ? `${o.text?.group ?? ""}/${o.visitOf}` : null);
  const by = new Map<string, DesignObject[]>();
  for (const o of doc.objects) {
    const k = columnOf(o);
    if (k) by.set(k, [...(by.get(k) ?? []), o]);
  }
  if (!by.size) return doc;
  const objects: DesignObject[] = [];
  for (const o of doc.objects) {
    const k = columnOf(o), own = k ? by.get(k)! : null;
    if (!own) objects.push(o);
    else if (own[0] === o) {
      const whole = wholeColumn(own, pieceOf(o)!.stretches ?? 1);
      if (!whole) return null;
      objects.push(whole);
    }
  }
  return { ...doc, objects };
}
