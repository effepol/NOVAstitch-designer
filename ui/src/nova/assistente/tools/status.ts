// Module p, tool program_status: whether the program is open and the assistant on (it answers, so yes),
// the open design's name, how many objects it has, whether it is saved. Changes nothing.

import { useStore } from "../../../store";

export function programStatus(): Record<string, unknown> {
  const s = useStore.getState();
  const file = s.filePath ? s.filePath.split(/[\\/]/).pop() : null;
  return { open: true, design: s.doc.name, file, objects: s.doc.objects.length, saved: s.saved, selection: s.selection.length };
}
