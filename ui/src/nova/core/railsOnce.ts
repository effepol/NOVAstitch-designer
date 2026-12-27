// NOVAstitch (module 0, B152): a satin's rails worked out once for each object. The path optimizer's measure and the
// lettering ask for the same column's rails many times over, and an object of the design never changes in place.
import { satinRails } from "../../lib/multicolorSatin";
import type { DesignObject } from "../../types";

const known = new WeakMap<DesignObject, ReturnType<typeof satinRails>>();

/** satinRails(o), kept. The answer is shared: not to be changed by who gets it. */
export function satinRailsOnce(o: DesignObject): ReturnType<typeof satinRails> {
  let r = known.get(o);
  if (r === undefined) known.set(o, (r = satinRails(o)));
  return r;
}
