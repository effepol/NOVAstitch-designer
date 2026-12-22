// Scheda «Ottimizza» nelle Preferenze (rev 2333, 2338): the base values of «Ottimizza disegno» and its sound, today
// in Preferenze › Esportazione, get a tab of their own, right after Esportazione.
//   so.1 the tab is there, after Esportazione, with module m's name (marked, rule i.3);
//   so.2 it shows the base values and the sound; Esportazione no longer does;
//   so.3 the name in both languages.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { setLanguage, t } from "../core/i18n";
import "./texts";

const src = readFileSync("src/components/SettingsDialog.tsx", "utf8");
const fn = (name: string) => {
  const i = src.indexOf(`function ${name}(`);
  return i < 0 ? "" : src.slice(i, src.indexOf("\nfunction ", i + 10) < 0 ? undefined : src.indexOf("\nfunction ", i + 10));
};
const tabs = src.slice(src.indexOf("const ALL_TABS"), src.indexOf("const TABS"));
const ids = [...tabs.matchAll(/id: "(\w+)"/g)].map((m) => m[1]);
check(ids.indexOf("optimize") === ids.indexOf("export") + 1, `so.1 the tab right after Esportazione (${ids.join(" ")})`);
check(/id: "optimize"[^\n]*coreT\("m\.pref\.optimize"\)/.test(tabs) && /data-nova=\{t\.id === "optimize" \? "m" : undefined\}/.test(src), "so.1 module m's name, the button marked");
check(/\{tab === "optimize" && <OptimizePrefs \/>\}/.test(src), "so.2 the tab shows its page");
const opt = fn("OptimizePrefs");
const exp = fn("ExportPrefs");
check(opt.includes("<BaseValuesRows />") && opt.includes("<OptimizeSoundRow />"), "so.2 the base values and the sound in «Ottimizza»");
check(!!exp && !exp.includes("BaseValuesRows") && !exp.includes("OptimizeSoundRow"), "so.2 Esportazione without them");
setLanguage("it");
const it = t("m.pref.optimize");
setLanguage("en");
const en = t("m.pref.optimize");
check(it === "Ottimizza" && en === "Optimise", `so.3 the name: ${it} / ${en}`);
setLanguage("it");

done("scheda Ottimizza");
