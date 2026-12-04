// Corrections of build 0.3.0-3, fourth part (Signor Poletti, 04/12): item 6 (text limits), the
// causes reported and approved, and the names («Scritte», «Punto dritto» — never «filza» —,
// «Riordina i colori»).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import itF from "../i18n/filum/it.json";
import enF from "../i18n/filum/en.json";
import it from "./it.json";
import en from "./en.json";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { setLanguage, t as coreT } from "./i18n";
import { decimal } from "./numbers";
import { resetPreferences } from "./resetPreferences";
import { DEFAULT_PREFS } from "../../lib/prefs";
import { cutworkSegmentation } from "../../lib/cutwork";
import { defaultFill, defaultRunning, defaultSatin } from "../../lib/geometry";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const I = itF as Record<string, string>;
const E = enF as Record<string, string>;
const C = { it: it as Record<string, string>, en: en as Record<string, string> };

// --- 6 the same text limits in the bar and in the panel; the typed number keeps them too
const lt = src("components", "Lettering.tsx");
check(/<Num value=\{spec\.size\} unit="mm" step=\{0\.5\} min=\{2\} max=\{200\}/.test(lt) && /<Slider min=\{2\} max=\{200\} step=\{0\.5\} unit="mm" value=\{spec\.size\}/.test(lt), "6 size: 2–200 mm in the bar and in the panel");
check(/<Num value=\{spec\.letterSpacing\} unit="mm" step=\{0\.1\} min=\{-10\} max=\{50\}/.test(lt) && /<Slider min=\{-10\} max=\{50\} step=\{0\.1\} unit="mm" value=\{spec\.letterSpacing\}/.test(lt), "6 spacing: −10…50 mm in the bar and in the panel");
check(/<Num value=\{live \?\? value\} onChange=\{onChange\} unit=\{unit\} step=\{step\} min=\{min\} max=\{max\}/.test(src("components", "ui.tsx")), "6 the number next to every slider keeps the slider's limits");

// --- reset preferences: look (theme), hints, snapping (smart guides too) and arrow steps
useStore.setState({ doc: emptyDoc() });
const s0 = useStore.getState();
s0.setPrefs({ ...DEFAULT_PREFS, hints: false, nudge: 2 });
s0.setTheme("dark");
s0.setView({ smartGuides: false });
resetPreferences();
const s1 = useStore.getState();
check(s1.prefs.hints === true && s1.prefs.nudge === DEFAULT_PREFS.nudge && s1.theme === "light" && s1.view.smartGuides === true, "reset preferences: preferences, theme and smart guides back to the defaults");
check(/onClick=\{\(\) => resetPreferences\(\)\}/.test(src("components", "SettingsDialog.tsx")), "the button uses it");

// --- basting: «Nessuna» in the menu and in the panel (imbastitura is feminine)
const dock = src("components", "Dock.tsx");
check(/<option value="none">\{t\("filum\.menu\.none"\)\}<\/option>\s*<option value="box">\{t\("filum\.pannelli\.box_around_the_design"\)\}/.test(dock), "basting: the panel uses the menu's «Nessuna»");
check(I["filum.menu.none"] === "Nessuna" && E["filum.menu.none"] === E["filum.pannelli.none"], "«Nessuna» in Italian, «None» in English as before");

// --- cutwork: only running lines are cut
const obj = (id: string, stitch: DesignObject["stitch"]): DesignObject => ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch, paths: [{ closed: false, nodes: [{ p: [0, 0] }, { p: [20, 0] }, { p: [20, 20] }] }] });
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "t1", name: "a", color: "#000000", brand: "", code: "" }], objects: [obj("run", { type: "running", ...defaultRunning() }), obj("sat", { type: "satin", ...defaultSatin() }), obj("fil", { type: "fill", ...defaultFill() })] };
const cut = cutworkSegmentation(doc, ["run", "sat", "fil"]);
check(cut.objects.some((o) => o.id === "sat") && cut.objects.some((o) => o.id === "fil") && !cut.objects.some((o) => o.id === "run"), "cutwork: the satin and the fill stay whole, the running line is split");
check(cut.objects.filter((o) => o.stitch.type === "running" && "cutworkNeedle" in o.stitch).length >= 2, "…into pieces per needle");
check(cutworkSegmentation({ ...doc, objects: doc.objects.slice(1) }, ["sat", "fil"]).objects.length === 2, "only satins and fills selected: nothing changes");

