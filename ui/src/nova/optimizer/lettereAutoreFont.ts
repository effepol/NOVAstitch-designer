// Module r, rev 2597: the letters of a design as their fonts' authors made them (module 0, font-creator/authorLetters.ts),
// for lettereAutore.ts. On the main thread only: it reads the fonts and the store.

import type { StitchDocument } from "../../types";
import { authorsLetters, manyColours } from "../font-creator/authorLetters";
import type { AuthorLetters } from "./lettereAutore";

/** The author's letters of every lettering of the design. A font that is not here any more, or not an embroidery font:
 *  none for that lettering (the route goes on as without them). */
export async function authorLettersOf(doc: StitchDocument): Promise<AuthorLetters> {
  const out: AuthorLetters = new Map();
  for (const group of new Set(doc.objects.flatMap((o) => (o.text?.group ? [o.text.group] : [])))) {
    try {
      const letters = await authorsLetters(doc, group);
      // rev 2602: a letter its font gives more than one colour stays as it is, whatever its threads
      const mine = new Map([...(letters ?? [])].filter(([, objs]) => !manyColours(objs)));
      if (mine.size) out.set(group, mine);
    } catch (e) {
      console.warn("nova: a lettering's font could not be read; its letters as the font has them are not tried", e);
    }
  }
  return out;
}
