// The text field from the click on (module q, B237): the first lettering of a session waits for its font, some tenths of a
// second or more, and what was typed meanwhile was lost, or taken for the tools' keys. The field opens at once, where the
// click was; its lettering takes what is written there when it is ready.

import { useSyncExternalStore } from "react";
import type { Vec2 } from "../../types";

export interface TextOpening {
  /** Where the click was, in mm. */
  at: Vec2;
  /** What was written so far; null: nothing yet. */
  typed: string | null;
  /** Left (Esc, a click elsewhere) before its lettering was there. */
  ended: boolean;
}

let opening: TextOpening | null = null;
const listeners = new Set<() => void>();
const set = (o: TextOpening | null): void => {
  opening = o;
  for (const f of [...listeners]) f();
};

export const textOpening = (): TextOpening | null => opening;
export const openText = (at: Vec2): void => set({ at, typed: null, ended: false });
export const typeOpening = (typed: string): void => void (opening && set({ ...opening, typed }));
export const endOpening = (): void => void (opening && set({ ...opening, ended: true }));
export const closeOpening = (): void => set(null);

const subscribe = (f: () => void): (() => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useTextOpening = (): TextOpening | null => useSyncExternalStore(subscribe, textOpening, textOpening);
