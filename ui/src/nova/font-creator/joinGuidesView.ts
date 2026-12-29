// NOVAstitch (module m, B114, B158–B160): what the open cell shows of the join guides (joinGuides.ts): the marks on or off,
// and the two neighbours shown in transparency. Only the view: nothing of it is saved.

import { useSyncExternalStore } from "react";
import { redrawCanvas } from "../core/registry";

export interface JoinsView {
  show: boolean;
  /** The letter before and the one after ("": none). */
  prev: string;
  next: string;
}

let view: JoinsView = { show: true, prev: "", next: "" };
const listeners = new Set<() => void>();

export const joinsView = (): JoinsView => view;
export function setJoinsView(p: Partial<JoinsView>): void {
  view = { ...view, ...p };
  for (const l of listeners) l();
  redrawCanvas();
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const useJoinsView = (): JoinsView => useSyncExternalStore(subscribe, joinsView, joinsView);
