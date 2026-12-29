// Module q (B204, B213; human decision-maker, rev 2947): in a joined script the dots and the accents far from their letter, the
// ones that cost two cuts, are sewn at the end of their word, one after the other, as one writes by hand: a cut less for each.
// The near ones stay after their letter.
//
// - Only a joined script: the font sews its letters one on to the other (font.link «join»: some fonts of block letters too) and
//   the small letters of the word touch, each the next. Sewn as the font and the program have them: not where the user chose how the letters are linked, or where they start and end; nor a word with a letter of more colours or a stop.
// - The word where they stand, sewn from the first or the last of them: kept when it has fewer trims, and no more thread in sight
//   over the limit or over the sewing. Else the word as it was.

import type { TextPassContext } from "../core/textPasses";
import type { TextSpec } from "../../lib/text";
import { FLAG, type DesignObject, type PlanData, type StitchDocument } from "../../types";
import { asSaved } from "../optimizer/comeSalvato";
import { hasSign, meet, signsOf, withinReach } from "./dotCuts";
import { isLetterLink, linked, type LetteringNova } from "./lettering";
import { measure, type Measure, type Planner } from "./recipe/measured";

const isLetter = (name: string) => hasSign(name) && /^\p{L}/u.test(name);

/** Whether the word is written in a joined script: its small letters in a row all touch. */
export function joinedWord(word: readonly DesignObject[]): boolean {
  const own = new Map<number, DesignObject[]>();
  for (const o of word) own.set(o.text!.letter!, [...(own.get(o.text!.letter!) ?? []), o]);
  const small = (l: number) => /^\p{Ll}/u.test(own.get(l)?.[0].text!.glyph ?? "");
  const pairs = [...own.keys()].filter((l) => small(l) && small(l + 1));
  return pairs.length > 0 && pairs.every((l) => meet(own.get(l)!, own.get(l + 1)!));
}

/** After which pieces the thread is cut, by the plan: the engine cuts of its own too, where the way is long. */
export function cutsOf(p: PlanData): Set<number> {
  const out = new Set<number>();
  let last = -1, cut = false;
  for (let i = 0; i < p.flags.length; i++) {
    if (p.flags[i] & FLAG.TRIM) cut = true;
    if (p.flags[i] & FLAG.COMMANDS) continue;
    if (cut && last >= 0 && p.objects[i] !== last) out.add(last);
    last = p.objects[i];
    cut = false;
  }
  return out;
}

/** The word's signs far from their letter (the thread is `cut` before and after them), each with its pieces, and the rest of
 *  it; null: none. */
export function farSigns(word: readonly DesignObject[], cut: ReadonlySet<number>, endFree: (letter: number) => boolean = () => true): { rest: DesignObject[]; signs: DesignObject[][] } | null {
  const own = new Map<number, DesignObject[]>();
  for (const o of word) own.set(o.text!.letter!, [...(own.get(o.text!.letter!) ?? []), o]);
  const sign = new Set<DesignObject>();
  for (const objs of own.values()) if (isLetter(objs[0].text!.glyph ?? "")) signsOf(objs).forEach((k, i) => k && sign.add(objs[i]));
  const signs: DesignObject[][] = [], rest: DesignObject[] = [];
  let moved = false;
  for (let i = 0; i < word.length; ) {
    let end = i + 1;
    if (sign.has(word[i])) while (end < word.length && sign.has(word[end]) && word[end].text!.letter === word[i].text!.letter) end++;
    const part = word.slice(i, end), last = end === word.length;
    // the last of the word is at its end already: it goes with the others
    if (sign.has(word[i]) && rest.length && cut.has(i - 1) && (last || cut.has(end - 1))) {
      // a run the program sewed towards the sign goes with the cut it led to
      while (rest.length > 1 && isLetterLink(rest[rest.length - 1])) rest.pop();
      const { end, ...before } = linked([rest[rest.length - 1]], "join")[0];
      // it no longer goes to the sign: its end is the engine's to choose, but for the one the font or the user chose
      rest[rest.length - 1] = { ...before, ...(end && !endFree(before.text!.letter!) ? { end } : {}) } as DesignObject;
      signs.push(part);
      moved ||= !last;
    } else rest.push(...part);
    i = end;
  }
  return moved ? { rest, signs } : null;
}

const better = (now: Measure, was: Measure) => now.trims < was.trims && now.far <= was.far && now.jumps <= was.jumps && now.pieces <= was.pieces && now.fillPieces <= was.fillPieces;

/** The lettering `objs`, as it would be sewn, with the far signs of each word at its end; `objs` itself where there is nothing to move.
 *  `endFree`: the letters whose end nobody chose, the font or the user (withinReach). */
export async function signsLast(spec: TextSpec, objs: DesignObject[], ctx: TextPassContext, doc: StitchDocument, plan: Planner, asItIs: ReadonlySet<number>, endFree: (letter: number) => boolean): Promise<DesignObject[]> {
  const nova = (spec.nova ?? {}) as LetteringNova;
  if (nova.link || (nova.ends ?? "font") !== "font" || !ctx.letters || objs.some((o) => o.text?.letter === undefined || o.stopAfter || o.locked)) return objs;
  const words: { word: number; objs: DesignObject[] }[] = [];
  for (const o of objs) {
    const word = ctx.letters.get(o.text!.letter!)?.word ?? -1;
    if (words.at(-1)?.word === word) words.at(-1)!.objs.push(o);
    else words.push({ word, objs: [o] });
  }
  const free = (l: number) => !asItIs.has(l) && !nova.manual?.[l] && ctx.letters!.get(l)?.link === "join";
  const reach = (its: DesignObject[]) => withinReach(its, doc, plan, (l) => !asItIs.has(l), true, endFree);
  let any = false;
  const out = await Promise.all(
    words.map(async ({ objs: was }) => {
      if (!was.every((o) => free(o.text!.letter!)) || !was.some((o) => isLetter(o.text!.glyph ?? ""))) return was;
      if (!joinedWord(was)) return was;
      const far = farSigns(was, cutsOf(await plan({ ...doc, objects: asSaved(was) } as StitchDocument)), endFree);
      if (!far) return was;
      const before = await measure(doc, [was], plan);
      let best: { objs: DesignObject[]; m: Measure } | null = null;
      for (const signs of far.signs.length > 1 ? [far.signs, [...far.signs].reverse()] : [far.signs]) {
        // up to the limit sewn on, beyond it cut: as anywhere in a letter
        const its = await reach([...far.rest, ...signs.flatMap((s) => [...s.slice(0, -1), linked([s[s.length - 1]], "join")[0]])]);
        const m = await measure(doc, [its], plan);
        if (better(m, before) && (!best || m.trims < best.m.trims || (m.trims === best.m.trims && m.sight < best.m.sight))) best = { objs: its, m };
      }
      if (!best) return was;
      any = true;
      // to the next word as before
      const { trimAfter, link } = was[was.length - 1], { link: _l, ...end } = best.objs[best.objs.length - 1];
      void _l;
      return [...best.objs.slice(0, -1), { ...end, trimAfter, ...(link ? { link } : {}) } as DesignObject];
    }),
  );
  if (!any) return objs;
  const all = words.length > 1 ? await reach(out.flat()) : out.flat();
  return better(await measure(doc, [all], plan), await measure(doc, [objs], plan)) ? all : objs;
}
