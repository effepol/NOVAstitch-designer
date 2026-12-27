// Module r (rev 2782, module 0's proposal): «Ottimizza disegno» chooses and judges the numbers the file keeps. With more
// decimals than those, a column on the edge between two ways of sewing went one way in the check and the other in the
// saved file: more thread in sight there than the one judged.

import { tidyNumber } from "../format/numbers";
import type { DesignObject } from "../../types";

const known = new WeakMap<DesignObject, DesignObject>();

/** The value with the decimals the file keeps; the same one when it has no more. */
function tidy<T>(v: T): T {
  if (typeof v === "number") return tidyNumber(v) as T;
  if (!v || typeof v !== "object") return v;
  let out: Record<string, unknown> | undefined;
  for (const [k, x] of Object.entries(v)) {
    const y = tidy(x);
    if (y !== x) (out ??= (Array.isArray(v) ? [...v] : { ...v }) as Record<string, unknown>)[k] = y;
  }
  return (out ?? v) as T;
}

/** The objects as the file keeps them (each worked out once); the `still` ones, which «Optimise» leaves as they were, untouched. */
export const asSaved = (objects: readonly DesignObject[], still: (o: DesignObject) => boolean = () => false): DesignObject[] =>
  objects.map((o) => {
    if (still(o)) return o;
    let s = known.get(o);
    if (!s) known.set(o, (s = tidy(o)));
    return s;
  });
