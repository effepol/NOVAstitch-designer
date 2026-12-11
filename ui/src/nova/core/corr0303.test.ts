// Corrections of build 0.3.0-3 (Signor Poletti, 03/12), items 1–5:
// 1 the section icons of the properties panel in every language (by catalogue key);
// 2 no text says Ctrl-click picks inside a group (since #158 it is Alt-click);
// 3 Italian texts: «Punti», two distinct thin lines, «guide intelligenti», Deform styles;
// 4 the rebuilt shape's «(shape)» suffix in the current language;
// 5 «Edit hoop» and the hoop picker: one rule, the hoopRef still in the user's list.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import itF from "../i18n/filum/it.json";
import enF from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";
import it from "./it.json";
import en from "./en.json";
import { hoopRefListed, registerHoopGroup } from "./hoopChoice";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const I = itF as Record<string, string>;
const E = enF as Record<string, string>;

// --- 1
const panels = src("components", "Panels.tsx");
const keys = [...panels.matchAll(/\["(filum\.pannelli\.[a-z0-9_]+)", /g)].map((m) => m[1]);
// NOVAstitch (contract rev 2050): 22, the «Hidden stitching» section is gone
check(keys.length >= 22 && keys.every((k) => typeof I[k] === "string" && typeof E[k] === "string"), `1 the section icons by catalogue key, every key in it and en (${keys.length})`);
check(I["filum.pannelli.transform"] !== E["filum.pannelli.transform"] && keys.includes("filum.pannelli.transform"), "the titles differ in Italian: the key finds the icon anyway");
check(/sectionIcons\(\)/.test(panels) && /\[t\("filum\.pannelli\.stitch_options"\)\]/.test(panels) && !/"Stitch options":/.test(panels), "the icons are looked up by the title in the current language");

// --- 2
const hints = src("components", "StatusHints.tsx");
check(!/\["Ctrl", "LMB"\], t\("filum\.barre\.pick_inside_a_group"\)/.test(hints), "2 the status bar: no Ctrl-click «pick inside a group»");
check((hints.match(/\["Alt", "LMB"\], t\("filum\.barre\.pick_inside_a_group"\)/g) ?? []).length === 2, "Alt-click picks inside a group (with and without a selection)");
check(/\["Ctrl", "LMB"\], t\("filum\.barre\.add_remove"\)/.test(hints) && /\["Ctrl", "LMB"\], t\("filum\.barre\.add_to_the_selection"\)/.test(hints), "Ctrl-click adds or removes / adds");
check(E["filum.finestre.ctrl_click"] === "Alt-click" && I["filum.finestre.ctrl_click"] === "Alt-clic", "the shortcuts window: «Alt-click» on the «pick one object inside a group» row");
check(/filum\.finestre\.ctrl_click"\), t\("filum\.finestre\.pick_one_object_inside_a"\)/.test(src("components", "Dialogs.tsx")), "that key is the row's only use");
check("filum.finestre.ctrl_click" in eccezioni.chiavi, "a key exception in eccezioni-i3.json");
const added = Object.entries(eccezioni.schermate).filter(([, l]) => (l as { aggiunta?: string }[]).some((v) => v.aggiunta === "Alt")).map(([id]) => id);
check(["avvio", "strumento/select", "pannello/disegno"].every((id) => added.includes(id)), `the status bar's «Alt» recorded as an addition on its screens (${added.length})`);

// --- 3
check(I["filum.barre.points"] === "Punti", "3 «Punti»");
check(I["filum.digitalizza.hairlines"] !== I["filum.digitalizza.thin_lines"], `the two thin lines have distinct names (${I["filum.digitalizza.hairlines"]} / ${I["filum.digitalizza.thin_lines"]})`);
check(!Object.values(I).some((v) => /guide dinamiche/i.test(v)) && /guide intelligenti/.test(I["filum.barre.no_smart_guides"]) && /guide intelligenti/.test(I["filum.finestre.ignore_smart_guides"]), "«guide intelligenti», no «guide dinamiche» left");
check(["arch", "fish", "inflate"].every((k) => I[`filum.finestre.${k}`] !== E[`filum.finestre.${k}`]), "the Deform styles translated");

// --- 4
const rebuild = src("components", "RebuildShapes.tsx");
check(!/\(shape\)`/.test(rebuild) && /coreT\("core\.rebuild\.shape_copy", \{ name: o\.name \}\)/.test(rebuild), "4 the rebuilt copy's name from the catalogue");
check((it as Record<string, string>)["core.rebuild.shape_copy"] === "{name} (forma)" && (en as Record<string, string>)["core.rebuild.shape_copy"] === "{name} (shape)", "«(forma)» / «(shape)», English as Filum");

// --- 5
check(!hoopRefListed(null) && !hoopRefListed({ id: "h1" }), "5 no group: the hoopRef is not listed");
const off = registerHoopGroup({ id: "a.test", module: "a", label: "a.test", list: () => [{ id: "h1", name: "Mio", width: 100, height: 100 }] });
check(hoopRefListed({ id: "h1" }) && !hoopRefListed({ id: "h2" }), "in the user's list: listed; another id: not");
off();
check(/if \(hoopRefListed\(ref\)\)/.test(src("components", "Bars.tsx")), "the hoop picker uses it");
check(/ref && hoopRefListed\(ref\) &&/.test(src("nova", "core", "HoopEditorButtons.tsx")), "«Edit hoop» uses it");

done("correzioni della build 0.3.0-3");
