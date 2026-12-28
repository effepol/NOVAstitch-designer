// Module r (rev 2787): a stop holds its piece, and only a locked piece holds its place. «Ottimizza disegno» says so before
// it starts when a stop is on a free piece; it works all the same. Not for a lettering it holds as it is anyway (an
// appliqué's, a filled one): its stops are the font's and do not move.

import type { StitchDocument } from "../../types";
import { filledLetterings } from "./doc";
import { heldByOptimize } from "../core/noOptimize"; // module m, B96: locked or «Non ottimizzare» holds its stop
import { t } from "./texts";

/** The line to show, or null: no stop, or every one on a piece that holds its place. */
export function looseStop(doc: StitchDocument): string | null {
  const held = filledLetterings(doc);
  return doc.objects.some((o) => o.stopAfter && !heldByOptimize(o) && o.visible !== false && !(o.text?.group && held.has(o.text.group))) ? t("r.optimize.loose_stop") : null;
}
