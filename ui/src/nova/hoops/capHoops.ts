// The cap frames (contract, module a), never guessed from a hoop's name.
// Choosing one of these, or a user hoop of kind "cap", writes
// nova.hoopKind = "cap"; every other hoop writes "flat".
// NOVAstitch (module q, data, Architect): which they are is said by the base
// presets (`kind`, nova/base-presets).

import { HOOPS } from "../../lib/hoops";
import { MACHINES } from "../../lib/machines";
import { capHoops } from "../base-presets/base";

/** Frames of machines.ts, by frame id (on every machine that has them). */
export const CAP_FRAMES: readonly string[] = [...new Set(MACHINES.flatMap((m) => m.frames.filter((f) => capHoops.includes(`${m.brand} ${f.name}`)).map((f) => f.id)))];

/** Hoops of lib/hoops.ts, by their full name. */
export const CAP_HOOPS: readonly string[] = HOOPS.filter((h) => capHoops.includes(h.name)).map((h) => h.name);
