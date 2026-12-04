// Corrections of build 0.3.0-3, third part (Signor Poletti, 04/12; module w's notes while
// writing the wiki), items 1–5 and 7–9.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import itF from "../i18n/filum/it.json";
import enF from "../i18n/filum/en.json";
import it from "./it.json";
import en from "./en.json";
import { emptyDoc, useStore } from "../../store";
import type { PlanData } from "../../types";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { registerDrawingTool } from "./registry";
import { setLanguage } from "./i18n";
import { shownThreadName, withShownThreadNames } from "./engineThreads";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const I = itF as Record<string, string>;
const E = enF as Record<string, string>;
const C = { it: it as Record<string, string>, en: en as Record<string, string> };

// --- 1 Shift+0 by the physical key
const app = src("App.tsx");
check(/if \(k === "0" \|\| k === "\)" \|\| e\.code === "Digit0" \|\| e\.code === "Numpad0"\) return fit\(e\.shiftKey \? "design" : "hoop"\);/.test(app), "1 Shift+0 fits the design by the physical key (Italian: Shift+0 gives «=»)");
check(app.indexOf('e.code === "Digit0"') < app.indexOf('if (k === "+" || k === "=") return zoomBy(1.25);'), "checked before «=» (zoom in)");
check(/mod && \(k === "8" \|\| e\.code === "Digit8"\)/.test(app), "the other Shift+number shortcut (Ctrl+Alt+Shift+8) already reads the physical key");

// --- 2 no HUS in batch lettering
check(/const QUICK_FORMATS = \["pes", "dst", "jef", "exp", "vp3", "xxx", "svg"\];/.test(src("components", "LetteringTools.tsx")), "2 batch lettering: no HUS");

// --- 3 no .FILUM written; .filum still opened
const xp = src("components", "ExportDialog.tsx");
check(/const PROJECT = \["svg"\];/.test(xp) && /const NOT_WRITTEN = \["filum"\];/.test(xp) && !/FILUM/.test(xp.replace(/NOT_WRITTEN|\.FILUM among/g, "")), "3 export: no .FILUM button");
check(/!NOT_WRITTEN\.includes\(f\.extension\)/.test(xp) && /writtenFormat\(localStorage\.getItem\("filum\.format"\)\)/.test(xp) && /v\.filter\(\(x\) => !NOT_WRITTEN\.includes\(x\)\)/.test(xp), "not among the machine formats, not as the saved default, not in a saved ZIP");
check(!/th === "filum"/.test(src("components", "ExportExtras.tsx")), "the ZIP list has no project file");
const prefs = src("components", "SettingsDialog.tsx");
check(/"edr", "inf", "svg"\]\.map/.test(prefs) && !/"svg", "filum"\]/.test(prefs), "Preferences: .filum not among the default formats");
const actions = src("lib", "actions.ts");
check(/ext === "filum"/.test(actions) && /extensions: \["filum"\]/.test(actions), "a .filum file still opens");

// --- 4 «Stop dopo»
check(I["filum.pannelli.stop_after"] === "Stop dopo" && I["filum.finestre.foglio_stop_after"] === "Stop dopo?" && !Object.values(I).some((v) => /Fermata dopo/.test(v)), "4 «Stop dopo» everywhere");

