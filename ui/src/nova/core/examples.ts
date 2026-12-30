// NOVAstitch (module 0, board B302, rev 3067): File ▸ «Open an example…», the example designs the installer carries.
// They are the .nsd files of src-tauri/examples, installed as resources (tauri.conf.json bundle.resources «examples/»)
// beside the manuals. The list is what is in that folder: names.json there gives the names in the two languages and the
// order; a file it does not name comes last, with its file name. One opens as a new design, with no path: Save asks
// where, and the installed file is never written over. The folder is read with permissions of its own
// (capabilities/default.json): «**» does not cover an AppImage's, mounted in a hidden folder.

import { getLanguage, t, type Language } from "./i18n";
import { t as filum } from "../i18n/filum";
import { dec, isTauri } from "../../lib/platform";
import { openBytes } from "../../lib/actions";
import { useStore } from "../../store";

export interface Example {
  file: string;
  names?: Partial<Record<Language, string>>;
}

/** What the examples need from Tauri (replaced in the tests). */
export interface ExampleDeps {
  /** The files' names in the installed folder; it fails when the folder is not there. */
  list(): Promise<string[]>;
  read(file: string): Promise<Uint8Array>;
}

const FOLDER = "examples";
const tauriDeps: ExampleDeps = {
  async list() {
    if (!isTauri) throw new Error("not in the desktop app");
    const [{ resolveResource }, { readDir }] = await Promise.all([import("@tauri-apps/api/path"), import("@tauri-apps/plugin-fs")]);
    return (await readDir(await resolveResource(FOLDER))).filter((e) => e.isFile).map((e) => e.name);
  },
  async read(file) {
    const [{ resolveResource }, { readFile }] = await Promise.all([import("@tauri-apps/api/path"), import("@tauri-apps/plugin-fs")]);
    return readFile(await resolveResource(`${FOLDER}/${file}`));
  },
};

let found: Example[] = [];
/** The examples found in the folder, in their order (none: not read yet, or not there). */
export const examples = (): readonly Example[] => found;
export const exampleName = (e: Example, lang: Language = getLanguage()): string => e.names?.[lang] ?? e.file.replace(/\.nsd$/i, "");

/** Reads the folder (at start, and again when the menu had nothing to show). */
export async function loadExamples(deps: ExampleDeps = tauriDeps): Promise<readonly Example[]> {
  found = [];
  const files = (await deps.list()).filter((f) => /\.nsd$/i.test(f)).sort();
  let names: Record<string, Partial<Record<Language, string>>> = {};
  try {
    names = JSON.parse(dec.decode(await deps.read("names.json")));
  } catch (e) {
    console.error("nova: the examples' names could not be read; their file names are shown", e);
  }
  const order = Object.keys(names);
  const at = (f: string) => (order.includes(f) ? order.indexOf(f) : order.length);
  found = files.sort((a, b) => at(a) - at(b)).map((file) => ({ file, names: names[file] }));
  return found;
}

/** Opens one as a new design, with File ▸ Open's question on unsaved changes; a file that can't be read says so. */
export async function openExample(e: Example, deps: ExampleDeps = tauriDeps): Promise<void> {
  let bytes: Uint8Array;
  try {
    bytes = await deps.read(e.file);
  } catch (err) {
    useStore.getState().toast(filum("filum.messaggi.could_not_open_name_message", { name: exampleName(e), message: (err as Error)?.message ?? String(err) }), "error");
    return;
  }
  await openBytes(e.file, null, bytes);
}

/** The menu's item with no example to show: the folder is read again; still nothing, a message says it. */
export async function noExamples(deps: ExampleDeps = tauriDeps): Promise<void> {
  const list = await loadExamples(deps).catch(() => []);
  useStore.getState().toast(t(list.length ? "core.examples.ready" : "core.examples.missing"), list.length ? "info" : "error");
}
