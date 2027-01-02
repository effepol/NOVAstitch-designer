// Module m (Satin tools) starts here: module 0 finds this file and calls install() once.
// The commands, the two canvas tools through module 0's drawing tool registry, the
// «Dividi e dirigi» panel, and module 0's hooks: a double click on a group's piece
// reopens its lines; after an SVG import every detached outline (with
// its counters) is an object of its own; after an edit the groups whose start and end
// the program chose follow their neighbours (same undo step); a group made again gets the
// «fratello minore»'s route when it is at zero (rev 2219–2220, same undo step).

import { registerGuides } from "./guideUi";
import { createElement } from "react";
import { registerEditPass, registerImportStep, registerObjectDoubleClick, registerPanel } from "../core/registry";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { registerSatinToolCommands } from "./commands";
import { changeGroup, registerSatinTools } from "./tools";
import { registerPen } from "./penDraw";
import { registerCornerTool } from "./cornerTool";
import { registerFormeUi } from "./formeUi";
import { SplitIcon } from "./icons";
import { editLines, SplitPanel } from "./SplitPanel";
import { followHandEdits, newFirstUnderlay, refreshAutoEnds, remadeOldGroups, splitGroupOf } from "./group";
import { separateParts } from "./parts";
import { brotherWatch, optimizerCommits } from "./fratelloWatch";
import { setGroupEndsRunner } from "../sequence/groupEnds";
import { justMadeGroup, setBrotherFirst, setSplitTransport, workerTransport } from "./splitRun";
import type { StitchDocument } from "../../types";
import "./texts";
import { registerSnapButtons } from "./zonaAlta";
import { registerImportSvgCommand } from "./importaSvg";

/** Module m's commands and tools; returns the function that removes them. */
export function installSatinTools(): () => void {
  const offs = [
    registerSatinToolCommands(),
    registerSatinTools(),
    // B138: the pen, right after Satin (its double-click after «Dividi e dirigi»'s: a piece of a group opens the group)
    registerPen(),
    // «Angoli» (rev 2267): one corner at a time, a click turns its style
    registerCornerTool(),
    // operazioni fra forme (rev 2268, 2276): the selection bar's buttons, A and B on the canvas, Filum's booleans
    registerFormeUi(),
    // rev 2344: the snaps in the title bar's zone
    registerSnapButtons(),
    // rev 2357: the import command for the Assistant
    registerImportSvgCommand(),
    // guide dai righelli (rev 2333, 2336): drawn, moved, and the snapped point's pink cross
    registerGuides(),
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
      pass: (change) => {
        // «Ottimizza disegno», «De-ottimizza»: the design judged (or the one before) is kept as it is, groups too (0, 27/12)
        if (optimizerCommits()) return change.after;
        // a group changed by hand unlinks, moved as a whole it follows (04/12); then the program's starts and ends
        const hand = followHandEdits(change);
        if (hand.unlinked) queueMicrotask(() => useStore.getState().toast(t("m.split.unlinked")));
        const after = hand.doc;
        // B40: the group Enter is putting in the design, planned on the design as it is, is left as its plan made it
        const out = refreshAutoEnds(after, justMadeGroup());
        if (remadeOldGroups(after, out)) queueMicrotask(() => useStore.getState().toast(t("m.split.oldRules")));
        return out;
      },
    }),
    firstUnderlayNotice(),
    // the «fratello minore» (rev 2219–2220): a group made again gets the brother's route off the main thread
    brotherWatch(),
    // B40: «Dividi e dirigi»'s Enter in a worker, in the app (Vite); in Node (the tests) on the main thread, at once
    typeof import.meta.env !== "undefined" ? setSplitTransport(workerTransport()) : () => {},
    // B123.2 (rev 2879): a group's S and E moved on the design or in the sequence panel, made again in the worker as well
    typeof import.meta.env !== "undefined" ? (setGroupEndsRunner((e) => changeGroup(e.group, { start: e.start, end: e.end }, true)), () => setGroupEndsRunner(null)) : () => {},
    // and its brother's route asked before it goes on the design: one number of stitches, the final one
    typeof import.meta.env !== "undefined" ? setBrotherFirst(true) : () => {},
  ];
  return () => offs.forEach((off) => off());
}

/**
 * A group asking for all its underlays first (SplitGroup.underlay "first", 06/12): sewn piece by
 * piece for now, and the user is told once a session for each such group, when a design opened or
 * changed has it.
 */
function firstUnderlayNotice(): () => void {
  const told = new Set<string>();
  const look = (doc: StitchDocument) => {
    if (newFirstUnderlay(doc, told).length) queueMicrotask(() => useStore.getState().toast(t("m.split.underlayFirst")));
  };
  look(useStore.getState().doc);
  return useStore.subscribe((s, prev) => {
    if (s.doc !== prev.doc) look(s.doc);
  });
}

export function install(): void {
  installSatinTools();
}
