// Module q (B64, B67, rev 2542): in a lettering, recipes only where they do no harm, by the engine's own measure of every
// word, at every change: never a trim or a jump more than without them; thread in sight never more, unless a trim is
// saved, and then 3 mm more for each at most (B135); no new piece over the sewing. Where a word breaks a rule, the recipe goes from the
// letter that breaks it, else from the whole word.
// Never a trim more than the font as it is sewn today either, nor, with as many, more thread in sight (B76, B85): such a
// word is sewn as today, when the font's file says how (todayWord.ts).
//
// Nothing is put in the design before it is measured: this runs inside the layout, which the design waits for. The answer
// depends on the design only: each word is measured by itself, where it stands, and an answer kept from before is the one
// the engine would give again.

import type { TextPassContext } from "../../core/textPasses";
import type { TextSpec } from "../../../lib/text";
import { useStore } from "../../../store";
import { FLAG, type DesignObject, type PlanData, type StitchDocument } from "../../../types";
import { asSaved } from "../../optimizer/comeSalvato";
import { drawnLines, overMaxOf } from "../../optimizer/doc";
import { netSide } from "../../optimizer/maiPeggio";
import { measurePlan } from "../../optimizer/planMeasure";
import { limitOf } from "../../core/trattoScoperto";
import { appEngine } from "../engine";
import type { LetterPlace } from "../../../lib/textLayout";
import { fontLinked, letteringPass, lettersOf, ownedElsewhere, type LetteringNova, type PlacedLetter } from "../lettering";
import { fontEnds, marked, recipesOf } from "./letters";
import { todaysLetter } from "./todayWord";

/** Thread in sight a word may gain for each trim saved (mm; decision, rev 2526, B135). */
const MORE_THREAD = 3;
/** Less than this is the same thread (mm): the plan's points are single precision. */
const SAME = 0.01;

export type Planner = (doc: StitchDocument) => Promise<PlanData>;

interface Joint {
  cut: boolean;
  way: number;
}
export interface Measure {
  trims: number;
  jumps: number;
  sight: number;
  // NOVAstitch (module 0, B152)
  /** The stretches in sight over the design's «Cucitura dritta fino a» (core/trattoScoperto.ts). */
  far: number;
  /** The longest stretch in sight, and all the thread over the sewing, allowed or not (mm). */
  longest: number;
  over: number;
  /** Pieces over the sewing, too long to be allowed: how many, their length (mm); the same over another colour's fill. */
  pieces: number;
  piecesLen: number;
  fillPieces: number;
  fillPiecesLen: number;
  /** From each letter to the next. */
  joints: Joint[];
}

// what was measured, by its fingerprint
const known = new Map<string, Promise<Measure>>();
const KNOWN_MAX = 5000;
let asked = 0;
/** How many words the engine measured so far (not the ones known): for the tests and the times. */
export const measuredCount = () => asked;
export const forgetMeasures = () => known.clear();

/** The letters as a design of their own, where they stand (on a tie the engine's plan changes with the place), with ids
 *  and texts that do not depend on the rest of the lettering. */
function alone(letters: DesignObject[][]): DesignObject[] {
  let n = 0;
  // with the decimals the file keeps, as the lettering is sewn (lib/text.ts): on a column as long as a whole number of rows, a
  // millionth of a millimetre is a row more, and the thread leaves from the other side (board B198)
  return letters.flatMap((objs, letter) =>
    asSaved(objs).map((o) => {
      const { nova: _n, group: _g, ...rest } = o;
      void _n, void _g;
      return { ...rest, id: `w${n++}`, name: "", text: { group: "word", letter, glyph: "" } } as unknown as DesignObject;
    }),
  );
}

