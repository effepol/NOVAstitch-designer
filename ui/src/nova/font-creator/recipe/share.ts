// Module q (B55, PR 5): the letters of a font to share, for Ink/Stitch: each sewn by its recipe, the runs between its
// pieces written as running stitches, since Ink/Stitch knows no recipe. From here there is no way back to the clean
// letters: they stay in the work file (workFile.ts).

import type { DesignObject } from "../../../types";
import { CHARS } from "../charset";
import { doneChars, placedGlyph } from "../glyphs";
import type { FontProject } from "../model";
import { protectGlyph } from "../protect";
import type { VariantGlyph } from "../svgFont";
import { applyRecipe } from "./apply";
import { piecesOf } from "./hand";
import type { RouteStep } from "./types";

/** A letter's objects sewn by its recipe, a hidden object after them; null: the recipe does not fit it. */
export function sewnByRecipe(drawn: readonly DesignObject[], steps: readonly RouteStep[]): DesignObject[] | null {
  const pieces = piecesOf(drawn);
  if (!pieces.length) return null;
  // what follows the letter is as its last object as drawn says, a run too
  const sewn = drawn.filter((o) => o.visible !== false);
  const last = sewn[sewn.length - 1];
  const { link: _l, ...end } = pieces[pieces.length - 1];
  void _l;
  const letter = [...pieces.slice(0, -1), { ...end, trimAfter: last.trimAfter, ...(last.link ? { link: last.link } : {}) } as DesignObject];
  const out = applyRecipe(letter, steps);
  return out && [...out, ...drawn.filter((o) => o.visible === false)];
}

/** The glyphs of the left-to-right file, sewn by their recipes; a letter without one as drawn. */
export function sharedGlyphs(f: FontProject, steps: Readonly<Record<string, RouteStep[]>>): VariantGlyph[] {
  return doneChars(f, CHARS).map((char) => {
    const g = placedGlyph(f, char)!;
    const sewn = Object.hasOwn(steps, char) ? sewnByRecipe(g.objects, steps[char]) : null;
    return { char, objects: protectGlyph(sewn ?? g.objects), advance: g.advance };
  });
}
