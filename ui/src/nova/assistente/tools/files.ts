// Module p, phase 2 (the human decision-maker, 05/12 and 06/12): the tools on files. «Salva come nuovo» never writes
// over a file (module 0's saveAsNew: beside the design's file under the first free name, or the Save dialog
// for a design never saved). «Esporta» in a machine format only after the user says yes in a window of the
// program, then the Save dialog, where the user chooses where (and can still cancel). The new design is
// new_design (tools/edit.ts), in the open program only.

import { useStore } from "../../../store";
import { engine } from "../../../engine/client";
import { saveFile } from "../../../lib/platform";
import { CommandError } from "../../core/commands";
import { t } from "../../core/i18n";
import { saveAsNew, tauriSaveNewDeps, type SaveNewDeps } from "../../core/saveNew";
import { pendingNotice, warnPendingWork } from "../../core/pendingWork";
import "../texts";

// NOVAstitch (module m, B40, rev 2462; for module p's review): a work not finished (e.g. «Dividi e dirigi») is not in
// the file: the notice goes in the tool's result too, or the assistant does not know
const withNotice = (r: Record<string, unknown>, n = pendingNotice()) => (n ? { ...r, notice: n } : r);

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};
const fileName = (path: string) => path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1);

export async function saveAsNewFile(deps: SaveNewDeps = tauriSaveNewDeps): Promise<Record<string, unknown>> {
  const notice = pendingNotice();
  const path = await saveAsNew(deps);
  if (!path) refuse("cancelled", "p.tool.save_cancelled");
  return withNotice({ file: fileName(path!), saved: useStore.getState().saved }, notice);
}

/** The machine formats (the export window's, without pictures, lists and project files). */
export const MACHINE_FORMATS = ["pes", "dst", "jef", "exp", "vp3", "xxx", "pec", "u01", "tbf", "sew", "gcode"] as const;

export interface ExportDeps {
  /** The program's window: the user says yes or no. */
  confirm(design: string, format: string): Promise<boolean>;
  render(format: string): Promise<Uint8Array>;
  /** The Save dialog: the path written, or null if cancelled. */
  save(name: string, bytes: Uint8Array, format: string): Promise<string | null>;
}

/** The PES version the user chose (Export, Settings): 6 unless 1 was chosen by hand (P10). */
export function pesVersionChoice(): 1 | 6 {
  try {
    return globalThis.localStorage?.getItem("filum.pesVersion") === "1" ? 1 : 6;
  } catch {
    return 6;
  }
}

export const desktopExportDeps: ExportDeps = {
  async confirm(design, format) {
    const { ask } = await import("@tauri-apps/plugin-dialog");
    return ask(t("p.export.question", { design, format: format.toUpperCase() }), { title: t("p.export.title"), kind: "info", okLabel: t("p.export.yes"), cancelLabel: t("p.export.no") });
  },
  render: (format) => engine.export(useStore.getState().doc, format, { pesVersion: pesVersionChoice() }),
  save: (name, bytes, format) => saveFile(name, bytes, [{ name: format.toUpperCase(), extensions: [format] }]),
};

export async function exportDesign(a: Record<string, unknown>, deps: ExportDeps = desktopExportDeps): Promise<Record<string, unknown>> {
  const format = String(a.format);
  const notice = pendingNotice();
  const s = useStore.getState();
  if (!s.doc.objects.length) refuse("empty", "p.tool.export_empty");
  warnPendingWork();
  const design = s.doc.name || "design";
  if (!(await deps.confirm(design, format))) refuse("not_confirmed", "p.tool.export_not_confirmed");
  let bytes: Uint8Array;
  try {
    bytes = await deps.render(format);
  } catch (e) {
    return refuse("export_failed", "p.tool.export_failed", { message: String((e as Error)?.message ?? e) });
  }
  const path = await deps.save(`${design}.${format}`, bytes, format);
  if (!path) refuse("cancelled", "p.tool.export_cancelled");
  s.toast(t("p.export.done", { name: fileName(path!) }), "success");
  const out: Record<string, unknown> = { file: fileName(path!), format, bytes: bytes.length };
  if (format === "pes") out.pes_version = pesVersionChoice();
  // VP3 and SEW have no stop: the file turns each into a colour change (P7)
  const stops = useStore.getState().plan?.stats?.stops ?? 0;
  if ((format === "vp3" || format === "sew") && stops) out.stops_saved_as_colour_changes = stops;
  return withNotice(out, notice);
}
