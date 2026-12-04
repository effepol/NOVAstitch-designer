// Corrections of build 0.3.0-3, second part (Signor Poletti, 03/12): item 6 (the Italian
// texts that still named the Layers panel) and module w's reports.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import itF from "../i18n/filum/it.json";
import enF from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";
import it from "./it.json";
import en from "./en.json";
import { DETAIL, DIGITIZE_DEFAULTS, detailOf } from "../../lib/digitizePresets";
import { itemAspect, libraryItems, setLibrary } from "../edit/library";
import { chooseItem } from "../edit/LibraryPanel";
import { installLibrary } from "../edit/installLibrary";
import { menuItems } from "./registry";
import { isPanelOpen } from "./openPanels";
import { withNudgeSteps, type ShortcutGroup } from "./shortcuts";
import { setLanguage } from "./i18n";
import { useStore } from "../../store";
import { DEFAULT_PREFS } from "../../lib/prefs";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const I = itF as Record<string, string>;
const E = enF as Record<string, string>;
const C = { it: it as Record<string, string>, en: en as Record<string, string> };

// --- item 6: no Italian text names a Layers panel any more
check(!Object.values(I).some((v) => /\bLivelli\b/.test(v)), "6 no Italian text names the Layers panel");
check(I["filum.barre.lock_the_picture_stays_put"].includes("Sequenza ▸ Immagini") && I["filum.menu.layers_panel"] === "Pannello sequenza e problemi", "the picture is unlocked in Sequenza ▸ Immagini; the left panel is «sequenza e problemi»");

// --- w: Curvature shows its own name and help
const ctx = src("components", "Bars.tsx");
check(!/tool === "curve"\) return <ToolOptionsBar tool="pen"/.test(ctx) && /tool === "curve" \|\| tool === "freehand"/.test(ctx), "w Curvature: its own options bar, not the Pen's");
const opts = src("components", "ToolOptions.tsx");
check(/tool === "curve" \? t\("filum\.menu\.curvature"\)/.test(opts) && /tool === "curve" \? t\("filum\.barre\.curve_hint\.none"\)/.test(opts), "its name and its help");

// --- w: the Rectangle's hint points to Path ▸ Effects ▸ Round corners
check(I["filum.barre.drag_to_draw_shift_square"].includes("Tracciato ▸ Effetti ▸ Arrotonda gli angoli") && E["filum.barre.drag_to_draw_shift_square"].includes("Path ▸ Effects ▸ Round corners") && "filum.barre.drag_to_draw_shift_square" in eccezioni.chiavi, "w Rectangle: «Tracciato ▸ Effetti ▸ Arrotonda gli angoli» (key exception)");
check(/label: t\("filum\.menu\.effects"\)[\s\S]{0,200}EFFECTS/.test(src("components", "menuModel.ts")) && I["filum.finestre.effetto.corners.label"] === "Arrotonda gli angoli", "Round corners is in the Effects submenu");

// --- w: new objects' names in the current language
const canvas = src("canvas", "Canvas.tsx");
check(!/, "(Satin|Fill|Running)"\)/.test(canvas) && !/"Rounded rectangle"|`\$\{so\.sides\}-gon`/.test(canvas), "w names: no English names written in Canvas.tsx");
const names = ["satin", "fill", "running", "ellipse", "rectangle", "rounded_rectangle", "polygon", "star"];
check(names.every((k) => C.it[`core.names.${k}`] && C.en[`core.names.${k}`]), "in module 0's catalogue, it and en");
check(C.en["core.names.running"] === "Running" && C.en["core.names.polygon"] === "{n}-gon" && C.en["core.names.star"] === "{n}-point star", "English as Filum");
check(C.it["core.names.fill"] === "Riempimento" && C.it["core.names.star"] === "Stella a {n} punte", "Italian: «Riempimento», «Stella a 5 punte»");

// --- w: the digitizer's waiting messages
const dz = src("components", "DigitizeDialog.tsx");
check(!/setBusy\("[A-Z]/.test(dz) && (dz.match(/setBusy\(.*coreT\("core\.digitize\.busy\./g) ?? []).length >= 7, "w digitizer: no waiting message written in English");
check(C.it["core.digitize.busy.building_stitches"] === "Costruisco i punti…" && C.en["core.digitize.busy.building_stitches"] === "Building stitches…", "«Costruisco i punti…» / «Building stitches…»");

// --- w: «Ripristina tutto» back to the defaults; the defaults read «Normale»
check(/onClick=\{\(\) => setSettings\(\{ \.\.\.DEFAULTS \}\)\} title=\{t\("filum\.digitalizza\.all_settings_back_to_the"\)\}/.test(dz) && !/setSettings\(presetSettings\("logo"\)\)/.test(dz), "w «Ripristina tutto»: the defaults, not the Logo preset");
check(DIGITIZE_DEFAULTS.maxPixels === DETAIL.normal.maxPixels && detailOf(DIGITIZE_DEFAULTS) === "normal", `w the defaults' detail is «Normale» (${DIGITIZE_DEFAULTS.maxPixels} px)`);

