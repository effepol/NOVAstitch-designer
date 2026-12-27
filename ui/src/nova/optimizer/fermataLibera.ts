// Module r (rev 2787): a stop holds its piece, and only a locked piece holds its place. «Ottimizza disegno» says so before
// it starts when a stop put by hand is on a free piece; it works all the same.

import type { StitchDocument } from "../../types";
import { t } from "./texts";

/** The line to show, or null: no stop, or every one on a locked piece. */
export const looseStop = (doc: StitchDocument): string | null =>
  doc.objects.some((o) => o.stopAfter && !o.locked && o.visible !== false) ? t("r.optimize.loose_stop") : null;
