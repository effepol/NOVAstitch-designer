// Module q (board B173–B176; rev 2798, human decision-maker): dots and accents are sewn starting from the letter's body.
// Sewn as a group of columns, a letter can begin in its sign when that is the nearest thing to the letter before: the thread
// goes straight to the dot, slanting in sight, and only then to the stem. Here, once the lettering is sewn and every other
// choice is made, such a letter goes into the body first, but where that puts a piece of thread more over the sewing (rev 2902).

import { objectBoundsCached } from "../../../lib/geometry";
import type { TextSpec } from "../../../lib/text";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import type { TextPassContext } from "../../core/textPasses";
import { satinRails } from "../../../lib/multicolorSatin";
import { isOver, limitOf } from "../../core/trattoScoperto";
import { drawnOf, fontUnderlay, letterEnds, lettersOf, refOf, sewLetter, tiesFree, withoutTravel, type LetteringNova, type PlacedLetter } from "../lettering";
import { distToRails, endsOf } from "../rtl";
import { fontEnds } from "./letters";
import { measure, type Planner } from "./measured";

const seen = (objs: DesignObject[]) => objs.filter((o) => o.visible !== false);

/** Does the thread go from the letter before straight to the letter's sign? Only as far as the machine sews (`reach`, mm):
 *  farther it is cut, and nothing shows. Over the letter before it does not show either: what is out of it counts. */
export function toSign(before: DesignObject[], letter: DesignObject[], reach: number): boolean {
  const last = seen(before).at(-1);
  const boxes = seen(letter).filter((o) => o.stitch.type === "satin").map((o) => objectBoundsCached(o)!);
  if (!last || last.trimAfter || boxes.length < 2) return false;
  const from = endsOf(last)?.[1], to = endsOf(seen(letter)[0])?.[0];
  if (!from || !to) return false;
  const bare = seen(before).reduce((m, o) => {
    const r = o.stitch.type === "satin" ? satinRails(o) : null;
    return r ? Math.min(m, distToRails(r, to)) : m;
  }, Math.hypot(to[0] - from[0], to[1] - from[1]));
  // the first column stands apart above all the others
  return !isOver(bare, reach) && boxes.slice(1).every((b) => b.y > boxes[0].y + boxes[0].h);
}

/** The letter sewn into its body before its sign, with, on each piece, how it is without (nova.letterPiece), as for a recipe:
 *  «Ottimizza» starts from the letter as it was. Null: a piece was parted, it can't be told. */
export function fromBody(l: PlacedLetter, e: { start: Vec2; end: Vec2 }, limit: number): DesignObject[] | null {
  const pieces = withoutTravel(l.objs);
  const out = tiesFree(l.drawn ? fontUnderlay(sewLetter(l.objs, e.start, e.end, endsOf, limit), l.drawn) : sewLetter(l.objs, e.start, e.end, endsOf, limit), true);
  const start = refOf(pieces, e.start), end = refOf(pieces, e.end);
  if (!start || !end || pieces.some((o) => !out.some((x) => x.id === o.id))) return null;
  return out.map((o) => {
    const piece = pieces.findIndex((x) => x.id === o.id);
    if (piece < 0) return o;
    const { link, trimAfter } = pieces[piece];
    const as = { piece, ...(start.piece === piece ? { start: start.t } : {}), ...(end.piece === piece ? { end: end.t } : {}), ...(link ? { link } : {}), ...(trimAfter ? { trimAfter: true } : {}) };
    return { ...o, nova: { ...o.nova, letterPiece: as } };
  });
}

/** `objects` as laid out, `objs` as sewn: the letters that go to their sign first, from their body. One with a recipe, a joint or
 *  its author's way stays, one with a start or an end chosen by the user, and one `asItIs`: of more colours (rev 2907). */
export async function fromBodyPass(spec: TextSpec, objects: DesignObject[], objs: DesignObject[], ctx: TextPassContext, doc: StitchDocument, plan: Planner, asItIs: (l: PlacedLetter) => boolean): Promise<DesignObject[]> {
  const nova = (spec.nova ?? {}) as LetteringNova;
  const laid = lettersOf(objects), now = lettersOf(objs)?.map((l) => l.objs);
  if (!laid || !now || laid.length !== now.length || (nova.ends ?? "font") !== "font") return objs;
  for (const l of laid) Object.assign(l, drawnOf(l, ctx.letters?.get(l.letter)));
  const limit = limitOf(doc);
  const word = laid.map((l) => ctx.letters?.get(l.letter)?.word ?? -1);
  let changed = false;
  for (let i = 1; i < laid.length; i++) {
    if (asItIs(laid[i]) || nova.manual?.[laid[i].letter] || now[i].some((o) => o.nova?.letterPiece || o.locked) || !toSign(now[i - 1], now[i], limit)) continue;
    Object.assign(laid[i], fontEnds(laid[i], ctx.letters?.get(laid[i].letter)));
    const e = letterEnds(laid, i, nova), own = e && fromBody(laid[i], e, limit);
    if (!own) continue;
    // what the lettering put after the letter stays, and its text
    const { link, trimAfter } = now[i].at(-1)!;
    const text = now[i][0].text;
    const other = own.map((o, k) => {
      const { minJump: _m, forceLock: _f, ...rest } = o;
      if (k < own.length - 1) return { ...rest, text } as DesignObject;
      const { link: _l, ...end } = rest;
      return { ...end, trimAfter, ...(link ? { link } : {}), text } as DesignObject;
    });
    const those = word.flatMap((w, k) => (w === word[i] ? [k] : []));
    const [was, is] = await Promise.all([now[i], other].map((x) => measure(doc, those.map((k) => (k === i ? x : now[k])), plan)));
    // from the body always (rev 2798), but for a stretch over the limit or a piece more over the sewing (rev 1978, 2902)
    if (is.far > was.far || is.pieces > was.pieces || is.fillPieces > was.fillPieces) continue;
    now[i] = other;
    changed = true;
  }
  return changed ? now.flat() : objs;
}