// --- w: «Nessuno» for Border (and Outlines)
check(C.it["core.digitize.none_m"] === "Nessuno" && C.en["core.digitize.none_m"] === "None", "w «Nessuno» / «None»");
check(/set\(\{ outline: v \}\)\}[\s\S]{0,200}\["none", coreT\("core\.digitize\.none_m"\)\]/.test(dz), "the Border uses it");

// --- w: the shortcuts window (and PDF) shows the Preferences' arrow steps
const filumRows = (): ShortcutGroup[] => [{ group: "x", rows: [["Arrows (Shift)", E["filum.finestre.nudge_0_5_mm_5"]], ["Arrows (Shift)", E["filum.finestre.nudge_the_points_0_1"]]] }];
setLanguage("en");
useStore.setState({ prefs: { ...DEFAULT_PREFS } });
check(withNudgeSteps(filumRows())[0].rows.map((r) => r[1]).join(" | ") === `${E["filum.finestre.nudge_0_5_mm_5"]} | ${E["filum.finestre.nudge_the_points_0_1"]}`, "w shortcuts: at the default steps Filum's own rows");
useStore.setState({ prefs: { ...DEFAULT_PREFS, nudge: 1, nudgeBig: 10, nodeNudge: 0.2 } });
let rows = withNudgeSteps(filumRows())[0].rows.map((r) => r[1]);
check(rows[0] === "Nudge by 1 mm (Shift: 10 mm)" && rows[1] === "Nudge the points by 0.2 mm (Shift: 1 mm)", `with other steps the Preferences' values (${rows.join(" | ")})`);
setLanguage("it");
rows = withNudgeSteps([{ group: "x", rows: [["Frecce", I["filum.finestre.nudge_the_points_0_1"]]] }])[0].rows.map((r) => r[1]);
check(rows[0] === "Sposta i punti di 0,2 mm (Maiusc: 1 mm)", `in Italian with a comma (${rows[0]})`);
useStore.setState({ prefs: { ...DEFAULT_PREFS } });
check(/const own = withNudgeSteps\(withToolKeys\(filum\(\)\)\);/.test(src("nova", "core", "shortcuts.ts")), "shortcutGroups() uses it: the window and the PDF");

// --- w: the pivot's hint
check(/Alt/.test(I["filum.barre.pivot_for_rotating_and_scaling"]) && /scaling with Alt/.test(E["filum.barre.pivot_for_rotating_and_scaling"]) && "filum.barre.pivot_for_rotating_and_scaling" in eccezioni.chiavi, "w pivot: scaling around it only with Alt (key exception)");
check(/const \[ax, ay\] = e\.altKey \? d\.pivot : opp;/.test(canvas), "as the canvas does it");

// --- w: the library asks first; the circle stays round
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
const item = (id: string, more = {}) => ({ id, kind: "svg" as const, file: `${id}.svg`, name: { it: id, en: id }, license: "CC0-1.0", author: "x", ...more });
const off = installLibrary({ manifest: { schemaVersion: 1, items: [item("rect", { cornerRadius: true }), item("circle"), item("oval")] }, files: { "rect.svg": svg('<rect x="0" y="0" width="100" height="100"/>'), "circle.svg": svg('<circle cx="50" cy="50" r="50"/>'), "oval.svg": svg('<ellipse cx="50" cy="50" rx="50" ry="25"/>') } });
check(libraryItems().length === 3, "the test library");
check(Math.abs((itemAspect("circle") ?? 0) - 1) < 0.01 && Math.abs((itemAspect("oval") ?? 0) - 2) < 0.01 && itemAspect("rect") === null, "the shapes' own proportions (the rectangle's are free)");
const mi = menuItems().find((m) => m.id === "f.library.insert")!;
mi.run();
check(isPanelOpen("f.patch") || !src("nova", "edit", "installLibrary.ts").includes("insertChosen"), "w library: the menu opens the Library, it does not insert");
check(/run: \(\) => openPanel\("f\.patch"\)/.test(src("nova", "edit", "installLibrary.ts")), "the menu item opens the Patch panel");
chooseItem("circle");
const panelSrc = src("nova", "edit", "LibraryPanel.tsx");
check(/onChange=\{\(e\) => chooseItem\(e\.target\.value\)\}/.test(panelSrc), "choosing a shape goes through chooseItem");
off();
setLibrary({ schemaVersion: 1, items: [] }, {});

// --- w: «Dividi» enabled by the same rule in the menu and the bar
const menu = src("components", "menuModel.ts");
check(/divide_into_regions"\)[^\n]*disabled: builderTargets\(\)\.length < 2/.test(menu) && /disabled=\{n < 2\} onClick=\{\(\) => void divideSelection\(\)\}/.test(opts) && /const n = builderTargets\(\)\.length;/.test(opts), "w «Dividi»: menu and bar, the same rule (two or more closed fills)");

done("correzioni della build 0.3.0-3, seconda parte");
