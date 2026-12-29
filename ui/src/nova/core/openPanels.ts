// The left panel's tabs (module 0; the human decision-maker, 02/12, test i3.4): Sequence
// (b.sequence, fixed) and Issues always; the other registered panels (Lessons,
// Patches, Split and direct…) open from their View menu item, sit after Issues
// with a × that closes them, and are remembered in the settings at the next
// start. A panel with openWithTool opens when its tool is chosen.

import { useSyncExternalStore } from "react";
import { useStore } from "../../store";
import { panelFixed, panels, setPanelToggle } from "./registry";
import type { Prefs } from "./prefs";

/** The settings key: the ids of the open panels, in the order they were opened. */
export const OPEN_PANELS_PREF = "core.openPanels";

let open: string[] = [];
let saveTo: Prefs | null = null;
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  for (const fn of [...listeners]) fn();
  if (saveTo) saveTo.set(OPEN_PANELS_PREF, open).catch((e) => console.warn("nova: the open panels could not be saved", e));
};

const notFixed = (id: string) => panels().some((p) => p.id === id && !panelFixed(p));

/** The open panels that are registered and not fixed, in the order they were opened. */
export const openPanelIds = (): string[] => open.filter(notFixed);

export const isPanelOpen = (id: string): boolean => open.includes(id);

/** Opens a panel (if it is not open) and shows it. */
export function openPanel(id: string): void {
  if (!notFixed(id)) return;
  if (!open.includes(id)) {
    open = [...open, id];
    changed();
  }
  useStore.getState().set({ outlineTab: id });
}

/** Closes a panel; when it was shown, Issues is shown. */
export function closePanel(id: string): void {
  if (!open.includes(id)) return;
  open = open.filter((x) => x !== id);
  if (useStore.getState().outlineTab === id) useStore.getState().set({ outlineTab: "issues" });
  changed();
}

export const togglePanel = (id: string): void => (isPanelOpen(id) ? closePanel(id) : openPanel(id));

setPanelToggle({ isOpen: isPanelOpen, toggle: togglePanel, open: openPanel });

/** At start: the panels open last time (they appear as their modules register them); changes are saved there. */
export function loadOpenPanels(p: Prefs): void {
  const saved = p.get<unknown>(OPEN_PANELS_PREF);
  open = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
  saveTo = p;
  version++;
  for (const fn of [...listeners]) fn();
}

/** React: render again when a panel opens or closes. */
export function useOpenPanels(): number {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    () => version,
  );
}
