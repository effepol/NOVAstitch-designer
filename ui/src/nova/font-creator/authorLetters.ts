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

import { fromBodyPass } from "./recipe/fromBody";
import { lettersAsBefore, lettersNotJoined, type TextPassContext } from "../core/textPasses";
import { loadFont } from "../../lib/fonts";
import type { TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { appEngine } from "./engine";
import { isLetterLink, letteringPass, lettersOf, moved, ownedElsewhere, travelRuns, type LetteringNova, type PlacedLetter } from "./lettering";
import { comesBack } from "../core/lineEnds";
import { hasSign, lettersTooFar, withinReach } from "./dotCuts";
import { realEndsOf } from "./rtl";
import { signsLast } from "./signsLast";
import { joinedPass } from "./recipe/joined";
import { marked } from "./recipe/letters";
import { withoutRecipe } from "./recipe/without";
import { measure, measuredPass, type Measure, type Planner } from "./recipe/measured";

/** Less than this is the same thread (mm). */
const SAME = 0.01;

/** Nothing worse in `now` than in `was`. First the thread in sight over the design's limit (human decision-maker, rev 2898): to
 *  have less of it, a trim more is right; then the trims and the rest. */
export const noWorse = (now: Omit<Measure, "joints" | "longest">, was: Omit<Measure, "joints" | "longest">): boolean =>
  now.far <= was.far &&
  (now.far < was.far || (now.trims <= was.trims && now.sight <= was.sight + SAME)) &&
  now.jumps <= was.jumps &&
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

/** A letter its font gives more than one colour (rev 2602 and B155): sewn as before, never compared. By the font's colours,
 *  not the threads chosen: the same lettering whatever its palette. */
export const manyColours = (objs: readonly DesignObject[]): boolean => new Set(objs.map((o) => o.text?.colorIndex ?? o.thread)).size > 1;

/** The lettering as the program makes it: its letters as below, then each word where they meet best (recipe/joined.ts, module
 *  q, B124). What can't be worked out or measured leaves them as they are. */
export async function authorsPass(spec: TextSpec, objects: DesignObject[], ctx: TextPassContext, planner?: Planner): Promise<DesignObject[]> {
  const objs = await lettersPass(spec, objects, ctx, planner);
  if (lettersAsBefore.has(spec)) return objs;
  const design = ctx.doc as StitchDocument | undefined;
  const doc = design ?? useStore.getState().doc;
  let met = objs;
  if (!lettersNotJoined.has(spec))
    try {
      met = await joinedPass(spec, objects, objs, ctx, doc, planner ?? (await appEngine()).plan);
    } catch (e) {
      console.warn("nova: where the letters meet could not be worked out; they are sewn as they were", e);
    }
  // module 0 (B249–B253): no thread in sight in a letter longer than the design sews straight, and the dots and accents sewn
  // up to there. As they are: a letter of more colours, sewn as its font has it (human decision-maker, rev 2443, 2602, 2907),
  // and a lettering the user locked or retouched
  if (ctx.before?.some((o) => o.locked) || ownedElsewhere(spec, design)) return met;
  // module q (B173–B192): the dots and accents from the letter's body, before the limit above has the last word
  if (!lettersNotJoined.has(spec))
    try {
      met = await fromBodyPass(spec, objects, met, ctx, doc, planner ?? (await appEngine()).plan, (l) => manyColours(l.objs));
    } catch (e) {
      console.warn("nova: the way to the dots could not be worked out; they are sewn as they were", e);
    }
  try {
    const nova = (spec.nova ?? {}) as LetteringNova;
    const colours = new Set((lettersOf(met) ?? []).filter((l) => manyColours(l.objs)).map((l) => l.letter));
    const plan = planner ?? (await appEngine()).plan;
    const endFree = (l: number) => (nova.ends ?? "font") === "font" && !nova.manual?.[l] && !ctx.letters?.get(l)?.glyph.end;
    const reached = await withinReach(met, doc, plan, (l) => !colours.has(l), !nova.link, endFree, !lettersNotJoined.has(spec));
    // NOVAstitch (module q, 29/12, Architect, B213): the far dots and accents of a joined script at the end of their word
    return lettersNotJoined.has(spec) ? reached : await signsLast(spec, reached, ctx, doc, plan, colours, endFree);
  } catch (e) {
    console.warn("nova: the thread inside the letters could not be looked at; it stays", e);
    return met;
  }
}

/** The letters of the lettering: a font with recipes by them (measuredPass), any other as said above. */
async function lettersPass(spec: TextSpec, objects: DesignObject[], ctx: TextPassContext, planner?: Planner): Promise<DesignObject[]> {
  if ([...(ctx.letters?.values() ?? [])].some((p) => p.glyph.route)) return measuredPass(spec, objects, ctx, planner);
  const before = ctx.before as DesignObject[] | undefined;
  const design = ctx.doc as StitchDocument | undefined;
  const plain = letteringPass(spec, objects, before, design, ctx.letters);
  const nova = (plain.spec.nova ?? {}) as LetteringNova;
  const letters = lettersOf(objects);
  if (!letters || lettersAsBefore.has(spec) || (nova.ends ?? "font") !== "font" || before?.some((o) => o.locked) || ownedElsewhere(spec, design)) return plain.objs;
  const today = lettersOf(plain.objs)!.map((l) => l.objs);
  const free = letters.map((l) => {
    const at = ctx.letters?.get(l.letter)?.glyph;
    return !nova.manual?.[l.letter] && !at?.start && !at?.end && !manyColours(l.objs);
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
    // module 0 (B228 point 4, B249): the font's way where the program's leaves a thread too long in sight and the font's does not
    const far = await lettersTooFar(today.flat(), doc, plan);
    const kept = new Set<number>();
    const chosen = await Promise.all(
      letters.map(async (l, i) => {
        if (!ask[i]) return today[i];
        const at = l.objs.flatMap((o) => o.paths.flatMap((sp) => sp.nodes))[0]?.p ?? [0, 0];
        const alone = (objs: DesignObject[]) => measure(doc, [atOrigin(objs, at)], plan);
        const was = await alone(today[i]);
        if (far.has(l.letter) && !same(author[i], today[i]) && !(await lettersTooFar(author[i], doc, plan)).size) {
          const now = await alone(author[i]);
          // never for more thread over the sewing (rev 1978)
          if (now.pieces <= was.pieces && now.piecesLen <= was.piecesLen + SAME) {
            kept.add(i);
            return told(author[i], l, ctx.letters?.get(l.letter));
          }
        }
        // module q (B201, rev 1978, 2923): a letter with an accent or a dot that no way of the program sews without a piece too
        // long over the sewing: as the font has it, when that has none. Its thread to the sign is sewn or cut after (dotCuts.ts)
        if (was.pieces && hasSign(l.objs[0].text?.glyph ?? "") && !(await alone(author[i])).pieces) {
          kept.add(i);
          return told(author[i], l, ctx.letters?.get(l.letter));
        }
        for (const way of ways) if (!same(way[i], today[i]) && noWorse(await alone(way[i]), was)) return told(way[i], l, ctx.letters?.get(l.letter));
        return today[i];
      }),
    );
    const word = letters.map((l) => ctx.letters?.get(l.letter)?.word ?? -1);
    const out = [...chosen];
    await Promise.all(
      [...new Set(word)].map(async (w) => {
        const those = word.flatMap((x, i) => (x === w ? [i] : []));
        if (!those.some((i) => chosen[i] !== today[i] && !kept.has(i))) return;
        const [now, was] = await Promise.all([chosen, today.map((x, i) => (kept.has(i) ? chosen[i] : x))].map((x) => measure(doc, those.map((i) => x[i]), plan)));
        if (!noWorse(now, was)) for (const i of those) if (!kept.has(i)) out[i] = today[i];
      }),
    );
    return out.flat();
  } catch (e) {
    console.warn("nova: the lettering's letters could not be measured; they are sewn without the font's own way", e);
    return plain.objs;
  }
}

/** The letter with, on each piece, how it is without what the pass did to it, as for a recipe (nova.letterPiece): the path
 *  optimizer has the letter as sewn before among its candidates again (B156: starting from the author's alone, its route
 *  came out worse). A letter whose pieces are no longer the font's, one for one (a column cut in two), says nothing. */
function told(objs: DesignObject[], l: PlacedLetter, at: LetterPlace | undefined): DesignObject[] {
  if (!at?.asFont) return objs;
  const ids = new Set(l.objs.map((o) => o.id));
  return objs.filter((o) => ids.has(o.id)).length === ids.size && objs.every((o) => ids.has(o.id) || isLetterLink(o)) ? marked(objs, l, at) : objs;
}

/** How far apart two nodes may be and still be the same one (mm). */
const HERE = 0.01;
function samePaths(a: DesignObject, b: DesignObject): boolean {
  if (a.stitch.type !== b.stitch.type || a.paths.length !== b.paths.length) return false;
  return a.paths.every((sp, k) => {
    const to = b.paths[k];
    return sp.closed === to.closed && sp.nodes.length === to.nodes.length && sp.nodes.every(({ p }, i) => Math.hypot(p[0] - to.nodes[i].p[0], p[1] - to.nodes[i].p[1]) <= HERE);
  });
}

/**
 * For the path optimizer: the letters of a lettering of the design as their font's author made them, by number
 * (text.letter), where they stand now. In the font's order; each piece is the design's own object (id, stitch, settings),
 * with the start, end, way, link and trim the font gives it. A column that was cut in two (…-a, …-b) is whole again, with
 * the id it had; the font's travel runs that were left out come back, with new ids; the runs added in the letter are gone.
 * A letter that can't be told (a piece reshaped, deleted or added) is not in the answer; null: not an embroidery font's.
 */
export async function authorsLetters(design: StitchDocument, group: string): Promise<Map<number, DesignObject[]> | null> {
  // NOVAstitch (module q, data, Architect, B137): a letter sewn in stretches of its columns is the font's letter whole
  const doc = withoutRecipe(design);
  const now = lettersOf(doc.objects.filter((o) => o.text?.group === group));
  if (!now) return null;
  const { letter: _l, glyph: _g, role: _r, colorIndex: _c, ...spec } = now[0].objs[0].text!;
  void _l, void _g, void _r, void _c;
  const font = await loadFont(spec.font);
  const laid = lettersOf(await layoutText(spec as TextSpec, font));
  if (!laid) return null;
  const out = new Map<number, DesignObject[]>();
  for (const { letter, objs } of laid) {
    const left = new Set(now.find((l) => l.letter === letter)?.objs.filter((o) => !isLetterLink(o)));
    if (!left.size) continue;
    const text = [...left][0].text;
    const travel = new Set(travelRuns(objs).map((t) => t.id));
    const letterObjs = objs.map((r): DesignObject | null => {
      const { start: _s, end: _e, link: _k, trimAfter: _t, ...mine } = [...left].find((o) => samePaths(o, r)) ?? ({} as Partial<DesignObject>);
      void _s, void _e, void _k, void _t;
      const as = { ...(r.start ? { start: r.start } : {}), ...(r.end ? { end: r.end } : {}), ...(r.link ? { link: r.link } : {}), trimAfter: r.trimAfter };
      const way = (st: DesignObject["stitch"]) => {
        const { reverse: _w, ...rest } = st as DesignObject["stitch"] & { reverse?: boolean };
        void _w;
        const given = (r.stitch as { reverse?: boolean }).reverse;
        return { ...rest, ...(given === undefined ? {} : { reverse: given }) } as DesignObject["stitch"];
      };
      if (mine.id) {
        for (const o of left) if (o.id === mine.id) left.delete(o);
        return { ...mine, ...as, stitch: way(mine.stitch!) } as DesignObject;
      }
      // cut in two where the letter ends: from the first rail's first node to the second part's last
      const first = [...left].find((o) => o.id.endsWith("-a") && [...left].some((x) => x.id === `${o.id.slice(0, -2)}-b`) && r.stitch.type === "satin" && inside(o, r));
      const second = first && [...left].find((x) => x.id === `${first.id.slice(0, -2)}-b`);
      if (first && second) {
        left.delete(first);
        left.delete(second);
        const { start: _s2, end: _e2, link: _k2, ...rest } = first;
        void _s2, void _e2, void _k2;
        return { ...rest, ...as, id: first.id.slice(0, -2), paths: r.paths, stitch: way(first.stitch) } as DesignObject;
      }
      if (!travel.has(r.id)) return null;
      const { minJump: _m, forceLock: _f, ...rest } = r;
      void _m, void _f;
      return { ...rest, text } as DesignObject;
    });
    if (!left.size && letterObjs.every(Boolean)) out.set(letter, letterObjs as DesignObject[]);
  }
  return out;
}

/** Whether the part of a column stands on the column: the box of its nodes in the other's. */
function inside(part: DesignObject, whole: DesignObject): boolean {
  const box = (o: DesignObject) => {
    const ps = o.paths.flatMap((sp) => sp.nodes.flatMap((n) => [n.p, n.i ?? n.p, n.o ?? n.p]));
    return [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))];
  };
  const [a, b] = [box(part), box(whole)];
  return a[0] >= b[0] - 0.1 && a[1] >= b[1] - 0.1 && a[2] <= b[2] + 0.1 && a[3] <= b[3] + 0.1;
}
