// Module q (B76, PR 6): a letter of a font file laid out as the font sews it today, with its runs, for the words the
// recipes would cut more often. What it changes on the pieces is written on them as for a recipe (letterPiece), and the
// runs have the name of the lettering's own links: «Ottimizza» starts from the clean letter here too (without.ts).

import { mapGeometry, type LetterPlace } from "../../../lib/textLayout";
import type { DesignObject } from "../../../types";
import type { PlacedLetter } from "../lettering";

/** The letter's objects as the font has them today, where the letter was laid out; null: the file does not say, or its
 *  objects are no longer the font's, one for one. */
export function todaysLetter(l: PlacedLetter, at: LetterPlace | undefined): DesignObject[] | null {
  const today = at?.asFont ? at.glyph.today : undefined;
  if (!at || !today) return null;
  const here = new Map(l.objs.map((o) => [at.ids.get(o.id), o]));
  const threads = new Map(at.glyph.objects.map((o) => [o.thread, here.get(o.id)?.thread]));
  let n = 0;
  const out: DesignObject[] = [];
  for (const x of today) {
    const o = here.get(x.id);
    if (o) {
      const { link: _l, start: _s, end: _e, ...rest } = o;
      void _l, void _s, void _e;
      out.push({ ...rest, trimAfter: x.trimAfter, ...(x.link ? { link: x.link } : {}), ...(x.start ? { start: at.place(x.start) } : {}), ...(x.end ? { end: at.place(x.end) } : {}) } as DesignObject);
      continue;
    }
    const first = l.objs[0];
    out.push({ ...mapGeometry(x, at.place), id: `${first.id}-ltr${900 + n++}`, name: first.name, thread: threads.get(x.thread) ?? first.thread, ...(first.text ? { text: first.text } : {}) } as DesignObject);
  }
  return out;
}
