// Module b — selecting rows with the keys, as on the design (contract, «Correzioni della build
// 0.3.0-2» point 4, 03/12): Ctrl/Cmd+click or Shift+click adds a row or takes it away; a click
// without keys selects only that row; groups (the «Dividi e dirigi» ones too) go whole.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { letterA, A_CUTS } from "../satin-tools/fixtures";
import { panelRows } from "./rows";
import { rowClick } from "./SequencePanel";
import { obj, poly } from "./corpus";
import "../satin-tools/texts";

const s = () => useStore.getState();
const off = registerSatinToolCommands();
const line = (id: string, x: number, group?: string): DesignObject => ({ ...obj(id, defaultStitch("running"), [poly([[x, -10], [x + 10, -10]], false)]), thread: "T1", ...(group ? { group } : {}) });
const CTRL = { ctrlKey: true, metaKey: false, shiftKey: false };
const CMD = { ctrlKey: false, metaKey: true, shiftKey: false };
const SHIFT = { ctrlKey: false, metaKey: false, shiftKey: true };
const NONE = { ctrlKey: false, metaKey: false, shiftKey: false };
const sel = () => [...s().selection].sort().join(",");

s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [line("A", 0), line("B", 20), line("C", 40), line("D", 60)] });
s().select([]);
for (const [name, keys] of [["Ctrl", CTRL], ["Cmd", CMD], ["Shift", SHIFT]] as const) {
  rowClick(["A"], NONE);
  rowClick(["B"], keys);
  rowClick(["C"], keys);
  check(sel() === "A,B,C", `${name}+click on three rows one after the other: all three selected (${sel()})`);
  rowClick(["B"], keys);
  check(sel() === "A,C", `${name}+click again on the second: taken away (${sel()})`);
}
rowClick(["D"], NONE);
check(sel() === "D", `a click without keys: only that row (${sel()})`);
rowClick(["A"], CTRL);
rowClick(["A"], NONE);
check(sel() === "A", "a click without keys on a selected row among others: only it stays");
check(s().selection === useStore.getState().selection, "the selection is the store's: the one the design shows");

// a group of Filum's and a «Dividi e dirigi» group: added and taken away whole
s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [line("L", -20), letterA(), line("G1", 20, "G"), line("G2", 40, "G")] });
runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: null, end: null });
{
  const rows = panelRows(s().doc);
  const split = rows.find((r) => r.kind === "object" && !!r.row.split);
  const head = rows.find((r) => r.kind === "group");
  const splitIds = split?.kind === "object" ? split.row.ids : [];
  const headIds = head?.kind === "group" ? head.g.ids : [];
  check(splitIds.length > 2 && headIds.length === 2, `a split group row and a group header (${splitIds.length}, ${headIds.length} objects)`);
  rowClick(["L"], NONE);
  rowClick(splitIds, CTRL);
  check(s().selection.length === 1 + splitIds.length && splitIds.every((id) => s().selection.includes(id)), "Ctrl+click on the split group's row: all its pieces and links added");
  rowClick(headIds, SHIFT);
  check(s().selection.length === 1 + splitIds.length + 2, "Shift+click on a group's header: the whole group added");
  rowClick(splitIds, CTRL);
  check(sel() === ["G1", "G2", "L"].join(","), `Ctrl+click again on the split group: taken away whole (${sel()})`);
}

off();
done("selecting rows with the keys, as on the design");
