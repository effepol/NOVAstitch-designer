// Module q (B55): a letter sewn by its recipe: each piece whole, from the step's start to its end, the
// steps' lines as running stitches between them. The result is ordinary objects of a design. The runs take
// the name the lettering's own links have (-ltrN: isLetterLink), so «Ottimizza» takes them away and starts
// again from the clean letter.

import type { DesignObject, Vec2 } from "../../../types";
import { passageStitch } from "../../optimizer/postman";
import type { RouteStep } from "./types";

/**
 * The pieces in the recipe's order, with its links. `idOf`: the id a piece has here (in a lettering, not the
 * font's); `place`: where a point of the letter falls (scale, arc, path). Null when a step names a piece that is
 * not here, a piece has no step, or a step asks what is not done here (span, another link, a line of one point): the recipe is
 * ignored as a whole, never in part (SPEC §16).
 */
export function applyRecipe(
  objects: readonly DesignObject[],
  steps: readonly RouteStep[],
  idOf: (object: string) => string = (id) => id,
  place: (p: Vec2) => Vec2 = (p) => p,
): DesignObject[] | null {
  const pieces = new Map(objects.map((o) => [o.id, o]));
  const seen = new Set<string>();
  const out: DesignObject[] = [];
  const stitch = passageStitch([]);
  for (const s of steps) {
    const o = pieces.get(idOf(s.object));
    if (!o || seen.has(o.id)) return null;
    if (s.span !== undefined || s.via?.length === 1 || (s.link !== undefined && s.link !== "jump" && s.link !== "trim")) return null;
    seen.add(o.id);
    if (s.via?.length) {
      const via = s.via.map(place);
      const run = {
        id: `${o.id}-ltr1`,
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
        ties: "none",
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
    out.push({ ...o, start: place(s.start), end: place(s.end), trimAfter: false, link: "join" });
  }
  if (!out.length || seen.size !== pieces.size) return null;
  // what follows the letter is not the recipe's: as its last object says
  const last = objects[objects.length - 1];
  const { link: _join, ...end } = out[out.length - 1];
  void _join;
  out[out.length - 1] = { ...end, trimAfter: last.trimAfter, ...(last.link ? { link: last.link } : {}) } as DesignObject;
  return out;
}
