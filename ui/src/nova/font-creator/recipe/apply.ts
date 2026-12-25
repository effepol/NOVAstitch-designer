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
 * not here, or a piece has no step: the recipe is ignored as a whole.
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
    seen.add(o.id);
    if (s.via && s.via.length > 1) {
      const run = {
        id: `${o.id}-ltr1`,
        name: o.name,
        thread: o.thread,
        visible: true,
        locked: false,
        paths: [{ closed: false, nodes: s.via.map((p) => ({ p: place(p) })) }],
        stitch,
        trimAfter: false,
        stopAfter: false,
        ties: "none",
        link: "join",
        ...(o.text ? { text: o.text } : {}),
      } as DesignObject;
      out.push(run);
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
