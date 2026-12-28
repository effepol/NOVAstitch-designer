// Module q (B55): a letter sewn by its recipe: each piece from the step's start to its end, the steps' lines as running
// stitches between them. A divided column (B112) is as many objects as its stretches, each with the whole column and its
// `span`, as «Ottimizza» writes them. The result is ordinary objects of a design. The runs take
// the name the lettering's own links have (-ltrN: isLetterLink), so «Ottimizza» takes them away and starts
// again from the clean letter.

import type { DesignObject, Vec2 } from "../../../types";
import { passageStitch } from "../../optimizer/postman";
import { canDivide, pairsAt, stepsByObject } from "./divided";
import type { RouteStep } from "./types";

/** How much larger than the font's the letter is, by where its points fall. */
function sizeOf(place: (p: Vec2) => Vec2): number {
  const [o, x, y] = [place([0, 0]), place([1, 0]), place([0, 1])];
  return Math.sqrt(Math.abs((x[0] - o[0]) * (y[1] - o[1]) - (x[1] - o[1]) * (y[0] - o[0])));
}

/**
 * The pieces in the recipe's order, with its links. `idOf`: the id a piece has here (in a lettering, not the
 * font's); `place`: where a point of the letter falls (scale, arc, path). Null when a step names a piece that is
 * not here, a piece has no step, or a step asks what is not done here (a stretch of what can't be divided, another link, a
 * line of one point): the recipe is ignored as a whole, never in part (SPEC §16). That the stretches cover their column is
 * looked at before, on the letter as the font has it (spansFit).
 */
export function applyRecipe(
  objects: readonly DesignObject[],
  steps: readonly RouteStep[],
  idOf: (object: string) => string = (id) => id,
  place: (p: Vec2) => Vec2 = (p) => p,
): DesignObject[] | null {
  // a font allows the ties only where its own order starts and ends the letter: in the recipe's order those places are
  // elsewhere, and the thread could start or end with none (B177). Left to the program; a letter with none at all keeps none
  const free = objects.some((o) => o.ties !== "none");
  const own = (o: DesignObject): DesignObject => (free && o.ties ? { ...o, ties: "both" } : o);
  const pieces = new Map(objects.map((o) => [o.id, own(o)]));
  const by = stepsByObject(steps);
  if (!by) return null;
  const size = steps.some((s) => s.span) ? sizeOf(place) : 1;
  /** How many steps each piece had so far. */
  const seen = new Map<string, number>();
  const out: DesignObject[] = [];
  const stitch = passageStitch([]);
  for (const s of steps) {
    const o = pieces.get(idOf(s.object));
    if (!o || (s.span && !canDivide(o))) return null;
    if (s.via?.length === 1 || (s.link !== undefined && s.link !== "jump" && s.link !== "trim")) return null;
    const nth = (seen.get(o.id) ?? 0) + 1;
    seen.set(o.id, nth);
    if (s.via?.length) {
      const via = s.via.map(place);
      const run = {
        id: `${o.id}-ltr${nth}`,
        name: o.name,
        thread: o.thread,
        visible: true,
        locked: false,
        paths: [{ closed: false, nodes: via.map((p) => ({ p })) }],
        // from its first point: an open line without a start is sewn from the end nearest the letter before, and the
        // needle then comes back across the letter, in sight
        start: via[0],
        end: via[via.length - 1],
        stitch,
        trimAfter: false,
        stopAfter: false,
        // its ties are left to the program: none where the thread goes on, a tie-in where it was cut before the run (B177)
        link: "join",
        ...(o.text ? { text: o.text } : {}),
      } as DesignObject;
      out.push(run);
    }
    // the jump or the trim comes after what is sewn before the piece; before the letter it is not the recipe's
    const last = out[out.length - 1];
    if (s.link === "jump" && last) out[out.length - 1] = { ...last, link: "jump" };
    else if (s.link === "trim" && last) {
      const { link: _l, ...rest } = last;
      void _l;
      out[out.length - 1] = { ...rest, trimAfter: true } as DesignObject;
    }
    if (!s.span) {
      out.push({ ...o, start: place(s.start), end: place(s.end), trimAfter: false, link: "join" });
      continue;
    }
    // no start and end on it: the stretch begins and ends on the side of the column where its line arrives and the next leaves
    const { start: _s, end: _e, ...column } = o;
    void _s, void _e;
    const { from, to, fromAt, toAt } = s.span;
    const others = by.get(s.object)!.flatMap((x) => (x !== s && x.span ? [x.span] : []));
    const span: DesignObject["span"] = { from: place(from), to: place(to), underlay: nth === 1 ? "column" : "none", ...pairsAt(s.span, others, size), ...(fromAt !== undefined ? { fromAt, toAt } : {}) };
    out.push({ ...column, id: `${o.id}-v${nth}`, visitOf: o.id, span, trimAfter: false, link: "join" } as DesignObject);
  }
  if (!out.length || seen.size !== pieces.size) return null;
  // what follows the letter is not the recipe's: as its last object says
  const last = objects[objects.length - 1];
  const { link: _join, ...end } = out[out.length - 1];
  void _join;
  out[out.length - 1] = { ...end, trimAfter: last.trimAfter, ...(last.link ? { link: last.link } : {}) } as DesignObject;
  return out;
}
