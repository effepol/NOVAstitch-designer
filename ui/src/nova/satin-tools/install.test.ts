// Module m in the app: the commands are registered and removed, every text has
// both languages, nothing of Filum is touched (the tools come with the registry).

import { check, done } from "../core/testkit";
import { getCommand } from "../core/commands";
import { panels } from "../core/registry";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setLanguage, t } from "../core/i18n";
import { installSatinTools } from "./install";
import { SATIN_TOOL_COMMANDS } from "./commands";
import it from "./it.json";
import en from "./en.json";

const off = installSatinTools();
for (const c of SATIN_TOOL_COMMANDS) check(!!getCommand(c.id) && c.id.startsWith("m."), `${c.id} is registered`);
const keys = (o: Record<string, string>) => Object.keys(o).sort().join();
check(keys(it) === keys(en) && Object.keys(it).every((k) => k.startsWith("m.")), "it.json and en.json have the same m.* keys");
setLanguage("it");
check(t("m.twoRails.oddDropped").startsWith("Numero di click dispari"), "Italian text from the catalog");
setLanguage("en");
check(panels().some((p) => p.module === "m" && p.id === "m.split"), "the «Dividi e dirigi» panel comes from the registry");
const anchors = JSON.parse(readFileSync(path.resolve(process.cwd(), "src", "nova", "satin-tools", "anchors.json"), "utf8"));
const src = ["SplitPanel.tsx", "CornerButtons.tsx"].map((f) => readFileSync(path.resolve(process.cwd(), "src", "nova", "satin-tools", f), "utf8")).join("\n");
// the corner buttons name their anchor from the style: m.corners.${style}
const used = [...new Set([...[...src.matchAll(/data-nova-anchor="([^"]+)"/g)].map((m) => m[1]), ...(/data-nova-anchor=\{`m\.corners\.\$\{style\}`\}/.test(src) ? ["normal", "mitred", "capped"].map((s) => `m.corners.${s}`) : [])])];
check(used.length > 0 && used.every((a) => a in anchors) && Object.keys(anchors).every((a) => used.includes(a) && a.startsWith("m.")), `every lesson anchor of the panel and of the corner buttons is in anchors.json (${used.join(", ")})`);
off();
check(SATIN_TOOL_COMMANDS.every((c) => !getCommand(c.id)) && !panels().some((p) => p.id === "m.split"), "uninstalling removes the commands and the panel");
done("module m in the app");
