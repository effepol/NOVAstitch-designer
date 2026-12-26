// Module k: the letters of each lettering as the layout makes them, for the S/E moved by hand
// (k.lettering.setEnds). The text pass keeps them at every layout; a design just opened has not been
// laid out yet, so its letterings «a rami» are laid out once here, in the background (the result is not used).

import type { StitchDocument } from "../../types";
import type { TextSpec } from "../../lib/text";
import { generateText } from "../../lib/text";
import { lettersAsBefore } from "../core/textPasses";
import { baseLetters } from "./lettering";

/** Lay out the letterings «a rami» of a design whose letters are not kept yet. */
export async function warmBases(doc: StitchDocument): Promise<void> {
  const groups = new Map<string, TextSpec>();
  for (const o of doc.objects) if (o.text?.letter !== undefined && !groups.has(o.text.group)) groups.set(o.text.group, o.text);
  for (const [group, text] of groups) {
    const objs = doc.objects.filter((o) => o.text?.group === group);
    if (baseLetters(group, objs)) continue;
    try {
      const { letter: _l, glyph: _g, ...spec } = text;
      void _l, void _g;
      // laid out through the passes: module k's keeps the letters as the layout made them
      // NOVAstitch (module 0, B152): nothing measured, the result is not used
      lettersAsBefore.add(spec);
      await generateText(spec as TextSpec);
    } catch (e) {
      console.warn(`nova: lettering ${group} not laid out (its S/E by hand wait for its next change)`, e);
    }
  }
}
