// Click on objects with Select (il decisore umano, 03/12, «Correzioni della build 0.3.0-2», point 4):
// Ctrl/Cmd+click adds or removes like Shift+click (the whole group or lettering); Shift as before;
// Alt+click picks one object inside a group; Alt near the pivot, Alt-drag copy and Ctrl on the side
// handles (skew) stay as they are; no key: as today.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { clickSelection } from "./clickSelect";
import en from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";

const none = { shift: false, ctrl: false, alt: false };
const ctrl = { ...none, ctrl: true };
const shift = { ...none, shift: true };
const alt = { ...none, alt: true };
const G = ["g1", "g2", "g3"]; // a group

// no key: as today
check(clickSelection([], "a", ["a"], none).ids.join() === "a", "no key: the object");
check(clickSelection(["x"], "g2", G, none).ids.join() === "g1,g2,g3", "no key, a piece of a group: the whole group, instead of the selection");
check(clickSelection(["g1", "g2", "g3", "x"], "g2", G, none).ids.join() === "g1,g2,g3,x", "no key on something selected: the selection stays (to drag it)");

// Ctrl/Cmd: like Shift
check(clickSelection(["x"], "a", ["a"], ctrl).ids.join() === "x,a", "Ctrl+click on an object not selected adds it");
check(clickSelection(["x", "a"], "a", ["a"], ctrl).ids.join() === "x", "Ctrl+click on a selected object removes it");
check(clickSelection(["x"], "g2", G, ctrl).ids.join() === "x,g1,g2,g3", "Ctrl+click on a piece of a group adds the whole group");
check(clickSelection(["x", "g1", "g2", "g3"], "g3", G, ctrl).ids.join() === "x", "…and on a selected group removes it all");
for (const [sel, hit, grp] of [[["x"], "a", ["a"]], [["x", "a"], "a", ["a"]], [["x"], "g2", G], [["x", ...G], "g3", G]] as [string[], string, string[]][])
  check(clickSelection(sel, hit, grp, shift).ids.join() === clickSelection(sel, hit, grp, ctrl).ids.join(), `Shift+click as before, the same as Ctrl+click (${sel.join("+")} · ${hit})`);
check(clickSelection(["x"], "g2", G, { ...ctrl, alt: true }).ids.join() === "x,g1,g2,g3", "Ctrl with Alt: still adds the whole group");

// Alt: one object inside a group
check(clickSelection(["x"], "g2", G, alt).ids.join() === "g2" && clickSelection(["x"], "g2", G, alt).altPick === undefined, "Alt+click on a piece of a group selects only that piece");
const held = clickSelection(G, "g2", G, alt);
check(held.ids.join() === "g1,g2,g3" && held.altPick === "g2", "Alt on a piece of a selected group: the group stays for an Alt-drag copy; released without dragging, only that piece");

// the canvas
const canvas = readFileSync(path.join(process.cwd(), "src", "canvas", "Canvas.tsx"), "utf8");
check(/const \{ ids, altPick \} = clickSelection\(s\.selection, hit\.id, unitIds\(s\.doc, hit\), \{ shift: e\.shiftKey, ctrl: e\.ctrlKey \|\| e\.metaKey, alt: e\.altKey \}\);/.test(canvas), "the canvas uses this rule for a click on an object (Ctrl or Cmd)");
check(/if \(d\.kind === "move" && d\.altPick && !d\.moved\) s\.select\(\[d\.altPick\]\);/.test(canvas), "released without dragging after Alt on a selected piece: only that piece");
const before = canvas.slice(0, canvas.indexOf("const { ids, altPick } = clickSelection"));
check(/if \(e\.altKey && dist\(p, pv\) < tol \* 1\.2\)/.test(before) && /if \(\(e\.ctrlKey \|\| e\.metaKey\) && hi % 2 === 1\)/.test(before), "Alt near the pivot moves it and Ctrl on the side handles skews, before the click on objects (unchanged)");
check(/e\.altKey \? t\("filum\.barre\.copy"\)/.test(canvas), "Alt during the drag still copies");
check(/Alt-click picks one inside/.test((en as Record<string, string>)["filum.messaggi.grouped_v1_items_ctrl_click"]) && "filum.messaggi.grouped_v1_items_ctrl_click" in eccezioni.chiavi, "the message after grouping says Alt-click (key exception)");

done("clic sugli oggetti: Ctrl come Maiuscolo, Alt un pezzo del gruppo");
