// Module p, P4: the ASSISTENTE folder with its LEGGIMI, made once; the two files are the user's.

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { ASSISTANT_DIR, ensureAssistantFolder, presentFiles, README, type DataFolder } from "./folder";
import { claudeCodeLine, claudeDesktopConfig, PLACEHOLDER } from "./config";

async function main() {
setLanguage("it");

const files = new Map<string, string>();
const dirs = new Set<string>();
const folder: DataFolder = {
  ensureDir: async (d) => void dirs.add(d),
  exists: async (f) => files.has(f),
  write: async (f, text) => void files.set(f, text),
};

await ensureAssistantFolder(folder);
const note = `${ASSISTANT_DIR}/${README}`;
check(dirs.has("ASSISTENTE") && files.has(note), "1 the folder and its LEGGIMI are made");
check(files.get(note)!.includes("manuale-modelli.md") && files.get(note)!.includes("regole-digitalizzatore.md"), "  the LEGGIMI names the two files");
files.set(note, "cambiato dall'utente");
await ensureAssistantFolder(folder);
check(files.get(note) === "cambiato dall'utente", "2 a LEGGIMI already there is left as it is");
check([...files.keys()].every((f) => f === note), "3 the program writes nothing else there");
let p = await presentFiles(folder);
check(!p["manuale-modelli.md"] && !p["regole-digitalizzatore.md"], "4 which files are there: none yet");
files.set("ASSISTENTE/manuale-modelli.md", "# Manuale");
p = await presentFiles(folder);
check(p["manuale-modelli.md"] && !p["regole-digitalizzatore.md"], "  the manual put by hand is seen");

// 5 what «Copia la configurazione per Claude» copies
const win = String.raw`C:\Program Files\NOVAstitch Designer\novastitch.exe`;
const cfg = JSON.parse(claudeDesktopConfig(win));
check(cfg.mcpServers.novastitch.command === win && JSON.stringify(cfg.mcpServers.novastitch.args) === '["mcp"]', "5 Claude for desktop: the server novastitch, the exe, mcp");
check(JSON.parse(claudeDesktopConfig(null)).mcpServers.novastitch.command === PLACEHOLDER, "  path unknown: the placeholder");
check(claudeCodeLine(win) === `claude mcp add --scope user novastitch -- "${win}" mcp`, "6 Claude Code: one line, the path quoted when it has spaces");
check(claudeCodeLine("/usr/local/bin/novastitch") === "claude mcp add --scope user novastitch -- /usr/local/bin/novastitch mcp", "  a path without spaces as it is");

done("assistente folder");
}

void main();
