// Module p: the ASSISTENTE folder in the program's data folder (like the varieties' «varieta/»): made at
// start if missing, with a LEGGIMI that says which two files go in it. The program never writes those two
// (the user puts them there); `novastitch mcp` reads them, with the program closed too.

import { t } from "../core/i18n";
import "./texts";

export const ASSISTANT_DIR = "ASSISTENTE";
export const README = "LEGGIMI.txt";
export const FILES = ["manuale-modelli.md", "regole-digitalizzatore.md"] as const;

/** The data folder, through Tauri on the desktop (relative paths); tests give their own. */
export interface DataFolder {
  ensureDir(dir: string): Promise<void>;
  exists(file: string): Promise<boolean>;
  write(file: string, text: string): Promise<void>;
  /** Phase 4: the program's chat reads the two files (null: not there). */
  read?(file: string): Promise<string | null>;
  reveal?(file: string): Promise<void>;
  /** Adds text at the end of a file (made if missing): the chat's log for the trials. */
  append?(file: string, text: string): Promise<void>;
}

/** Makes the folder and its LEGGIMI if they are missing (a LEGGIMI already there is left as it is). */
export async function ensureAssistantFolder(folder: DataFolder): Promise<void> {
  await folder.ensureDir(ASSISTANT_DIR);
  const note = `${ASSISTANT_DIR}/${README}`;
  if (!(await folder.exists(note))) await folder.write(note, t("p.folder.readme"));
}

/** Which of the two files are there. */
export async function presentFiles(folder: DataFolder): Promise<Record<(typeof FILES)[number], boolean>> {
  const [a, b] = await Promise.all(FILES.map((f) => folder.exists(`${ASSISTANT_DIR}/${f}`)));
  return { "manuale-modelli.md": a, "regole-digitalizzatore.md": b };
}

/** The data folder through Tauri (the same permissions the varieties' folder uses). */
export function tauriDataFolder(): DataFolder {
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
    async append(file, text) {
      const { writeTextFile, BaseDirectory } = await fs();
      await writeTextFile(file, text, { baseDir: BaseDirectory.AppConfig, append: true });
    },
    async read(file) {
      const { exists, readTextFile, BaseDirectory } = await fs();
      if (!(await exists(file, { baseDir: BaseDirectory.AppConfig }))) return null;
      return readTextFile(file, { baseDir: BaseDirectory.AppConfig });
    },
    async reveal(file) {
      const { appConfigDir, join } = await import("@tauri-apps/api/path");
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(await join(await appConfigDir(), ...file.split("/")));
    },
  };
}
