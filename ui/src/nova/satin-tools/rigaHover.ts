// Which button of the fixed row the pointer (or the keyboard focus) is on (rev 2338): module m's «comanda» /
// «subisce» show only while it is an operation between shapes (decisore: always on, they were in the way).

import { redrawCanvas } from "../core/registry";

let hovered: string | null = null;

export const hoveredButton = (): string | null => hovered;

export function setHoveredButton(id: string | null): void {
  if (id === hovered) return;
  hovered = id;
  redrawCanvas();
}
