// Module j: Filum's sections that do nothing for its objects are hidden
// (the human decision-maker, 04/12, build 0.3.0-3 points 5–6), through module 0's hook
// registerHiddenSections (#206). Only what the engine really ignores:
//   satinUnderlay  a satin over foam: the foam sets its own underlay
//                  (crates/core/src/stitches/foam.rs foam_satin); the measures it
//                  still sews with are in the «Schiuma 3D» section (foam.tsx)
//   tackdown       a free-edge appliqué: no tack-down is sewn
//                  (crates/core/src/stitches/applique.rs, `let tackdown = …`)
// The object's values stay as they are.

import type { DesignObject } from "../../types";
import { registerHiddenSections } from "../core/registry";
import { isFoam } from "./foam";

export function hiddenFor(o: DesignObject): string[] {
  if (isFoam(o.stitch)) return ["satinUnderlay"];
  if (o.stitch.type === "applique" && o.stitch.freeEdge) return ["tackdown"];
  return [];
}

export const registerHidden = (): (() => void) => registerHiddenSections({ id: "j.hidden", module: "j", sections: hiddenFor });
