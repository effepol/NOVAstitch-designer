// Module d — «Manual»: its command, the drawing tool and the check of long
// stitches in Issues, all through module 0's registries.

import { registerCommand, type Command } from "../core/commands";
import { registerIssueCheck } from "../core/issueChecks";
import { manualFromClicks, manualIssues, type ManualParams } from "./manual";
import { registerManualTool } from "./manualTool";

const CREATE: Command<ManualParams> = { id: "d.manual.create", label: { it: "Manuale", en: "Manual" }, apply: manualFromClicks };

/** Registers the command, the tool and the check; returns the function that removes them. */
export function installManual(): () => void {
  const offs = [registerCommand(CREATE), registerManualTool(), registerIssueCheck({ id: "d.manual.long", module: "d", check: (doc) => manualIssues(doc) })];
  return () => offs.forEach((off) => off());
}
