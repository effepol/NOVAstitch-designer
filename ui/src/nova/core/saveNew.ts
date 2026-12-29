// The assistant's save (module 0 for module p, the human decision-maker 05/12): it never writes over a file.
// A design that came from a file is saved next to it under the first free name, «Stemma (assistente 1).nsd»,
// then 2, 3…; the file is created only if it does not exist (the check and the write are one step, in
// src-tauri/src/nova_files.rs, nova_project_write_new). A design never saved asks for a name in the Save
// dialog, and a name that exists is refused with the reason. Afterwards the new file is the design's file
// (filePath, doc.saved for module a), as after Filum's Save.

import { useStore } from "../../store";
import { nsdBytes } from "../format/serialize";
import { CommandError } from "./commands";
import { emit } from "./events";
import { t } from "./i18n";
import { finishFirst, unfinished, warnPendingWork } from "./pendingWork";

export interface SaveNewDeps {
  /** Creates `path` only if it does not exist: false when it does (nothing written). `beside`: the design's file. */
  writeNew(path: string, bytes: Uint8Array, beside: string | null): Promise<boolean>;
  /** The Save dialog: the path chosen, or null. */
  askPath(defaultPath: string, filters: { name: string; extensions: string[] }[]): Promise<string | null>;
}

const splitPath = (path: string) => {
  const i = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return { dir: path.slice(0, i + 1), name: path.slice(i + 1) };
};
const stem = (name: string) => name.replace(/\.[^.]*$/, "");
/** A name the assistant gave already («Stemma (assistente 2)») counts from its original («Stemma»). */
const original = (stem: string) => stem.replace(/ \((assistente|assistant) \d+\)$/, "");

/** The n-th name next to `source`: "<dir><stem> (assistente n).nsd". */
export function assistantPath(source: string, n: number): string {
  const { dir, name } = splitPath(source);
  return `${dir}${t("core.saveNew.name", { name: original(stem(name)), n })}.nsd`;
}

/**
 * Its name (module p, 06/12), as the named commands' («0.<thing>.<action>»): it is not one of them, since
 * saving changes no design and leaves no undo step, but the assistant and the record call it by this.
 */
export const SAVE_AS_NEW = { id: "0.file.saveAsNew", label: { it: "Salva come nuovo", en: "Save as new" } } as const;

const MAX_TRIES = 999;

/** Saves the open design as a new file; the path written, or null if the Save dialog was cancelled. */
export async function saveAsNew(deps: SaveNewDeps = tauriSaveNewDeps): Promise<string | null> {
  if (unfinished() && !(await finishFirst())) return null; // NOVAstitch (module q, data, Architect, B69): the lettering being edited first
  warnPendingWork(); // NOVAstitch (module m, B40, rev 2462): a work not finished is not in the file
  const s = useStore.getState();
  const doc = s.doc;
  const bytes = nsdBytes(doc);
  const source = s.filePath && /[/\\]/.test(s.filePath) ? s.filePath : null;
  let path: string | null = null;
  if (source) {
    for (let n = 1; n <= MAX_TRIES && !path; n++) {
      const p = assistantPath(source, n);
      if (await deps.writeNew(p, bytes, source)) path = p;
    }
    if (!path) throw new CommandError("no_free_name", t("core.saveNew.no_name", { name: splitPath(source).name }));
  } else {
    const chosen = await deps.askPath(`${doc.name.trim() || "design"}.nsd`, [{ name: t("core.saveNew.filter"), extensions: ["nsd"] }]);
    if (!chosen) return null;
    if (/\.filum$/i.test(chosen)) throw new CommandError("filum", t("core.saveNew.filum"));
    const p = /\.nsd$/i.test(chosen) ? chosen : `${chosen}.nsd`;
    if (!(await deps.writeNew(p, bytes, null))) throw new CommandError("file_exists", t("core.saveNew.exists", { name: splitPath(p).name }));
    path = p;
  }
  // saved is what was written: edits made meanwhile stay unsaved
  useStore.getState().set({ saved: useStore.getState().doc === doc, filePath: path });
  s.toast(t("core.saveNew.saved", { name: splitPath(path).name }), "success");
  emit("doc.saved", { path });
  return path;
}

/** The desktop app: module 0's command and the Save dialog. */
export const tauriSaveNewDeps: SaveNewDeps = {
  writeNew: async (path, bytes, beside) => (await import("@tauri-apps/api/core")).invoke<boolean>("nova_project_write_new", { path, beside, bytes: Array.from(bytes) }),
  askPath: async (defaultPath, filters) => (await import("@tauri-apps/plugin-dialog")).save({ defaultPath, filters }),
};
