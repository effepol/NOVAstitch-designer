// Module m, B116: «Esporta per tessuti» in the program: strada A in its worker (module r), the engine's files and
// plan, the folder through Tauri. The steps themselves are in run.ts.

import { engine } from "../../engine/client";
import type { FormatInfo, StitchDocument } from "../../types";
import { getLanguage } from "../core/i18n";
import { optimizeDesignAInWorker } from "../optimizer/stradaAClient";
import { PROGRAM_SEARCH } from "../optimizer/params";
import { presetList } from "../presets/registry";
import type { FabricExportIo } from "./run";

/** The PES version as the export window keeps it (Filum's choice, P10: 6 unless 1 was chosen by hand). */
const pesVersion = (): 1 | 6 => (typeof localStorage !== "undefined" && localStorage.getItem("filum.pesVersion") === "1" ? 1 : 6);

/** The folder's file names, read once a run (fs:allow-read-dir covers any folder the user picks). */
async function namesIn(folder: string): Promise<Set<string>> {
  const { readDir } = await import("@tauri-apps/plugin-fs");
  try {
    return new Set((await readDir(folder)).filter((e) => !e.isDirectory).map((e) => e.name));
  } catch {
    return new Set();
  }
}

export function programIo(): FabricExportIo {
  const seen = new Map<string, Promise<Set<string>>>();
  return {
    presets: presetList,
    async optimize(doc: StitchDocument, signal: AbortSignal) {
      const { doc: out, report } = await optimizeDesignAInWorker(doc, PROGRAM_SEARCH, signal);
      // «mai peggio di oggi» (r, rev 1970): strada A's design only when it is better
      return report.verdict.keep === "after" ? out : doc;
    },
    bytes: (doc, format) => engine.export(doc, format, { pesVersion: pesVersion() }),
    async count(doc) {
      const plan = await engine.exportPlan(doc, { pesVersion: pesVersion() });
      return { stitches: plan.stats.stitches, trims: plan.stats.trims };
    },
    async write(path, bytes) {
      const { writeFile } = await import("@tauri-apps/plugin-fs");
      await writeFile(path, bytes);
    },
    async exists(path) {
      const at = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
      const folder = path.slice(0, at);
      if (!seen.has(folder)) seen.set(folder, namesIn(folder));
      return (await seen.get(folder)!).has(path.slice(at + 1));
    },
    lang: () => (getLanguage() === "en" ? "en" : "it"),
  };
}

/** The ten machine formats of the approved sketch (B114), in its order; only those the engine writes are shown. */
export const SKETCH_FORMATS = ["dst", "pes", "jef", "exp", "vp3", "pec", "xxx", "u01", "tbf", "sew"];

/** The formats the engine writes for embroidery machines (not the thread lists, the text dumps or G-code). */
export async function machineFormats(): Promise<string[]> {
  const all: FormatInfo[] = await engine.formats();
  const written = new Set(all.filter((f) => f.canWrite).map((f) => f.extension));
  return SKETCH_FORMATS.filter((f) => written.has(f));
}

/** The system's folder picker; null: cancelled. */
export async function pickFolder(): Promise<string | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const dir = await open({ directory: true, multiple: false });
  return !dir || Array.isArray(dir) ? null : dir;
}

/** The folder in the system's file manager, the first file shown. */
export async function showInFolder(path: string): Promise<void> {
  const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
  await revealItemInDir(path);
}
