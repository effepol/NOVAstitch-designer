// Module m, B106–B109, B116 (the human decision-maker, rev 2783, 2799, 2801, 2849): «Esporta per tessuti».
// The open design never changes. For every fabric chosen, on a copy: its preset (applyPreset: what the user changed by
// hand in an object stays), then «Ottimizza» when the box is on, then one file for every format chosen, in the folder
// chosen: `<design>-<fabric>.<ext>`. «Bloccato» and «Non ottimizzare» hold as in «Ottimizza». Box off: the preset and
// the saving only, order and passages as in the open design. Stopped: the files already written stay.
// Pure but for `io` (the worker, the engine, the files), so that the same steps run in the program and in Node.

import type { StitchDocument } from "../../types";
import type { FabricPreset } from "../presets/preset";
import { applyPreset } from "../presets/apply";
import { deoptimizeDesign, designOptimized } from "../optimizer/deoptimize";
import { contradiction } from "../optimizer/vincoli";
import { t } from "../core/i18n";

export interface FabricExportChoice {
  /** Preset ids, in the list's order. */
  fabrics: string[];
  /** Format extensions (dst, pes…). */
  formats: string[];
  optimize: boolean;
  /** The folder the files go in. */
  folder: string;
}

export interface FabricExportIo {
  presets: () => FabricPreset[];
  /** Strada A on the copy: the design it gives when it is better, else the copy itself («mai peggio di oggi»). */
  optimize: (doc: StitchDocument, signal: AbortSignal) => Promise<StitchDocument>;
  bytes: (doc: StitchDocument, format: string) => Promise<Uint8Array>;
  /** The stitches and trims of the design as the machine sews it. */
  count: (doc: StitchDocument) => Promise<{ stitches: number; trims: number }>;
  write: (path: string, bytes: Uint8Array) => Promise<void>;
  exists: (path: string) => Promise<boolean>;
  lang: () => "it" | "en";
}

export interface FabricExportRow {
  fabric: string;
  name: string;
  stitches: number | null;
  trims: number | null;
  files: string[];
  /** The error that stopped this fabric (the others go on). */
  error?: string;
}

export type FabricExportStep = { fabric: string; name: string; index: number; total: number; doing: "preset" | "optimize" | "save" };

/** «logo hotel» → «logo-hotel»; «Felpa leggera» → «felpa-leggera»: lower case, no accents, a dash between words. */
export function slug(s: string): string {
  const out = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return out || "design";
}

const joinPath = (folder: string, file: string) => `${folder.replace(/[\\/]+$/, "")}/${file}`;

/** The files of a choice, in order: for every fabric, one per format. */
export function plannedFiles(design: string, choice: FabricExportChoice, io: Pick<FabricExportIo, "presets" | "lang">): { fabric: string; format: string; file: string; path: string }[] {
  const byId = new Map(io.presets().map((p) => [p.id, p]));
  // two fabrics whose names give the same file («Felpa» and «felpa!», a user's preset named as a built-in one): the
  // second one «-2», the third «-3»… never one file written over another (0 on #685)
  const used = new Set<string>();
  return choice.fabrics.flatMap((id) => {
    const p = byId.get(id);
    if (!p) return [];
    const base = `${slug(design)}-${slug(p.name[io.lang()])}`;
    let stem = base;
    for (let n = 2; used.has(stem); n++) stem = `${base}-${n}`;
    used.add(stem);
    return choice.formats.map((format) => {
      const file = `${stem}.${format}`;
      return { fabric: id, format, file, path: joinPath(choice.folder, file) };
    });
  });
}

/** The files of a choice already in the folder: one question for all of them («Sostituisci tutti» / «Annulla»). */
export async function filesThere(design: string, choice: FabricExportChoice, io: FabricExportIo): Promise<string[]> {
  const there: string[] = [];
  for (const f of plannedFiles(design, choice, io)) if (await io.exists(f.path)) there.push(f.file);
  return there;
}

/** The copy every fabric starts from: the open design; with «Ottimizza» on and the design optimized, the design before
 *  «Ottimizza» (strada A does not optimize twice), so that every fabric is optimized from the same pieces. */
export function startOf(doc: StitchDocument, optimize: boolean): StitchDocument {
  return optimize && designOptimized(doc) ? deoptimizeDesign(doc) : doc;
}

/** With «Ottimizza» on: the user's order rules against each other stop it before it starts, with the message of
 *  «Ottimizza disegno» (r.order.impossible, optimizer/install.ts againstRules; 0 on #685). null: it can start. */
export function optimizeRefusal(doc: StitchDocument, optimize: boolean): string | null {
  if (!optimize) return null;
  const c = contradiction(startOf(doc, true).objects.filter((o) => o.visible !== false));
  return c && t("r.order.impossible", { a: c.nameA, b: c.nameB });
}

/** The whole export. The rows of the fabrics done (or failed); stopped: the rows so far, the files already written kept. */
export async function runFabricExport(
  doc: StitchDocument,
  choice: FabricExportChoice,
  io: FabricExportIo,
  signal: AbortSignal,
  onStep: (s: FabricExportStep) => void = () => {},
): Promise<{ rows: FabricExportRow[]; stopped: boolean }> {
  const design = doc.name || "design";
  const files = plannedFiles(design, choice, io);
  const byId = new Map(io.presets().map((p) => [p.id, p]));
  const fabrics = choice.fabrics.filter((id) => byId.has(id));
  const start = startOf(doc, choice.optimize);
  const rows: FabricExportRow[] = [];
  for (let i = 0; i < fabrics.length; i++) {
    if (signal.aborted) return { rows, stopped: true };
    const p = byId.get(fabrics[i])!;
    const name = p.name[io.lang()];
    const row: FabricExportRow = { fabric: p.id, name, stitches: null, trims: null, files: [] };
    const step = (doing: FabricExportStep["doing"]) => onStep({ fabric: p.id, name, index: i, total: fabrics.length, doing });
    try {
      step("preset");
      let copy = applyPreset(start, p).doc;
      if (choice.optimize) {
        step("optimize");
        copy = await io.optimize(copy, signal);
      }
      if (signal.aborted) return { rows, stopped: true };
      step("save");
      const c = await io.count(copy);
      row.stitches = c.stitches;
      row.trims = c.trims;
      for (const f of files.filter((x) => x.fabric === p.id)) {
        await io.write(f.path, await io.bytes(copy, f.format));
        row.files.push(f.file);
      }
    } catch (e) {
      if (signal.aborted || (e as Error).name === "AbortError") {
        if (row.files.length) rows.push(row);
        return { rows, stopped: true };
      }
      row.error = (e as Error).message;
    }
    rows.push(row);
  }
  return { rows, stopped: false };
}
