// Module r, rev 2597 (human decision-maker): in «Ottimizza disegno» each letter of a lettering may also be sewn as its
// font's author made it (order, way and repeats), a font with recipes or not. The letters are read
// on the main thread, where the fonts are (lettereAutoreFont.ts); this file goes into the worker: no store here. The choice is made with the engine at hand
// (stradaAEngine.ts): letter by letter, on the best design so far, kept when the whole design is better.

import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { isPassage } from "./doc";
import { isLetteringTrim, personsTrim } from "../core/letteringTrims"; // module q, rev 3102
import { heldByOptimize } from "../core/noOptimize"; // module m, B96: locked or «Non ottimizzare»

/** The author's letters of a design: by group, then by number (text.letter). */
export type AuthorLetters = Map<string, Map<number, DesignObject[]>>;

const ofLetter = (group: string, letter: number) => (o: DesignObject) => o.text?.group === group && o.text.letter === letter;

/** The letter's start and end set by hand in the lettering. */
const byHand = (text: NonNullable<DesignObject["text"]>): boolean => !!(text.nova as { manual?: Record<number, unknown> } | undefined)?.manual?.[text.letter!];

/** The letters that may be tried in a design, in its sewing order: not one with a locked or hidden object, with its start
 *  or end set by hand, or in more than one thread (the letter would go out of its thread's place). */
export function lettersToTry(doc: StitchDocument, authors: AuthorLetters | undefined): { group: string; letter: number; objs: DesignObject[] }[] {
  const out: { group: string; letter: number; objs: DesignObject[] }[] = [];
  const seen = new Set<string>();
  for (const { text } of doc.objects) {
    if (!text || text.letter === undefined || seen.has(`${text.group}/${text.letter}`)) continue;
    seen.add(`${text.group}/${text.letter}`);
    const objs = authors?.get(text.group)?.get(text.letter);
    if (!objs?.length || byHand(text)) continue;
    const now = doc.objects.filter(ofLetter(text.group, text.letter));
    if (now.some((o) => heldByOptimize(o) || o.visible === false) || new Set([...now, ...objs].map((o) => o.thread)).size > 1) continue;
    out.push({ group: text.group, letter: text.letter, objs });
  }
  return out;
}

/** The design with one letter as its author made it, where the letter's sewing begins now; `alone`: without the route's
 *  passages that led to it, too. */
export function withAuthorLetter(doc: StitchDocument, { group, letter, objs }: { group: string; letter: number; objs: DesignObject[] }, alone: boolean): StitchDocument {
  const mine = ofLetter(group, letter);
  const at = doc.objects.findIndex(mine);
  const before = doc.objects.slice(0, at);
  if (alone) while (before.length && isPassage(before[before.length - 1])) before.pop();
  return { ...doc, objects: [...before, ...objs, ...doc.objects.slice(at).filter((o) => !mine(o))] };
}

/** Board B227 (with module q): the design with the letters their font's recipe sews (`drawn`) as the font's author made them,
 *  with no link between them; `plain`: the design without the recipes, for the letters the font can't give and those that
 *  may not be tried (lettersToTry). Null: no letter to give. */
export function withAuthorLetters(drawn: StitchDocument, plain: StitchDocument, authors: AuthorLetters | undefined): StitchDocument | null {
  const sewn = new Set(drawn.objects.flatMap((o) => (o.nova?.letterPiece && o.text ? [`${o.text.group}/${o.text.letter}`] : [])));
  const given = lettersToTry(plain, authors).filter((l) => sewn.has(`${l.group}/${l.letter}`));
  return given.length ? given.reduce((doc, l) => withAuthorLetter(doc, l, false), plain) : null;
}

const same = (a?: Vec2, b?: Vec2) => !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01; // mm

/** The trims asked in the lettering's own settings («Fra le lettere», «Rasafili»): they stay. */
const trimsAsked = (text: NonNullable<DesignObject["text"]>): boolean => (!!text.trims && text.trims !== "never") || text.nova?.link === "trim";

/**
 * Rev 2613: the design as the route reads it, the satin columns of the letterings without the starts and ends their font
 * gives them. They say how the letter is sewn by itself, not what the user asked: held, the route could not go through the
 * letter, and «Ottimizza disegno» would depend on how the letter was sewn before. A start or end the user set (in the
 * lettering, or on the object at another point than the font's), a locked object, a line's: kept. No letters given: the same doc.
 * Rev 2648: the same for the trims written in the font, of any piece: where to begin, not an order. A trim put by hand on
 * the object, or asked for between the letters, stays, and a stop too.
 * Rev 3102 (human decision-maker): the same for the trims the lettering put by itself (isLetteringTrim), letters given or not.
 */
export function withoutFontEnds(doc: StitchDocument, authors: AuthorLetters | undefined): StitchDocument {
  const given = new Map([...(authors?.values() ?? [])].flatMap((g) => [...g.values()].flat()).map((o) => [o.id, o]));
  let any = false;
  const objects = doc.objects.map((o) => {
    const by = o.text && !byHand(o.text) && !heldByOptimize(o) ? given.get(o.id) : undefined;
    const satin = o.stitch.type === "satin";
    const s = satin && same(o.start, by?.start), e = satin && same(o.end, by?.end);
    const t = (isLetteringTrim(o) && !heldByOptimize(o)) || (!!o.trimAfter && !!by?.trimAfter && !trimsAsked(o.text!));
    if (!s && !e && !t) return o;
    any = true;
    const out = { ...(t ? personsTrim(o) : o) };
    if (s) delete out.start;
    if (e) delete out.end;
    if (t) out.trimAfter = false;
    return out;
  });
  return any ? { ...doc, objects } : doc;
}
