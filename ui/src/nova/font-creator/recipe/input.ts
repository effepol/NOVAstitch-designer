// Module q (B55, PR 5): the font being made, as its recipes need it. In the window: the workers get it ready (fontRecipes.ts).

import type { FontProject } from "../model";
import { CHARS } from "../charset";
import { scaleLimits } from "../checks";
import { doneChars, placedGlyph, PX } from "../glyphs";
import { BUILD_INFO } from "../../core/techReport";
import { APP } from "../../format/nova";
import type { RecipeInput } from "./fontRecipes";
import { handEnds, piecesOf } from "./hand";

/** The sizes a lettering is mostly sewn at; beyond them the font may go, the recipe is not judged there. */
const SIZES = { min: 0.7, max: 1.4 };

export function recipeInput(f: FontProject): RecipeInput {
  const { min_scale, max_scale } = scaleLimits(f);
  return {
    letters: doneChars(f, CHARS).map((name) => {
      const { objects: drawn, advance } = placedGlyph(f, name)!;
      const { start, end } = handEnds(f.glyphs[name]);
      return { name, advance, drawn, objects: piecesOf(drawn), ...(start ? { start } : {}), ...(end ? { end } : {}) };
    }),
    kerning: Object.fromEntries(Object.entries((f.info.kerning_pairs ?? {}) as Record<string, number>).map(([k, v]) => [k, v * PX])),
    minScale: Math.max(SIZES.min, min_scale),
    maxScale: Math.min(SIZES.max, max_scale),
    build: `${APP.version} ${BUILD_INFO.version} ${BUILD_INFO.commit}`,
  };
}
