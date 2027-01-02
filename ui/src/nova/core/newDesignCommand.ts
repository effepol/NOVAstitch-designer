// A new design asked by the assistant (the human decision-maker, 05/12): first the program's usual confirmation
// when there are unsaved changes, then 0.doc.new as one undo step (Ctrl Z brings the design before back).
// The new design is not the old file: its link to the file goes (filePath, and module a's source through
// doc.loaded), so a Save asks for a name and can never write the new design over the old file.

import { useStore } from "../../store";
import { runCommand } from "./commands";
import { confirmDiscardChanges } from "./confirm";
import { emit } from "./events";

/** false when the user keeps the design (nothing changes). */
export function newDesignByCommand(confirm: () => boolean = confirmDiscardChanges): boolean {
  if (!confirm()) return false;
  runCommand("0.doc.new", {});
  const s = useStore.getState();
  s.set({ filePath: null, selection: [], nodeSel: [], gradNodes: [] });
  emit("doc.loaded", { path: null, fromSchema: s.doc.nova?.schemaVersion ?? 0, migrated: false, readOnly: false, warnings: [] });
  return true;
}