// --- 5 English written in the code: through the catalogue
setLanguage("it");
check(/<Row label=\{t\("filum\.finestre\.knockdown"\)\}/.test(src("components", "Dock.tsx")) && !/"Knockdown"/.test(src("lib", "knockdown.ts")), "5 Knockdown: the panel and the new thread from the catalogue");
check(/coreT\("core\.cutwork\.needle", \{ name: o\.name, n: needle \+ 1 \}\)/.test(src("lib", "cutwork.ts")) && C.it["core.cutwork.needle"] === "{name} · ago {n}", "cutwork pieces: «· ago N»");
const opts = src("components", "ToolOptions.tsx");
check(/coreT\("core\.gradient\.help_mesh"\)/.test(opts) && /coreT\("core\.gradient\.help_linear"\)/.test(opts) && !/"Drag the ends/.test(opts), "the gradient tool's help");
check(/ensureThread\("#1f2a56", t\("filum\.pannelli\.navy"\)\)/.test(src("lib", "textOps.ts")) && I["filum.pannelli.navy"] === "Blu navy", "the spare thread: «Blu navy»");
check(!/\["end", "End"\]/.test(src("components", "Lettering.tsx")) && !/\["end", "End"\]/.test(src("components", "CommandsSection.tsx")), "«End» on a path: «Fine»");
const lt = src("components", "Lettering.tsx");
check(!/tatami: "Tatami"|cross: "Cross stitch"/.test(lt) && /const fillName = /.test(lt), "the Text panel's fill names from the catalogue");
const tools = src("components", "LetteringTools.tsx");
check(!/field\("(Name|Description|Licence|Original font)"/.test(tools) && !/label="Space"/.test(tools) && !/"ZIP archive"/.test(tools) && !/"ZIP archive"/.test(src("lib", "exportFiles.ts")), "the font card and the ZIP archive");
check(["name", "description", "licence", "original_font", "original_font_url"].every((k) => C.it[`core.font_info.${k}`] && C.en[`core.font_info.${k}`]) && C.it["core.files.zip"] === "Archivio ZIP", "their texts in it and en");
check(/coreT\("core\.route\.original", \{ name: o\.name \}\)/.test(src("lib", "autoRoute.ts")) && C.it["core.route.original"] === "{name} (originale)", "«(originale)»");
check(/coreT\("core\.guide\.line_break"\)/.test(src("canvas", "handles.ts")) && C.it["core.guide.line_break"] === "Linea guida · Maiusc: spezza la curva", "the guide line's label");
check(Object.entries(C.en).filter(([k]) => /^core\.(cutwork|gradient|font_info|files|route|guide)\./.test(k)).every(([k, v]) => C.it[k] && C.it[k] !== v || ["core.font_info.name"].includes(k) === false), "the new texts are translated");
// the engine's own threads, in the interface
const plan = { threads: [{ id: "knockdown", name: "Knockdown", color: "#fff" }, { id: "nova.applique", name: "Appliqué", color: "#ccc" }, { id: "t1", name: "Rosso", color: "#c00" }] } as unknown as PlanData;
const shown = withShownThreadNames(plan).threads.map((th) => th.name);
check(shown.join() === `${I["filum.finestre.knockdown"]},${I["filum.pannelli.applique"]},Rosso` && shown[1] === "Applicazione", `the engine's threads translated (${shown.join(", ")})`);
check(plan.threads[1].name === "Appliqué", "the plan the engine gave is not changed (the exported file keeps its names)");
check(shownThreadName({ id: "t1", name: "Rosso" }) === "Rosso", "the user's threads keep their names");
check(/const plan = withShownThreadNames\(engined\);/.test(src("store.ts")), "the store's plan uses it");

// --- 7 no leading space
check(I["filum.barre.optimise"] === "Ottimizza" && I["filum.finestre.optimise_stitch_order"] === "Ottimizza l'ordine di cucitura", "7 «Ottimizza» without a leading space");
check(E["filum.barre.optimise"] === " Optimise", "English as Filum");

// --- 8 the last two Layers texts
check(I["filum.pannelli.hide_the_layers_panel"] === "Nascondi il pannello sequenza e problemi" && I["filum.pannelli.resize_the_layers_panel"] === "Ridimensiona il pannello sequenza e problemi", "8 the two panel texts");
check(!Object.values(I).some((v) => /pannell[oi] dei livelli|Mostra i livelli|un livello è bloccato/i.test(v)), "no Italian text names the Layers panel (a layer of a blend or tartan stays «livello»)");

// --- 9 the modules' tools in the Tools menu, with their key
useStore.setState({ doc: emptyDoc() });
const offW = registerDrawingTool({ id: "x.wave", module: "x", label: "x.wave", key: "w", after: "satin", icon: () => null, onPointer: () => {} });
const offK = registerDrawingTool({ id: "x.knife", module: "x", label: "x.knife", key: "k", icon: () => null, onPointer: () => {} });
const menu = buildMenus().Tools as MenuItem[];
const labels = menu.map((m) => (typeof m === "string" ? m : `${m.label}${m.kbd ? `:${m.kbd}` : ""}${m.nova ? `@${m.nova}` : ""}`));
const at = labels.findIndex((l) => l.startsWith("x.wave"));
check(at > 0 && labels[at] === "x.wave:W@x" && labels[at - 1].startsWith(I["filum.menu.satin_column"]), `9 a tool with «after»: right after that Filum tool, with its key, marked (${labels[at]})`);
check(labels[labels.length - 1] === "x.knife:K@x" && labels[labels.length - 2] === "-", "a tool without «after»: at the end, after a separator");
(menu.find((m) => typeof m !== "string" && m.label === "x.wave") as Exclude<MenuItem, "-">).run!();
check(useStore.getState().tool === ("x.wave" as never), "the item picks the tool");
offW();
offK();
check(!(buildMenus().Tools as MenuItem[]).some((m) => typeof m !== "string" && m.nova === "x"), "removed: gone from the menu");

done("correzioni della build 0.3.0-3, terza parte");
