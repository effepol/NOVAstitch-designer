// «Dividi e dirigi» (the human decision-maker, 05/12): module m's «Direzioni» (key D) takes the place of Filum's «Stitch
// direction» through `replaces: "guides"` in registerDrawingTool. 1: without it everything is as today; 2: with
// it Filum's tool is gone from the rail, the menus, the shortcut list and the key D, the new tool stands in its
// place and Filum's ways to the old tool open the new one; 3: the guides saved in designs stay; 4: only one tool
// can take the place, and only of "guides".

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject } from "../../types";
import { isReplaced, railTools, registerDrawingTool, replacementOf, toolForKey, toolInPlaceOf } from "./registry";
import { setFilumShortcuts, shortcutGroups } from "./shortcuts";
import { ToolRail } from "../../components/Bars";
import { buildMenus, flattenMenus } from "../../components/menuModel";
import { addCatalog, setLanguage } from "./i18n";
import { t } from "../i18n/filum";
import { guidesOf, setGuides } from "../../lib/satinGuides";
import { defaultStitch } from "../../lib/geometry";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
setLanguage("en");
const Icon = () => null;
const RAIL_TIP = t("filum.barre.stitch_direction_d_drag_across");
const ROW = t("filum.finestre.stitch_direction_draw_guide_lines");
const MENU = t("filum.menu.stitch_direction");
// Filum's list as components/Dialogs.tsx gives it (its row D, between G and Esc; the window is not loaded here)
check(/\["G", t\("filum\.finestre\.gradient_drag_across_a_shape"\)\],[\s\S]{0,120}\["D", t\("filum\.finestre\.stitch_direction_draw_guide_lines"\)\],\s*\n\s*\["Esc"/.test(src("components", "Dialogs.tsx")), "Filum's shortcut list has the row «D  Stitch direction»");
setFilumShortcuts(() => [
  { group: "Everywhere", rows: [["?", "Keyboard shortcuts"]] },
  { group: "Tools", rows: [["G", "Gradient"], ["D", ROW], ["Esc", "Back to select"]] },
]);
const rail = () => renderToStaticMarkup(createElement(ToolRail));
const titles = (html: string) => [...html.matchAll(/<button[^>]*title="([^"]*)"/g)].map((m) => m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&"));
const menuLabels = (menu: string) => flattenMenus({ [menu]: buildMenus()[menu] }).map((x) => ({ label: x.item.label, nova: (x.item as { nova?: string }).nova }));
const shortcutRows = () => shortcutGroups().flatMap((g) => g.rows);
const pick = (tool: string) => {
  useStore.getState().setTool(tool as never);
  return useStore.getState().tool;
};

// 1 nothing registered: Filum's tool, as today
const before = { rail: rail(), rows: JSON.stringify(shortcutGroups()), stitch: JSON.stringify(menuLabels("Stitch")), tools: JSON.stringify(menuLabels("Tools")) };
check(!isReplaced("guides") && toolInPlaceOf("guides") === "guides" && replacementOf("guides") === undefined, "1 nothing registered: Stitch direction is Filum's");
check(titles(before.rail).includes(RAIL_TIP), "its button in the rail");
check(shortcutRows().some((r) => r[0] === "D" && r[1] === ROW), "its row «D» in the shortcut list");
check(menuLabels("Stitch").some((x) => x.label === MENU) && menuLabels("Tools").some((x) => x.label === MENU && !x.nova), "its items in the Stitch and Tools menus");
check(pick("guides") === "guides" && toolForKey("d") === undefined, "the tool and its key D are Filum's");
pick("select");

