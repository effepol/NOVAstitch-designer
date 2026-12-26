// Module m: the satin tools' commands, each a pure function run only through
// runCommand (one command = one undo step).

import { registerCommand, type Command } from "../core/commands";
import { applySplit, type SplitParams } from "./split";
import { applySplitPatch, type PlannedEdit, type PlannedSplit } from "./splitRun";
import { editGroup, remadeOldGroups, setGroupEnds, setGroupOverlap, unlinkGroup } from "./group";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import type { StitchDocument, Vec2 } from "../../types";
import "./texts";

/**
 * A change of a group made by an older version makes it again with the rails rule
 * (02/12): the user is told once, «gruppo creato con una versione precedente:
 * ricalcolato con le regole nuove».
 */
function telling<P>(apply: (doc: StitchDocument, p: P) => StitchDocument) {
  return (doc: StitchDocument, p: P): StitchDocument => {
    const out = apply(doc, p);
    if (remadeOldGroups(doc, out)) queueMicrotask(() => useStore.getState().toast(t("m.split.oldRules")));
    return out;
  };
}
import { satinFromClicks } from "./twoRails";
import { applyCorners, makeFree } from "./corners";

export const SATIN_TOOL_COMMANDS = [
  { id: "m.satin.fromClicks", label: { it: "Satin a due binari", en: "Two-rail satin" }, apply: satinFromClicks },
  // B40: Enter's plan made in the worker comes as a patch, on the design as it is now (null: no longer fits, nothing)
  { id: "m.split.apply", label: { it: "Dividi e dirigi", en: "Split and direct" }, apply: (doc: StitchDocument, p: SplitParams & Partial<PlannedSplit>) => (p.planned ? (applySplitPatch(doc, p.planned.before, p.planned.patch) ?? doc) : applySplit(doc, p)) },
  // B64: the plan made in the worker comes as a patch, as Enter's
  { id: "m.split.edit", label: { it: "Modifica le linee di «Dividi e dirigi»", en: "Change the lines of «Split and direct»" }, apply: telling((doc: StitchDocument, p: PlannedEdit) => (p.planned ? (applySplitPatch(doc, p.planned.before, p.planned.patch) ?? doc) : editGroup(doc, p))) },
  { id: "m.split.setEnds", label: { it: "Inizio e fine di «Dividi e dirigi»", en: "Start and end of «Split and direct»" }, apply: telling((doc: StitchDocument, p: { group: string; start: Vec2 | null; end: Vec2 | null } & Partial<PlannedSplit>) => (p.planned ? (applySplitPatch(doc, p.planned.before, p.planned.patch) ?? doc) : setGroupEnds(doc, p))) },
  { id: "m.split.setOverlap", label: { it: "Sormonto di «Dividi e dirigi»", en: "Overlap of «Split and direct»" }, apply: telling((doc: StitchDocument, p: { group: string; overlap: number } & Partial<PlannedSplit>) => (p.planned ? (applySplitPatch(doc, p.planned.before, p.planned.patch) ?? doc) : setGroupOverlap(doc, p))) },
  { id: "m.split.unlink", label: { it: "Scollega", en: "Unlink" }, apply: unlinkGroup },
  { id: "m.corners.apply", label: { it: "Angoli del satin", en: "Satin corners" }, apply: applyCorners },
  { id: "m.corners.free", label: { it: "Rendi modificabile l'angolo", en: "Make the corner editable" }, apply: makeFree },
] as unknown as Command<never>[];

/** Registers module m's commands; returns the function that removes them. */
export function registerSatinToolCommands(): () => void {
  const offs = SATIN_TOOL_COMMANDS.map((c) => registerCommand(c));
  return () => offs.forEach((off) => off());
}
