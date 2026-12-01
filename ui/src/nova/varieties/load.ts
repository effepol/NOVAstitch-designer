// Module n: loading the library — the files in the program (library/*.json)
// and the user's folder «varieta/» in the app's data (desktop only, through
// Tauri). Loaded at start and again when the list is shown, so a file added
// to the folder becomes an entry.

import { t } from "../core/i18n";
import { USER_DIR, loadVarieties, setVarietyList, userVarietyFiles, type FolderReader } from "./varieties";

/** The variety files in the program: file name → text (Vite finds them; none in the Node tests). */
export function shippedFiles(): Record<string, string> {
  try {
    return import.meta.glob<string>("./library/*.json", { eager: true, query: "?raw", import: "default" });
  } catch {
    return {};
  }
}

/** The app's data folder through Tauri (desktop); null outside the app. */
export function tauriFolderReader(): FolderReader | null {
  if (!isDesktop()) return null;
  const fs = () => import("@tauri-apps/plugin-fs");
  return {
    async list(dir) {
      const { exists, readDir, BaseDirectory } = await fs();
      if (!(await exists(dir, { baseDir: BaseDirectory.AppConfig }))) return null;
      return (await readDir(dir, { baseDir: BaseDirectory.AppConfig })).map((e) => ({ name: e.name, isDirectory: e.isDirectory }));
    },
    async read(file) {
      const { readTextFile, BaseDirectory } = await fs();
      return readTextFile(file, { baseDir: BaseDirectory.AppConfig });
    },
  };
}

let shipped: Record<string, string> = {};
let reader: FolderReader | null = null;

/** Where the library comes from (install sets it; tests give their own). */
export function setSources(files: Record<string, string>, user: FolderReader | null): void {
  shipped = files;
  reader = user;
}

/** Read the library again: the program's files, then the user's folder. */
export async function reloadVarieties(): Promise<void> {
  setVarietyList(loadVarieties(shipped));
  if (!reader) return;
  const user = await userVarietyFiles(reader).catch(() => ({}));
  setVarietyList(loadVarieties(shipped, user));
}

/** The program runs as the desktop app (Tauri). */
export const isDesktop = (): boolean => !!(globalThis as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;

/** The note written in the user's folder when it is made (and the file the folder opens on). */
export const USER_README = "LEGGIMI.txt";

/** What opening the user's folder needs (Tauri in the app; tests give their own). */
export interface FolderOpener {
  ensureDir(dir: string): Promise<void>;
  exists(file: string): Promise<boolean>;
  write(file: string, text: string): Promise<void>;
  /** Show the file in the system's file manager, inside its folder. */
  reveal(file: string): Promise<void>;
}

/** The user's folder «varieta/»: made if missing (with a note on the file format), then shown. */
export async function openUserFolder(opener: FolderOpener | null = tauriOpener()): Promise<void> {
  if (!opener) return;
  await opener.ensureDir(USER_DIR);
  const note = `${USER_DIR}/${USER_README}`;
  if (!(await opener.exists(note))) await opener.write(note, t("n.folder.readme"));
  await opener.reveal(note);
}

/** The app's data folder through Tauri: «reveal» opens the folder in the file manager (the opener's default permission). */
export function tauriOpener(): FolderOpener | null {
  if (!isDesktop()) return null;
  const fs = () => import("@tauri-apps/plugin-fs");
  return {
    async ensureDir(dir) {
      const { exists, mkdir, BaseDirectory } = await fs();
      if (!(await exists(dir, { baseDir: BaseDirectory.AppConfig }))) await mkdir(dir, { baseDir: BaseDirectory.AppConfig, recursive: true });
    },
    async exists(file) {
      const { exists, BaseDirectory } = await fs();
      return exists(file, { baseDir: BaseDirectory.AppConfig });
    },
    async write(file, text) {
      const { writeTextFile, BaseDirectory } = await fs();
      await writeTextFile(file, text, { baseDir: BaseDirectory.AppConfig });
    },
    async reveal(file) {
      const { appConfigDir, join } = await import("@tauri-apps/api/path");
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(await join(await appConfigDir(), ...file.split("/")));
    },
  };
}
