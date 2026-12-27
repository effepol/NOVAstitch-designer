// Module q (B128, B129, B130; rev 2756-2758, human decision-maker): the fonts whose letterings start on «Don't optimize».
// The font says it, the program does not guess it from the letters of a design: a font file with `font.noOptimize`, or, for
// the fonts that come with the program, the list in bundledNoOptimize.ts. The user
// frees a lettering with a click (module m's state on the object).

import type { DesignObject } from "../../types";
import { hasFilling } from "../optimizer/lettereFerme";
import { isFilled } from "./lettering";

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