// 2 module m's tool in its place
addCatalog({ "test.direzioni": "Direzioni" }, { "test.direzioni": "Directions" });
const after = registerDrawingTool({ id: "test.after", module: "test", label: "test.direzioni", icon: Icon, after: "guides", onPointer: () => {} });
const off = registerDrawingTool({ id: "m.direzioni", module: "m", label: "test.direzioni", icon: Icon, key: "D", replaces: "guides", onPointer: () => {} });
check(isReplaced("guides") && toolInPlaceOf("guides") === "m.direzioni", "2 the key D of Filum's tool is free for the tool that replaces it");
const now = rail();
const tips = titles(now);
check(!tips.includes(RAIL_TIP), "Filum's button is gone from the rail");
const satinAt = tips.findIndex((x) => x.startsWith(t("filum.barre.satin_column_s_click_drag").slice(0, 12)));
check(tips[satinAt + 1] === "Directions (D)" && tips[satinAt + 2] === "Directions" && tips[satinAt + 3] === t("filum.barre.rectangle_r"), `the new tool stands in its place, then the tools that were after Stitch direction (${tips.slice(satinAt, satinAt + 4).join(" | ")})`);
check(/data-nova="m"[^>]*title="Directions \(D\)"/.test(now), "marked with its module");
check(railTools().after.get("guides")?.[0]?.id === "m.direzioni" && !railTools().end.some((d) => d.id === "m.direzioni"), "in the registry's rail: first in Stitch direction's place");
check(toolForKey("d")?.id === "m.direzioni" && /if \(TOOL_KEYS\[k\] && !e\.altKey && !isReplaced\(TOOL_KEYS\[k\]\)\) \{/.test(src("App.tsx")), "the key D picks the new tool (App.tsx leaves Filum's letter to it)");
check(pick("guides") === "m.direzioni", "Filum's ways to Stitch direction (setTool(\"guides\")) open the new tool");
check(/tool !== toolInPlaceOf\("guides"\)/.test(src("components", "SatinGuides.tsx")) && /onClick=\{\(\) => useStore\.getState\(\)\.setTool\("guides"\)\}/.test(src("components", "SatinGuides.tsx")), "the satin panel's «Edit» opens it too");
pick("select");
const rows = shortcutRows();
check(!rows.some((r) => r[1] === ROW), "Filum's row is gone from the shortcut list (window and PDF)");
const at = JSON.parse(before.rows).flatMap((g: { rows: string[][] }) => g.rows).findIndex((r: string[]) => r[1] === ROW);
check(JSON.stringify(rows[at]) === JSON.stringify(["D", "Directions", "m"]), "the new tool's row «D» in its place, marked with its module");
check(rows.filter((r) => r[1] === "Directions").length === 1, "once");
check(!menuLabels("Stitch").some((x) => x.label === MENU), "the Stitch menu item is gone");
const tools = menuLabels("Tools");
check(!tools.some((x) => x.label === MENU) && tools.some((x) => x.label === "Directions" && x.nova === "m"), "in the Tools menu the new tool's item is in its place");
check(tools.filter((x) => x.label === "Directions" && x.nova === "m").length === 1, "once, not again at the end");

// 3 the guides saved in a design stay, with their handles
const satin = { id: "s1", name: "s", thread: "t", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ nodes: [{ p: [0, 0] }, { p: [20, 0] }], closed: false }, { nodes: [{ p: [0, 4] }, { p: [20, 4] }], closed: false }], stitch: { ...defaultStitch("satin"), guides: [[[5, -1], [5, 5]]] } } as unknown as DesignObject;
useStore.setState({ doc: { ...emptyDoc(), objects: [satin] } });
check(guidesOf(useStore.getState().doc.objects[0]).length === 1, "3 a design's saved guides stay as they are");
setGuides("s1", [...guidesOf(satin), [[15, -1], [15, 5]]]);
check(guidesOf(useStore.getState().doc.objects[0]).length === 2, "and are edited as before (lib/satinGuides: the new tool uses Filum's guides)");
useStore.getState().undo();
check(guidesOf(useStore.getState().doc.objects[0]).length === 1, "one undo step");

// 4 only one tool, and only in place of "guides"
const refused = (f: () => unknown) => {
  try {
    f();
    return false;
  } catch {
    return true;
  }
};
check(refused(() => registerDrawingTool({ id: "x.other", module: "x", label: "x", icon: Icon, replaces: "guides", onPointer: () => {} })), "4 a second tool in the same place is refused");
check(refused(() => registerDrawingTool({ id: "x.pen", module: "x", label: "x", icon: Icon, replaces: "pen", onPointer: () => {} })), "only Stitch direction can be replaced");
check(refused(() => registerDrawingTool({ id: "x.p", module: "x", label: "x", icon: Icon, key: "P", replaces: "guides", onPointer: () => {} })), "a key of another Filum tool stays refused");

// removed: as before
off();
after();
check(rail() === before.rail && JSON.stringify(shortcutGroups()) === before.rows && JSON.stringify(menuLabels("Stitch")) === before.stitch && JSON.stringify(menuLabels("Tools")) === before.tools, "removed: rail, shortcut list and menus as before");
check(pick("guides") === "guides", "and Stitch direction is Filum's again");

done("direzioni");
