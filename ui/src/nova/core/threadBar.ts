// The bottom bar's thread colours (module 0; the human decision-maker, 02/12, test i3.6):
// a click with objects selected recolours them (one undo) and makes that colour
// active; without a selection it makes the colour active for the next object.
// The click no longer selects the objects of the colour. Objects of one colour
// selected: that colour is shown as active. «+» adds a thread as the stitch
// options do; the new thread becomes active.

import { useStore } from "../../store";
import { setObjectsThread } from "../../lib/textSettle";
import type { StitchDocument } from "../../types";

/** The colour shown as active: the selection's when it is all one colour, else the active thread. */
export function shownActiveThread(s: { selection: string[]; activeThread: string | null; doc: StitchDocument }): string | null {
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id));
  const colours = new Set(sel.map((o) => o.thread));
  if (colours.size === 1) return [...colours][0];
  return s.activeThread;
}

/** A click on a thread of the bar. */
export function clickThread(id: string): void {
  const s = useStore.getState();
  const ids = s.selection.filter((x) => s.doc.objects.some((o) => o.id === x));
  if (ids.length && s.doc.objects.some((o) => ids.includes(o.id) && o.thread !== id)) s.commit((d) => ({ ...d, objects: setObjectsThread(d.objects, ids, id) }));
  s.set({ activeThread: id });
}

/** «+»: a thread was added (the stitch options' popover, which adds it to the design): it becomes active. */
export function threadAdded(id: string): void {
  useStore.getState().set({ activeThread: id });
}
