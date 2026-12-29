// The assistant's save (module 0 for module p, the human decision-maker 05/12): it never writes over a file.
// 1: the names next to the original; 2: a design from a file, saved next to it, the original untouched;
// 3: a design never saved goes through the Save dialog, and an existing name is refused; 4: the only way
// to the disk is the create-new command (no atomic save, no write over), registered in the desktop app.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import { CommandError } from "./commands";
import { on } from "./events";
import { setLanguage } from "./i18n";
import { SAVE_AS_NEW, assistantPath, saveAsNew, type SaveNewDeps } from "./saveNew";
import { getCommand } from "./commands";

// 0 its name (module p, 06/12): as a named command's, and not one (no undo step), so no clash
check(SAVE_AS_NEW.id === "0.file.saveAsNew" && SAVE_AS_NEW.label.it === "Salva come nuovo" && SAVE_AS_NEW.label.en === "Save as new", "0 the name: 0.file.saveAsNew");
check(/^[a-z0-9]+\.[A-Za-z0-9_.-]+$/.test(SAVE_AS_NEW.id) && !getCommand(SAVE_AS_NEW.id), "shaped as a command's id, not a registered command");

// 1 names
setLanguage("it");
check(assistantPath("/d/Stemma.nsd", 1) === "/d/Stemma (assistente 1).nsd", "1 next to the original: «Stemma (assistente 1).nsd»");
check(assistantPath("C:\\Ricami\\Stemma.filum", 3) === "C:\\Ricami\\Stemma (assistente 3).nsd", "a Windows path, a .filum: the new one is a .nsd in the same folder");
check(assistantPath("/d/Stemma (assistente 2).nsd", 3) === "/d/Stemma (assistente 3).nsd", "a name the assistant gave counts from its original");
setLanguage("en");
check(assistantPath("/d/Crest.nsd", 1) === "/d/Crest (assistant 1).nsd", "in English: «(assistant 1)»");
setLanguage("it");

// a disk in memory: writeNew creates only what does not exist
const disk = new Map<string, Uint8Array>();
const asked: string[] = [];
let answer: string | null = null;
const deps: SaveNewDeps = {
  async writeNew(p, bytes) {
    if (disk.has(p)) return false;
    disk.set(p, bytes);
    return true;
  },
  async askPath(defaultPath) {
    asked.push(defaultPath);
    return answer;
  },
};
const fail = async (f: () => Promise<unknown>) => {
  try {
    await f();
    return null;
  } catch (e) {
    return e as CommandError;
  }
};
const saved: string[] = [];
on("doc.saved", (p) => saved.push(p.path));

void (async () => {
  // 2 a design from a file
  const original = new TextEncoder().encode("the original");
  disk.set("/d/Stemma.nsd", original);
  disk.set("/d/Stemma (assistente 1).nsd", new TextEncoder().encode("an earlier save"));
  const before = new Map(disk);
  const doc = { ...emptyDoc(), name: "Stemma" };
  useStore.setState({ doc, filePath: "/d/Stemma.nsd", saved: false });
  const first = await saveAsNew(deps);
  check(first === "/d/Stemma (assistente 2).nsd", `2 the first free name: (assistente 1) exists, so 2 (${first})`);
  check(disk.get("/d/Stemma.nsd") === original && new TextDecoder().decode(disk.get("/d/Stemma (assistente 1).nsd")) === "an earlier save", "the original and the earlier save keep their bytes");
  check(new TextDecoder().decode(disk.get(first!)).includes('"name"'), "the new file holds the design (.nsd)");
  const s = useStore.getState();
  check(s.filePath === first && s.saved, "the new file is the design's file, saved");
  check(saved.at(-1) === first, "doc.saved tells module a (its next Save writes the new file in place)");
  check(s.toasts.some((x) => x.text === "Salvato come Stemma (assistente 2).nsd"), "the message names the file");
  const second = await saveAsNew(deps);
  check(second === "/d/Stemma (assistente 3).nsd" && asked.length === 0, "saved again: the next name, never the same file; no dialog");
  useStore.setState({ filePath: "C:\\Ricami\\Fiore.filum" });
  check((await saveAsNew(deps)) === "C:\\Ricami\\Fiore (assistente 1).nsd", "a .filum: a .nsd next to it, the .filum never written");

  // 3 a design never saved
  useStore.setState({ doc: { ...emptyDoc(), name: "Rosa" }, filePath: null });
  answer = null;
  check((await saveAsNew(deps)) === null && asked.at(-1) === "Rosa.nsd", "3 never saved: the Save dialog, with the design's name; cancelled, nothing");
  answer = "/d/Stemma.nsd";
  const exists = await fail(() => saveAsNew(deps));
  check(exists instanceof CommandError && exists.code === "file_exists" && exists.message === "Stemma.nsd esiste già: l'assistente non scrive mai sopra un file", `a name that exists is refused, with the reason (${exists?.message})`);
  check(disk.get("/d/Stemma.nsd") === original && useStore.getState().filePath === null, "and nothing is written");
  answer = "/d/Rosa.filum";
  const filum = await fail(() => saveAsNew(deps));
  check(filum instanceof CommandError && filum.code === "filum", "a .filum name is refused");
  answer = "/d/Rosa";
  check((await saveAsNew(deps)) === "/d/Rosa.nsd" && useStore.getState().filePath === "/d/Rosa.nsd", "a new name: .nsd added, written, the design's file");
  useStore.setState({ filePath: "Rosa.nsd" });
  answer = null;
  await saveAsNew(deps);
  check(asked.at(-1) === "Rosa.nsd", "a name without a folder (a dropped file) counts as never saved");
  check([...before].every(([k, v]) => disk.get(k) === v), "no file that existed was ever written over");

  // 4 the only way to the disk
  const root = path.resolve(process.cwd(), "..");
  const src = readFileSync(path.join(root, "ui/src/nova/core/saveNew.ts"), "utf8");
  check(/"nova_project_write_new"/.test(src) && !/writeAtomic|"nova_project_write"|"nova_project_rename"|plugin-fs/.test(src), "4 the assistant's save uses only the create-new command");
  const rust = readFileSync(path.join(root, "src-tauri/src/nova_files.rs"), "utf8");
  check(/create_new\(true\)/.test(rust) && /ErrorKind::AlreadyExists => return Ok\(false\)/.test(rust), "which creates the file only if it does not exist");
  check(/nova_files::nova_project_write_new,/.test(readFileSync(path.join(root, "src-tauri/src/lib.rs"), "utf8")), "registered in the desktop app");

  done("saveNew");
})();
