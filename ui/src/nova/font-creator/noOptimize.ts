// Module q (B128-B133; rev 2756-2762, human decision-maker): the fonts whose letterings start on «Don't optimize».
// The font says it, the program does not guess it from the letters of a design: a font file with `font.noOptimize` (module w,
// B48: the list of Ink/Stitch fonts that came with the program went with them). The user
// frees a lettering with a click (module m's state on the object). Such a font also says where to cut after a letter; in
// any other the lettering and the optimizer decide.

import type { DesignObject } from "../../types";
import { hasFilling } from "../optimizer/lettereFerme";
import { isFilled } from "./lettering";
import { glyphOf, type FontProject } from "./model";

/** From one filled letter in this many, a font made in the Font Creator is a filled one: capitals filled and small letters
 *  empty are half of it; a single letter with a drawing is not enough. */
const ONE_IN = 3;

/** Does a font with these letters (each with all its objects) say «Don't optimize»? */
export function filledFont(letters: readonly DesignObject[][]): boolean {
  const drawn = letters.filter((l) => l.length);
  // a line the machine stops after is sewn for the stop: an appliqué's
  const filled = drawn.filter((l) => l.some((o) => o.stitch.type === "running" && o.stopAfter) || isFilled(l) || hasFilling(l));
  return filled.length > 0 && filled.length * ONE_IN >= drawn.length;
}

/** «Don't optimize» of the font in the Font Creator: as the person set it, or on by itself for a filled font. */
export const notOptimized = (f: FontProject): boolean => f.noOptimize ?? filledFont(Object.keys(f.glyphs).map((ch) => glyphOf(f, ch)).filter((g) => g.status === "done").map((g) => g.objects));

/** A letter as the font gives it: a trim after its last sewn object when the font is not to be optimized, else none. The
 *  trims between its pieces stay. */
export function letterEnd(objects: DesignObject[], cut: boolean): DesignObject[] {
  const last = objects.findLastIndex((o) => o.visible !== false);
  if (last < 0 || (!!objects[last].trimAfter === cut && !(cut && objects[last].link))) return objects;
  const { link, ...rest } = objects[last];
  return objects.with(last, { ...rest, ...(link && !cut ? { link } : {}), trimAfter: cut } as DesignObject);
}
