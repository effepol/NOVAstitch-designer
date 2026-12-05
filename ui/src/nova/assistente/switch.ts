// Module p: the switch of the assistant (Preferences ▸ Assisted), off at the start. Kept in the
// program's settings (nova/core/prefs.ts, key "p.assistant"). On: the desktop side opens the bridge
// (a new key); off: it closes it. Either way the next connection asks the user again.

import { useSyncExternalStore } from "react";
import { resetConsent } from "./bridge";

export const PREF_KEY = "p.assistant";

/** What the switch drives (the desktop side in window.ts; the tests give their own). */
export interface SwitchSide {
  save(on: boolean): Promise<void>;
  open(): Promise<void>;
  close(): Promise<void>;
}

export interface SwitchState {
  on: boolean;
  /** The bridge could not open (the reason), with the switch on. */
  error: string | null;
}

let state: SwitchState = { on: false, error: null };
const listeners = new Set<() => void>();
const set = (s: SwitchState) => {
  state = s;
  for (const fn of [...listeners]) fn();
};

export const switchState = (): SwitchState => state;
export const switchOn = (): boolean => state.on;

export function onSwitchChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const useSwitch = (): SwitchState => useSyncExternalStore(onSwitchChange, switchState, switchState);

/** Turns the switch on or off: saved, the bridge opened or closed, consent asked again next time. */
export async function setSwitch(on: boolean, side: SwitchSide): Promise<void> {
  resetConsent();
  if (!on) {
    set({ on: false, error: null });
    await side.close().catch(() => {});
    await side.save(false);
    return;
  }
  await side.save(true);
  try {
    await side.open();
    set({ on: true, error: null });
  } catch (e) {
    set({ on: false, error: String((e as Error)?.message ?? e) });
  }
}
