// The keyboard shortcuts, one list (module 0's part; Architect, 02/12 evening): the «Keyboard
// shortcuts» window reads the single list (nova/core/shortcuts.ts) that module l's PDF reads too;
// Filum's English texts stay as they are (rule i.3), the rows a module adds are marked data-nova.
// Help menu: «Keyboard shortcuts (PDF)» right under «Keyboard shortcuts», marked, runs l.shortcuts.pdf.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { setFilumShortcuts, setShortcutSource, shortcutGroups, SHORTCUTS_PDF_COMMAND } from "./shortcuts";
import { registerCommand } from "./commands";
import { setLanguage } from "./i18n";
import it from "./it.json";
import en from "./en.json";

setLanguage("en");

// Filum's list (Dialogs.tsx hands it over; here a stand-in with the same shape)
const filumList = [
  { group: "Everywhere", rows: [["Ctrl+K", "Command palette — find any command"], ["?", "Keyboard shortcuts"]] as [string, string][] },
  { group: "Tools", rows: [["V / A / C / H / M", "Select · edit nodes · cutter · pan · measure"]] as [string, string][] },
];
setFilumShortcuts(() => filumList);
check(JSON.stringify(shortcutGroups()) === JSON.stringify(filumList), "without module l: Filum's list, as before");

// module l's single list: Filum's groups plus the modules' rows
const off = setShortcutSource((groups) => [...groups.map((g, i) => (i === 1 ? { ...g, rows: [...g.rows, ["Shift+R", "Two-rail satin", "m"] as [string, string, string]] } : g)), { group: "NOVAstitch", rows: [["Alt+N", "Needle path", "d"]] }]);
const one = shortcutGroups();
check(one.flatMap((g) => g.rows).length === 5 && one[0] === filumList[0], "the single list: Filum's rows as they are, plus the modules'");
check(one.flatMap((g) => g.rows).filter((r) => r[2]).map((r) => `${r[2]}:${r[1]}`).join() === "m:Two-rail satin,d:Needle path", "the modules' rows carry their module");
off();
setShortcutSource(() => {
  throw new Error("broken");
});
check(JSON.stringify(shortcutGroups()) === JSON.stringify(filumList), "a source that fails: Filum's list, the window still opens");
setShortcutSource((g) => g)();

// the window (Dialogs.tsx loads the digitizer, so it is read here, not drawn)
const dialogs = readFileSync(path.join(process.cwd(), "src", "components", "Dialogs.tsx"), "utf8");
check(/setFilumShortcuts\(SHORTCUTS\);/.test(dialogs), "Dialogs.tsx hands Filum's list (SHORTCUTS) to the single list");
check(/const groups = shortcutGroups\(\)\.map/.test(dialogs) && !/SHORTCUTS\(\)\.map/.test(dialogs), "the window reads the single list, as the PDF does");
check(/<tr key=\{k \+ v\} data-nova=\{module\}>/.test(dialogs), "a module's row is marked data-nova with its module; Filum's rows are not");
check(/t\("filum\.finestre\.command_palette_find_any_command"\)/.test(dialogs), "Filum's texts stay in Dialogs.tsx (rule i.3)");

// Help menu
const help = () => (buildMenus()["Help"] ?? []).filter((i): i is Exclude<MenuItem, "-"> => i !== "-");
check(!help().some((i) => i.label === en["core.help.shortcuts_pdf"]), "without module l's command: no PDF item, Help as in Filum");
let ran = 0;
const offCmd = registerCommand({ id: SHORTCUTS_PDF_COMMAND, label: { it: "PDF", en: "PDF" }, apply: (d: unknown) => (ran++, d) } as never);
const items = help();
const at = items.findIndex((i) => i.label === "Keyboard shortcuts");
check(at >= 0 && items[at + 1]?.label === en["core.help.shortcuts_pdf"] && items[at + 1]?.nova === "core", "«Keyboard shortcuts (PDF)» right under «Keyboard shortcuts», marked data-nova");
check(items[at - 1]?.label === "Command palette…" && items[at + 2]?.label === "Ink/Stitch documentation", `Filum's items stay where they are (${items.map((i) => i.label).join(" | ")})`);
offCmd();
check(it["core.help.shortcuts_pdf"] === "Scorciatoie da tastiera (PDF)" && en["core.help.shortcuts_pdf"] === "Keyboard shortcuts (PDF)", "the text in module 0's catalogue (it, en)");
const menu = readFileSync(path.join(process.cwd(), "src", "components", "menuModel.ts"), "utf8");
check(/run: \(\) => runCommand\(SHORTCUTS_PDF_COMMAND, \{\}\)/.test(menu), "the item runs l.shortcuts.pdf");
setLanguage("it");
done("scorciatoie: elenco unico e voce PDF");
