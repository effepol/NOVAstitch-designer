// Module m: the satin tools' commands, each a pure function run only through
// runCommand (one command = one undo step).

import { registerCommand, type Command } from "../core/commands";
import { applySplit } from "./split";
import { editGroup, setGroupEnds, unlinkGroup } from "./group";
import { satinFromClicks } from "./twoRails";
import { applyCorners } from "./corners";

export const SATIN_TOOL_COMMANDS = [
  { id: "m.satin.fromClicks", label: { it: "Satin a due binari", en: "Two-rail satin" }, apply: satinFromClicks },
  { id: "m.split.apply", label: { it: "Dividi e dirigi", en: "Split and direct" }, apply: applySplit },
  { id: "m.split.edit", label: { it: "Modifica le linee di «Dividi e dirigi»", en: "Change the lines of «Split and direct»" }, apply: editGroup },
  { id: "m.split.setEnds", label: { it: "Inizio e fine di «Dividi e dirigi»", en: "Start and end of «Split and direct»" }, apply: setGroupEnds },
  { id: "m.split.unlink", label: { it: "Scollega", en: "Unlink" }, apply: unlinkGroup },
  { id: "m.corners.apply", label: { it: "Angoli del satin", en: "Satin corners" }, apply: applyCorners },
] as unknown as Command<never>[];

/** Registers module m's commands; returns the function that removes them. */
export function registerSatinToolCommands(): () => void {
  const offs = SATIN_TOOL_COMMANDS.map((c) => registerCommand(c));
  return () => offs.forEach((off) => off());
}