async function fingerprint(text: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function measure(doc: StitchDocument, letters: DesignObject[][], plan: Planner): Promise<Measure> {
  const objects = alone(letters);
  // only what the engine and the measure read: renaming the design changes nothing
  const word: StitchDocument = { version: doc.version, name: "", threads: doc.threads, hoop: doc.hoop, fabric: doc.fabric, machine: doc.machine, options: doc.options, objects };
  const limits = { overMax: overMaxOf(doc), sewThrough: limitOf(doc) };
  const key = await fingerprint(JSON.stringify([word, limits]));
  const have = known.get(key);
  if (have) return have;
  if (known.size >= KNOWN_MAX) known.delete(known.keys().next().value!);
  const answer = (async () => {
    asked++;
    const p = await plan(word);
    const m = measurePlan(objects, p, { ...limits, drawn: drawnLines(word) });
    const n = netSide(m);
    const joints: Joint[] = letters.slice(1).map(() => ({ cut: false, way: 0 }));
    let last = -1;
    let cut = false;
    for (let i = 0; i < p.flags.length; i++) {
      if (p.flags[i] & FLAG.TRIM) cut = true;
      const o = objects[p.objects[i]];
      if (!o || p.flags[i] & FLAG.COMMANDS) continue;
      const letter = o.text!.letter!;
      if (last >= 0) {
        const from = objects[p.objects[last]].text!.letter!;
        if (letter === from + 1) joints[from] = { cut, way: Math.hypot(p.coords[2 * i] - p.coords[2 * last], p.coords[2 * i + 1] - p.coords[2 * last + 1]) };
      }
      last = i;
      cut = false;
    }
    return { trims: n.trims, jumps: n.jumps, sight: n.sight, far: m.longStretches.length, longest: m.longestSight, over: n.piecesLen + n.overOk + (n.fillPiecesLen ?? 0), pieces: n.pieces, piecesLen: n.piecesLen, fillPieces: n.fillPieces ?? 0, fillPiecesLen: n.fillPiecesLen ?? 0, joints };
  })();
  known.set(key, answer);
  // a failure is not an answer
  answer.catch(() => known.delete(key));
  return answer;
}

/** The rules. First (human decision-maker, rev 2896, 2898): no stretch over «Cucitura dritta fino a» more than `was`
 *  has, and to have fewer a trim more is right. No piece over the sewing longer than the design allows more than `was` has: how many, not
 *  how long all together (rev 2988). Then (B64, B67) `now` with recipes, `was` without. `dots`: the thread to the dots
 *  and the accents and back, that does not count against a trim saved (rev 2798). */
export const allowed = (now: Omit<Measure, "joints" | "longest" | "over">, was: Omit<Measure, "joints" | "longest" | "over">, dots = 0): boolean =>
  now.far <= was.far &&
  now.jumps <= was.jumps &&
  now.pieces <= was.pieces &&
  now.fillPieces <= was.fillPieces &&
  (now.far < was.far || (now.trims <= was.trims && now.sight <= was.sight + (was.trims > now.trims ? (was.trims - now.trims) * MORE_THREAD + dots : 0) + SAME));

/**
 * Which recipes stay (`use`, changed in place): `plain` and `recipe` are the letters sewn without and with, `word` each
 * letter's word. The words first, then the way from each word to the next, until nothing changes.
 */
export async function keepGood(doc: StitchDocument, plain: DesignObject[][], recipe: DesignObject[][], word: number[], use: boolean[], plan: Planner): Promise<void> {
  const units: number[][] = [];
  word.forEach((w, i) => (i && word[i - 1] === w ? units[units.length - 1].push(i) : units.push([i])));
  const words = units.length;
  for (let k = 1; k < words; k++) units.push([units[k - 1][units[k - 1].length - 1], units[k][0]]);
  const sewn = (unit: number[], on: boolean[]) => unit.map((i) => (on[i] ? recipe[i] : plain[i]));
  const settle = async (unit: number[]): Promise<boolean> => {
    if (!unit.some((i) => use[i])) return false;
    const was = await measure(doc, sewn(unit, []), plan);
    let changed = false;
    for (;;) {
      if (!unit.some((i) => use[i])) return changed;
      const now = await measure(doc, sewn(unit, use), plan);
      if (allowed(now, was)) return changed;
      changed = true;
      // the letters at the joint that got worst: a trim more, or the most thread; one of the two is enough, when it is
      const worse = now.joints.map((j, k) => ({ k, d: j.cut ? (was.joints[k].cut ? 0 : 1000) : j.way - (was.joints[k].cut ? 0 : was.joints[k].way) })).filter((j) => j.d > SAME && (use[unit[j.k]] || use[unit[j.k + 1]]));
      if (!worse.length) {
        for (const i of unit) use[i] = false;
        return true;
      }
      const { k } = worse.reduce((a, b) => (b.d > a.d ? b : a));
      const pair = [unit[k], unit[k + 1]].filter((i) => use[i]);
      let done = false;
      if (pair.length > 1)
        for (const i of pair) {
          const less = use.map((u, x) => u && x !== i);
          if (allowed(await measure(doc, sewn(unit, less), plan), was)) {
            use[i] = false;
            done = true;
            break;
          }
        }
      if (!done) for (const i of pair) use[i] = false;
    }
  };
  // a recipe is only ever taken away, so it ends
  for (let again = true; again; ) {
    again = false;
    const changed = await Promise.all(units.slice(0, words).map(settle));
    for (const u of units.slice(words)) if (await settle(u)) again = true;
    void changed;
  }
}

/** Is `today` better than `now`? Fewer stretches over the limit; then fewer trims; with as many, less thread in sight, no jump more and no piece more
 *  over the sewing longer than the design allows (B76, B85): how many, not how long all together (rev 2988). Those left are cut after (dotCuts.ts). */
export const better = (today: Pick<Measure, "far" | "trims" | "jumps" | "sight" | "pieces" | "fillPieces">, now: typeof today): boolean =>
  today.far < now.far ||
  (today.far === now.far && today.trims < now.trims) ||
  (today.far === now.far && today.trims === now.trims && today.jumps <= now.jumps && today.pieces <= now.pieces && today.fillPieces <= now.fillPieces && today.sight < now.sight - SAME);

/** Nothing could be `better`: one trim, at its end, and no thread in sight. */
export const perfect = (m: Pick<Measure, "trims" | "jumps" | "sight">): boolean => m.trims <= 1 && m.jumps === 0 && m.sight <= SAME;

/** For each letter: as chosen (`now`), or its whole word as the font sews it today (`today`) where that is better. Not before
 *  asking the word with all its recipes (`whole`): some may have gone against the word without any, and the whole be no worse
 *  than today's in anything (board B278). */
async function betterToday(doc: StitchDocument, now: DesignObject[][], today: DesignObject[][], whole: DesignObject[][], word: number[], plan: Planner): Promise<DesignObject[][]> {
  const out = [...now];
  await Promise.all(
    [...new Set(word)].map(async (w) => {
      const letters = word.flatMap((x, i) => (x === w ? [i] : []));
      const [a, b] = await Promise.all([measure(doc, letters.map((i) => now[i]), plan), measure(doc, letters.map((i) => today[i]), plan)]);
      if (!better(b, a)) return;
      const c = await measure(doc, letters.map((i) => whole[i]), plan);
      for (const i of letters) out[i] = allowed(c, b) ? whole[i] : today[i];
    }),
  );
  return out;
}

/** `now`, with the words the engine finds better in `other`: never a trim, a jump or a thread more, as for the recipes
 *  (allowed); and never at the cost of the way from one word to the next. `order`: the letters of `other` as they are sewn;
 *  `dots`: for each, the thread to its dot and back. The answer is in sewing order. */
export async function betterWords(doc: StitchDocument, now: DesignObject[][], other: DesignObject[][], word: number[], plan: Planner, order: number[] = word.map((_, i) => i), dots: number[] = []): Promise<DesignObject[][]> {
  const words = [...new Set(word)].map((w) => word.flatMap((x, i) => (x === w ? [i] : [])));
  const sewn = [...new Set(word)].map((w) => order.filter((i) => word[i] === w));
  const take = await Promise.all(
    words.map(async (letters, k) => {
      const [was, is] = await Promise.all([measure(doc, letters.map((i) => now[i]), plan), measure(doc, sewn[k].map((i) => other[i]), plan)]);
      return allowed(is, was, letters.reduce((mm, i) => mm + (dots[i] ?? 0), 0)) && better(is, was);
    }),
  );
  // a word is only ever given back, so it ends
  for (let again = true; again; ) {
    again = false;
    for (let k = 1; k < words.length; k++) {
      if (!take[k - 1] && !take[k]) continue;
      const [a, b] = [words[k - 1][words[k - 1].length - 1], words[k][0]];
      const [was, is] = await Promise.all([measure(doc, [now[a], now[b]], plan), measure(doc, [take[k - 1] ? other[sewn[k - 1].at(-1)!] : now[a], take[k] ? other[sewn[k][0]] : now[b]], plan)]);
      if (allowed(is, was)) continue;
      take[k - 1] = take[k] = false;
      again = true;
    }
  }
  return words.flatMap((letters, k) => (take[k] ? sewn[k].map((i) => other[i]) : letters.map((i) => now[i])));
}

/** The letters as the font sews them today, by the lettering's rules; null where the file does not say it. */
function asToday(spec: TextSpec, letters: PlacedLetter[], places: ReadonlyMap<number, LetterPlace>, before: DesignObject[] | undefined, design: StitchDocument | undefined): (DesignObject[] | null)[] {
  const nova = spec.nova as LetteringNova | undefined;
  const manual = nova?.manual;
  const today = letters.map((l) => (manual?.[l.letter] ? null : todaysLetter(l, places.get(l.letter))));
  if (!today.some(Boolean)) return today;
  const sewn = lettersOf(letteringPass(spec, letters.flatMap((l, i) => today[i] ?? l.objs), before, design).objs)!;
  return letters.map((l, i) => {
    const at = places.get(l.letter)!;
    return today[i] && marked(nova?.link ? sewn[i].objs : fontLinked(sewn[i].objs, at, sewn[i + 1]?.objs, design), l, at);
  });
}

/** The lettering as the program makes it: `letteringPass`, and with a font that has recipes, those the measure allows. */
export async function measuredPass(spec: TextSpec, objects: DesignObject[], ctx: TextPassContext, planner?: Planner): Promise<DesignObject[]> {
  const before = ctx.before as DesignObject[] | undefined;
  const design = ctx.doc as StitchDocument | undefined;
  const plain = letteringPass(spec, objects, before, design, ctx.letters);
  const places = ctx.letters;
  const letters = lettersOf(objects);
  if (!places || !letters || ![...places.values()].some((p) => p.glyph.route) || ownedElsewhere(spec, design)) return plain.objs;
  for (const l of letters) Object.assign(l, fontEnds(l, places.get(l.letter)));
  const recipes = recipesOf(letters, (plain.spec.nova ?? {}) as LetteringNova, places);
  if (!recipes) return plain.objs;
  const doc = design ?? useStore.getState().doc;
  const a = lettersOf(plain.objs)!.map((l) => l.objs);
  // not after the next line: the last pass is the one whose letters are kept for the starts and ends by hand (keepBase)
  // a letter whose file says nothing of today is sewn today as it is clean
  const today = asToday(plain.spec, letters, places, before, design).map((objs, i) => objs ?? a[i]);
  const b = lettersOf(letteringPass(spec, objects, before, design, places, recipes).objs)!.map((l) => l.objs);
  const use = recipes.map(Boolean);
  try {
    const plan = planner ?? (await appEngine()).plan;
    const word = letters.map((l) => places.get(l.letter)?.word ?? -1);
    await keepGood(doc, a, b, word, use, plan);
    const now = use.map((u, i) => (u ? b[i] : a[i]));
    return (await betterToday(doc, now, today, b, word, plan)).flat();
  } catch (e) {
    // no measure, no recipes
    console.warn("nova: the lettering's words could not be measured; its letters are sewn without the font's recipes", e);
    return plain.objs;
  }
}
