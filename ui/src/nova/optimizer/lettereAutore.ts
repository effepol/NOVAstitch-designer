// Module r, rev 2597 (human decision-maker): in «Ottimizza disegno» each letter of a lettering may also be sewn as its
// font's author made it (order, way and repeats), a font with recipes or not. The letters are read
// on the main thread, where the fonts are (lettereAutoreFont.ts); this file goes into the worker: no store here. The choice is made with the engine at hand
// (stradaAEngine.ts): letter by letter, on the best design so far, kept when the whole design is better.

import type { DesignObject, StitchDocument } from "../../types";
import { isPassage } from "./doc";

/** The author's letters of a design: by group, then by number (text.letter). */
export type AuthorLetters = Map<string, Map<number, DesignObject[]>>;

const ofLetter = (group: string, letter: number) => (o: DesignObject) => o.text?.group === group && o.text.letter === letter;

/** The letters that may be tried in a design, in its sewing order: not one with a locked or hidden object, with its start
 *  or end set by hand, or in more than one thread (the letter would go out of its thread's place). */
export function lettersToTry(doc: StitchDocument, authors: AuthorLetters | undefined): { group: string; letter: number; objs: DesignObject[] }[] {
  const out: { group: string; letter: number; objs: DesignObject[] }[] = [];
  const seen = new Set<string>();
  for (const { text } of doc.objects) {
    if (!text || text.letter === undefined || seen.has(`${text.group}/${text.letter}`)) continue;
    seen.add(`${text.group}/${text.letter}`);
    const objs = authors?.get(text.group)?.get(text.letter);
    if (!objs?.length || (text.nova as { manual?: Record<number, unknown> } | undefined)?.manual?.[text.letter]) continue;
    const now = doc.objects.filter(ofLetter(text.group, text.letter));
    if (now.some((o) => o.locked || o.visible === false) || new Set([...now, ...objs].map((o) => o.thread)).size > 1) continue;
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
