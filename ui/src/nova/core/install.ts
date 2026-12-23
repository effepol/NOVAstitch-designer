// Module 0 at start (nova/core/modules.ts finds it): Filum's actions as named commands (filumCommands.ts, textCommands.ts, nodeCommands.ts).

import { installFilumCommands } from "./filumCommands";
import { installNodeCommands } from "./nodeCommands";
import { installTextCommands } from "./textCommands";
import { registerIssueCheck } from "./issueChecks";
import { shortPieceIssues } from "./shortPieces";

export function install(): void {
  installFilumCommands();
  installTextCommands();
  installNodeCommands();
  // B41–B42: pieces shorter than the machine's minimum stitch
  registerIssueCheck({ id: "0.short", module: "0", check: (doc) => shortPieceIssues(doc) });
}
