// Module 0 for module p (the human decision-maker, 05/12): whether the user is dragging something that changes the
// design — on the canvas (moving, scaling, rotating, editing points; not panning the view or drawing a
// selection box), a slider of a panel, or a drag transform. A command run in that moment would land
// inside the drag's undo step, so the assistant's bridge refuses then (isDragging()).

import { useStore } from "../../store";

const probes = new Set<() => boolean>();
let holds = 0;

/** The canvas tells whether a drag of its own is under way; returns the function that removes it. */
export function registerDragProbe(probe: () => boolean): () => void {
  probes.add(probe);
  return () => void probes.delete(probe);
}

/** A drag starts (a slider held): returns the function that ends it, which works once. */
export function holdDrag(): () => void {
  holds++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds--;
  };
}

export function isDragging(): boolean {
  if (holds > 0 || useStore.getState().live !== null) return true;
  for (const p of probes) if (p()) return true;
  return false;
}
