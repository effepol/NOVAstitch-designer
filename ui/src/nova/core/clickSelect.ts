// The selection after a click on an object with Select (module 0; the human decision-maker, 03/12,
// «Correzioni della build 0.3.0-2», point 4): no key: the object's group or lettering (as Filum);
// Shift or Ctrl/Cmd: adds or removes it, the whole group or lettering; Alt: just that object
// inside its group. Alt on an object already selected keeps the selection (an Alt-drag copies
// it) and picks the one object only if released without dragging (altPick).

export interface ClickKeys {
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
}

/**
 * selection: what is selected; hit: the object clicked; group: hit's group or lettering (Filum's unitIds).
 * Returns the new selection and, for Alt on a selected object, the one to pick at a release without drag.
 */
export function clickSelection(selection: string[], hit: string, group: string[], k: ClickKeys): { ids: string[]; altPick?: string } {
  const toggle = k.shift || k.ctrl;
  if (toggle) return { ids: selection.includes(hit) ? selection.filter((x) => !group.includes(x)) : [...selection, ...group.filter((x) => !selection.includes(x))] };
  if (k.alt) return selection.includes(hit) ? { ids: selection, altPick: hit } : { ids: [hit] };
  return { ids: selection.includes(hit) ? selection : group };
}
