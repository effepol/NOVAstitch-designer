// New designs (module 0; the human decision-maker, 02/12, test c.2): the lock stitches at the start and
// the end of a new design are «Back and forth» (BackForth) instead of Filum's «Half stitch».
// Only new designs: the core's default (serde) does not change, so files that have no lock
// style of their own sew exactly as before (b.27, b.37).

import type { StitchDocument } from "../../types";

/** The lock style of new designs, at the start and at the end. */
export const NEW_DESIGN_LOCK = "backForth" as const;

/** A new design with NOVAstitch's lock stitches. */
export const withNewDesignLocks = (d: StitchDocument): StitchDocument => ({ ...d, machine: { ...d.machine, lockStart: NEW_DESIGN_LOCK, lockEnd: NEW_DESIGN_LOCK } });
