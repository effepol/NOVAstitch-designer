// NOVAstitch (module 0, board B152, rev 2597): in a lettering, each letter sewn as its font has it (the author's order,
// way and repeats) where that is no worse than the letter sewn «a rami» (lettering.ts, sewLetter), by the engine's own
// measure: trims, jumps, thread in sight, its longest stretch, thread over the sewing. As good: the author's.
//
// - Letter by letter, each measured alone at its place's origin, so the choice depends on the letter only and one already
//   known is not measured again. Then every word with an author's letter, where it stands: worse than before, the whole
//   word is left as it was.
// - Not a font with recipes (recipe/measured.ts), nor a letter with its start or end moved by hand, or set by the font; nor
//   the rules «near» and «far», a lettering module r orders, one with a locked object.
// - Only when a lettering is laid out (typed or changed): a design opened keeps the objects it was saved with.

import type { TextPassContext } from "../core/textPasses";
import type { TextSpec } from "../../lib/text";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { appEngine } from "./engine";
import { letteringPass, lettersOf, moved, ownedElsewhere, type LetteringNova } from "./lettering";
import { comesBack } from "../core/lineEnds";
import { realEndsOf } from "./rtl";
import { measure, measuredPass, type Measure, type Planner } from "./recipe/measured";

/** Less than this is the same thread (mm). */
const SAME = 0.01;

/** Letterings laid out only for their letters (letteringBase.ts): not measured. */
export const basesOnly = new WeakSet<object>();

/** Nothing worse in `now` than in `was`. */
export const noWorse = (now: Omit<Measure, "joints">, was: Omit<Measure, "joints">): boolean =>
  now.trims <= was.trims &&
  now.jumps <= was.jumps &&
  now.sight <= was.sight + SAME &&
  now.longest <= was.longest + SAME &&
  now.over <= was.over + SAME &&
  now.pieces <= was.pieces &&
  now.piecesLen <= was.piecesLen + SAME &&
  now.fillPieces <= was.fillPieces &&
  now.fillPiecesLen <= was.fillPiecesLen + SAME;

const r4 = (v: number) => Math.round(v * 1e4) / 1e4 + 0;
/** The letter at the origin, to a ten-thousandth of a millimetre: the same wherever it stands. */
function atOrigin(objs: DesignObject[], [x, y]: Vec2): DesignObject[] {
  return objs.map((o) => JSON.parse(JSON.stringify(moved(o, [-x, -y]), (_k, v) => (typeof v === "number" ? r4(v) : v))) as DesignObject);
}

/** The lettering as the program makes it: a font with recipes by them (measuredPass), any other as said above. */
export async function authorsPass(spec: TextSpec, objects: DesignObject[], ctx: TextPassContext, planner?: Planner): Promise<DesignObject[]> {
  if ([...(ctx.letters?.values() ?? [])].some((p) => p.glyph.route)) return measuredPass(spec, objects, ctx, planner);
  const before = ctx.before as DesignObject[] | undefined;
  const design = ctx.doc as StitchDocument | undefined;
  const plain = letteringPass(spec, objects, before, design, ctx.letters);
  const nova = (plain.spec.nova ?? {}) as LetteringNova;
  const letters = lettersOf(objects);
  if (!letters || basesOnly.has(spec) || (nova.ends ?? "font") !== "font" || before?.some((o) => o.locked) || ownedElsewhere(spec, design)) return plain.objs;
  const today = lettersOf(plain.objs)!.map((l) => l.objs);
  const free = letters.map((l) => {
    const at = ctx.letters?.get(l.letter)?.glyph;
    return !nova.manual?.[l.letter] && !at?.start && !at?.end;
  });
  const sewn = (recipes?: (DesignObject[] | null)[]) => lettersOf(letteringPass(spec, objects, before, design, ctx.letters, recipes, realEndsOf).objs)!.map((l) => l.objs);
  const author = sewn(letters.map((l, i) => (free[i] ? l.objs : null)));
  // in the order of preference: the author's; as before, but knowing where a line sewn there and back ends
  const ways = [author, ...(objects.some(comesBack) ? [sewn()] : [])];
  const same = (a: DesignObject[], b: DesignObject[]) => JSON.stringify(a) === JSON.stringify(b);
  // a letter sewn as the font has it already: nothing to ask
  const ask = letters.map((_, i) => free[i] && !same(author[i], today[i]));
  if (!ask.some(Boolean)) return plain.objs;
  const doc = design ?? useStore.getState().doc;
  try {
    const plan = planner ?? (await appEngine()).plan;
    const chosen = await Promise.all(
      letters.map(async (l, i) => {
        if (!ask[i]) return today[i];
        const at = l.objs.flatMap((o) => o.paths.flatMap((sp) => sp.nodes))[0]?.p ?? [0, 0];
        const alone = (objs: DesignObject[]) => measure(doc, [atOrigin(objs, at)], plan);
        const was = await alone(today[i]);
        for (const way of ways) if (!same(way[i], today[i]) && noWorse(await alone(way[i]), was)) return way[i];
        return today[i];
      }),
    );
    const word = letters.map((l) => ctx.letters?.get(l.letter)?.word ?? -1);
    const out = [...chosen];
    await Promise.all(
      [...new Set(word)].map(async (w) => {
        const those = word.flatMap((x, i) => (x === w ? [i] : []));
        if (!those.some((i) => chosen[i] !== today[i])) return;
        const [now, was] = await Promise.all([chosen, today].map((x) => measure(doc, those.map((i) => x[i]), plan)));
        if (!noWorse(now, was)) for (const i of those) out[i] = today[i];
      }),
    );
    return out.flat();
  } catch (e) {
    console.warn("nova: the lettering's letters could not be measured; they are sewn without the font's own way", e);
    return plain.objs;
  }
}
