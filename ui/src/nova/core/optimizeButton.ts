// The bar's «Optimise» button on an optimised design (module 0; the human decision-maker, rev 2034; agreement with r rev 2038).
// - Module r registers how to tell an optimised design and how to undo the optimisation: { isOptimized(doc), run() }.
// - On a design isOptimized says is optimised, the button becomes «De-optimise», in another colour, and runs r's run()
//   (which asks confirmWholeDesign("deoptimize") itself, then applies one Undo step). Otherwise «Optimise», as before.
// - One registration: a second one is refused. Nothing registered: always «Optimise».

import type { StitchDocument } from "../../types";

export interface DeoptimizeEntry {
  isOptimized(doc: StitchDocument): boolean;
  run(): Promise<void>;
}

let entry: DeoptimizeEntry | null = null;
const listeners = new Set<() => void>();
let version = 0;
const changed = () => {
  version++;
  for (const fn of [...listeners]) fn();
};

/** Register «De-optimise» (module r); returns the function that removes it. */
export function registerDeoptimize(e: DeoptimizeEntry): () => void {
  if (entry) throw new Error("De-optimise is already registered");
  entry = e;
  changed();
  return () => {
    if (entry === e) {
      entry = null;
      changed();
    }
  };
}

/** What the bar button does for this design: «De-optimise» (with r's run) when it is optimised, else null. */
export function deoptimizeFor(doc: StitchDocument): DeoptimizeEntry | null {
  if (!entry) return null;
  try {
    return entry.isOptimized(doc) ? entry : null;
  } catch (e) {
    console.warn("nova: whether the design is optimised could not be read", e);
    return null;
  }
}

/** For useSyncExternalStore: the registration changing. */
export const onDeoptimizeChange = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const deoptimizeVersion = (): number => version;