// --- satin and freehand width: a visible label
const to = src("components", "ToolOptions.tsx");
check((to.match(/<span className="ctx-label">\{t\("filum\.barre\.width"\)\}<\/span>/g) ?? []).length === 2, "satin and freehand: «Larghezza» shown next to the width");
check(I["filum.barre.width"] === "Larghezza", "…in Italian «Larghezza»");

// --- decimal comma
setLanguage("it");
check(decimal(3) === "3,00" && decimal(12.25, 1) === "12,3" && decimal(-0.5) === "-0,50", "Italian: «3,00» with the comma");
setLanguage("en");
check(decimal(3) === "3.00" && decimal(1234.5, 1) === "1234.5", "English: as toFixed («3.00»), as in Filum 0.2.1");
const cv = src("canvas", "Canvas.tsx") + src("canvas", "handles.ts");
check(!/toFixed\(2\) \}\)|(mm|v1): [\w.[\]]+\.toFixed\(2\)/.test(cv) && (cv.match(/decimal\(/g) ?? []).length >= 8, "canvas hints and handles: millimetres through decimal()");
check(/coreT\("core\.commands\.point", \{ x: decimal\(one\[k\]!\[0\], 1\), y: decimal\(one\[k\]!\[1\], 1\) \}\)/.test(src("components", "CommandsSection.tsx")), "Commands: the start and end points through decimal()");
setLanguage("it");
check(coreT("core.commands.point", { x: decimal(12.5, 1), y: decimal(3, 1) }) === "12,5; 3,0 mm", "…«12,5; 3,0 mm» in Italian");
setLanguage("en");
check(coreT("core.commands.point", { x: decimal(12.5, 1), y: decimal(3, 1) }) === "12.5, 3.0 mm", "…«12.5, 3.0 mm» in English, as before");

// --- a new lettering is «Testo» in Italian
check(/content = t\("filum\.pannelli\.text"\)/.test(src("lib", "textOps.ts")) && /\|\| t\("filum\.pannelli\.text"\);/.test(src("lib", "textLayout.ts")), "new lettering: the catalogue's «Text»");
check(I["filum.pannelli.text"] === "Testo" && E["filum.pannelli.text"] === "Text", "«Testo» in Italian, «Text» in English");

// --- route names
check(/name: coreT\(redwork \? "core\.route\.redwork" : "core\.route\.routed", \{ name: first\.name \}\)/.test(src("lib", "autoRoute.ts")), "auto-route: the name from the catalogue");
check(C.en["core.route.routed"] === "{name} (routed)" && C.en["core.route.redwork"] === "{name} (redwork)" && C.it["core.route.routed"] === "{name} (percorso automatico)", "«(percorso automatico)» in Italian, the English as before");

// --- names
check(["filum.menu.lettering", "filum.barre.lettering", "filum.pannelli.lettering"].every((k) => I[k] === "Scritte" && E[k] === "Lettering"), "Lettering: «Scritte»");
check(I["filum.pannelli.text"] === "Testo" && I["filum.digitalizza.text"] === "Testo", "Text: «Testo»");
check(I["filum.pannelli.tipo.running"] === "Punto dritto" && E["filum.pannelli.tipo.running"] === "Stroke", "Stroke: «Punto dritto»");
check(!Object.values(I).some((v) => /filza/i.test(v)) && !Object.values(C.it).some((v) => /filza/i.test(v)), "«filza» nowhere");
check(I["filum.pannelli.colour_sort"] === "Riordina i colori" && I["filum.pannelli.colour_order"] === "Ordine dei colori", "Colour sort «Riordina i colori», Colour order «Ordine dei colori»");

setLanguage("it");
done("correzioni della build 0.3.0-3, quarta parte");
