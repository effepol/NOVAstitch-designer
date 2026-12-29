// Interface of 0.3 (the human decision-maker, 02/12; tests i3.1 and i3.6):
// i3.1 the app colour in the appearance settings is «Rosso» / «Red» (it fits its box);
// i3.6 the thread colours in the bottom bar: «+»; the selection's colour shown as
//      active; a click without a selection makes the colour active; a click with
//      objects selected recolours them (one undo) and makes it active; the click
//      no longer selects the colour's objects; double-click opens the thread colours.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { clickThread, shownActiveThread, threadAdded } from "./threadBar";
import itF from "../i18n/filum/it.json";
import enF from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";
import it from "./it.json";
import en from "./en.json";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");

// --- i3.1
check((itF as Record<string, string>)["filum.finestre.filum_violet"] === "Rosso" && (enF as Record<string, string>)["filum.finestre.filum_violet"] === "Red", "i3.1 the app colour is «Rosso» / «Red»");
check("filum.finestre.filum_violet" in eccezioni.chiavi && ["finestra/settings", "finestra/settings/appearance"].every((id) => (eccezioni.schermate as Record<string, { oggi?: string }[]>)[id]?.every((v) => v.oggi === "Red")), "eccezioni-i3.json says so (the key and the two settings screens)");
check(["Rosso", "Red"].every((x) => x.length <= 6), "short enough for its box (the other colours' names are one word too)");

// --- i3.6
const obj = (id: string, thread: string): DesignObject =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const doc = (): StitchDocument => ({
  ...emptyDoc(),
  threads: [
    { id: "A", name: "Rosso", color: "#cc0000", brand: "", code: "" },
    { id: "B", name: "Blu", color: "#0000cc", brand: "", code: "" },
  ],
  objects: [obj("o1", "A"), obj("o2", "A"), obj("o3", "B")],
});
useStore.setState({ doc: doc(), selection: [], past: [], future: [], activeThread: null });
clickThread("B");
let s = useStore.getState();
check(s.activeThread === "B" && s.selection.length === 0 && s.past.length === 0, "i3.6 a click without a selection: the active colour for the next object, nothing selected, nothing to undo");
check(shownActiveThread(s) === "B", "shown as active");

useStore.setState({ selection: ["o1", "o2"] });
s = useStore.getState();
check(shownActiveThread(s) === "A", "objects of one colour selected: that colour is shown as active");
useStore.setState({ selection: ["o1", "o3"] });
check(shownActiveThread(useStore.getState()) === "B", "two colours selected: the active thread stays shown");

useStore.setState({ selection: ["o1", "o2"] });
clickThread("B");
s = useStore.getState();
check(s.doc.objects.filter((o) => o.thread === "B").length === 3 && s.activeThread === "B", "a click with objects selected: they take that colour, which becomes active");
check(s.selection.join() === "o1,o2", "the selection stays the same (the click does not select the colour's objects)");
check(s.past.length === 1, "one undo step");
s.undo();
check(useStore.getState().doc.objects.filter((o) => o.thread === "A").length === 2, "one undo brings the colours back");

useStore.setState({ selection: ["o3"], past: [] });
clickThread("B");
check(useStore.getState().past.length === 0, "the selection is already that colour: nothing to undo");

threadAdded("A");
check(useStore.getState().activeThread === "A", "«+»: the new thread becomes active");

const bar = src("components", "BottomBar.tsx");
check(/onClick=\{\(\) => clickThread\(th\.id\)\}/.test(bar) && !/s\.select\(s\.doc\.objects\.filter\(\(o\) => o\.thread === th\.id\)/.test(bar), "the bar: the click recolours or sets the active colour, it no longer selects");
check(/onDoubleClick=\{\(\) => useStore\.getState\(\)\.setDialog\("threads"\)\}/.test(bar), "double-click: the thread colours");
check(/<AddThread \/>/.test(bar) && /export function AddThread\(\)[\s\S]{0,600}<ThreadPopover anchor=\{plus\.current\} onPick=\{threadAdded\}/.test(src("components", "ThreadPicker.tsx")), "«+» with the same popover as the stitch options");
check(/shownActive === th\.id \? "active"/.test(bar), "the active colour is shown from the selection");
check(typeof it["core.threads.add"] === "string" && typeof en["core.threads.add"] === "string", "the «+» text in module 0's catalogue");
check(!(enF as Record<string, string>)["filum.barre.thread_click"].includes("select its objects") && "filum.barre.thread_click" in eccezioni.chiavi, "the swatch's tooltip says what the click does now (key exception)");

done("interfaccia 0.3, colori");
