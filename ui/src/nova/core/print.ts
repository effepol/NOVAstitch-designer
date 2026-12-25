// File › «Print PDF» and Ctrl+P (module 0, for module l): the registered
// command l.sheet.export (the module's sheet) when there is one, else Filum's
// own (the "production" dialog).

import { getCommand, runCommand } from "./commands";
import { finishFirst, unfinished } from "./pendingWork";

export const SHEET_COMMAND = "l.sheet.export";

export function printSheet(fallback: () => void): void {
  // NOVAstitch (module q, data, Architect, B69): the lettering being edited first
  if (unfinished()) return void finishFirst().then((ok) => ok && printSheet(fallback));
  if (getCommand(SHEET_COMMAND)) runCommand(SHEET_COMMAND, {});
  else fallback();
}
