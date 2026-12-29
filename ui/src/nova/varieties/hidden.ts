// Module n: Filum's «Carving» row in the tatami's section is hidden (the human decision-maker, 05/12),
// through module 0's hook registerHiddenSections: the carvings are entries of the «Varietà»
// list (varieties.ts), carving and variety one choice. The section's name, «carving», is
// module 0's (FILUM_SECTIONS); until it is there the row shows as before. The object's
// values stay as they are.

import type { DesignObject } from "../../types";
import { registerHiddenSections } from "../core/registry";
import { kindOf } from "./varieties";

/** Filum's section that the «Varietà» list replaces for a tatami. */
export const CARVING_SECTION = "carving";

export function hiddenFor(o: DesignObject): string[] {
  return kindOf(o.stitch) === "tatami" ? [CARVING_SECTION] : [];
}

export const registerHidden = (): (() => void) => registerHiddenSections({ id: "n.hidden", module: "n", sections: hiddenFor });
