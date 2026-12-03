// Module m (Satin tools) starts here: module 0 finds this file and calls install() once.
// The commands, the two canvas tools through module 0's drawing tool registry, the
// «Dividi e dirigi» panel, and module 0's hooks: a double click on a group's piece
// reopens its lines; after an SVG import every detached outline (with
// its counters) is an object of its own; after an edit the groups whose start and end
// the program chose follow their neighbours (same undo step).

import { createElement } from "react";
import { registerEditPass, registerImportStep, registerObjectDoubleClick, registerPanel } from "../core/registry";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { registerSatinToolCommands } from "./commands";
import { registerSatinTools } from "./tools";
import { SplitIcon } from "./icons";
import { editLines, SplitPanel } from "./SplitPanel";
import { refreshAutoEnds, remadeOldGroups, splitGroupOf } from "./group";
import { separateParts } from "./parts";
import "./texts";

/** Module m's commands and tools; returns the function that removes them. */
export function installSatinTools(): () => void {
  const offs = [
    registerSatinToolCommands(),
    registerSatinTools(),
    registerPanel({ id: "m.split", module: "m", title: "m.split.panel.title", order: 70, icon: SplitIcon, render: () => createElement(SplitPanel) }),
    registerObjectDoubleClick({
      id: "m.split.editLines",
      module: "m",
      onDoubleClick: (o) => {
        const g = splitGroupOf(useStore.getState().doc, o.id);
        if (!g || !g.pieceIds.includes(o.id)) return false;
        editLines(o.id);
        return true;
      },
    }),
    registerImportStep({ id: "m.separateParts", module: "m", step: (objects, { doc }) => separateParts({ ...doc, objects }).objects }),
    registerEditPass({
      id: "m.refreshAutoEnds",
      module: "m",
      pass: ({ after }) => {
        const out = refreshAutoEnds(after);
        if (remadeOldGroups(after, out)) queueMicrotask(() => useStore.getState().toast(t("m.split.oldRules")));
        return out;
      },
    }),
  ];
  return () => offs.forEach((off) => off());
}

export function install(): void {
  installSatinTools();
}
