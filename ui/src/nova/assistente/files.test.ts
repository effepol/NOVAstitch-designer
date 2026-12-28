// Module p, phase 2, files: «salva come nuovo» never writes over a file (beside the design's file under a free
// name; a design never saved asks the Save dialog, a name that exists is refused); «esporta» writes only after
// the user's yes in the program's window and the Save dialog, and refuses with the reason otherwise. Neither
// changes the design or leaves an Undo step.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import type { SaveNewDeps } from "../core/saveNew";
import { exportDesign, pesVersionChoice, saveAsNewFile, type ExportDeps } from "./tools/files";
import { TOOLS } from "./catalogue";
import { checkArgs } from "./args";

async function main() {
  setLanguage("it");
  const S = () => useStore.getState();
  const d0 = { ...emptyDoc(), name: "Logo", threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const sq = blankObject(d0, [shapeToolObject("rect", { x: 10, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path], defaultStitch("fill"), "Quadrato", "t1", "a");
  const reset = (filePath: string | null) => {
    S().setDoc({ ...d0, objects: [sq] }, { history: false });
    S().set({ past: [], future: [], selection: [], filePath, saved: false });
  };
  const codeOf = async (p: Promise<unknown>) =>
    p.then(
      () => null,
      (e: { code?: string; message?: string }) => e,
    );

  // save as new: a disk of files
  const disk = new Map<string, Uint8Array>();
  let asked = 0;
  let answer: string | null = null;
  const deps: SaveNewDeps = {
    writeNew: async (p, b) => (disk.has(p) ? false : (disk.set(p, b), true)),
    askPath: async () => (asked++, answer),
  };

  reset("/lavori/Logo.nsd");
  disk.set("/lavori/Logo.nsd", new Uint8Array([1]));
  disk.set("/lavori/Logo (assistente 1).nsd", new Uint8Array([2]));
  let r = await saveAsNewFile(deps);
  check(r.file === "Logo (assistente 2).nsd" && disk.get("/lavori/Logo.nsd")![0] === 1 && disk.get("/lavori/Logo (assistente 1).nsd")![0] === 2, "save_as_new beside the file: the first free name, nothing written over");
  check(asked === 0 && S().filePath === "/lavori/Logo (assistente 2).nsd" && S().past.length === 0, "  no dialog, the new file is the design's, no Undo step");

  reset(null);
  answer = "/lavori/logo-v2.nsd";
  r = await saveAsNewFile(deps);
  check(asked === 1 && r.file === "logo-v2.nsd" && disk.has("/lavori/logo-v2.nsd"), "a design never saved: the Save dialog, the name the user gives");
  reset(null);
  const e1 = await codeOf(saveAsNewFile(deps));
  check(e1?.code === "file_exists" && !!e1.message, "a name that exists: refused, nothing written");
  reset(null);
  answer = null;
  const e2 = await codeOf(saveAsNewFile(deps));
  check(e2?.code === "cancelled", "the Save dialog cancelled: refused «cancelled»");

  // export
  const log: string[] = [];
  let yes = true;
  let where: string | null = "/lavori/Logo.dst";
  const ex: ExportDeps = {
    confirm: async (design, format) => (log.push(`ask ${design} ${format}`), yes),
    render: async (format) => (log.push(`render ${format}`), new Uint8Array(42)),
    save: async (name) => (log.push(`save ${name}`), where),
  };
  reset("/lavori/Logo.nsd");
  const before = JSON.stringify(S().doc);
  r = await exportDesign({ format: "dst" }, ex);
  check(r.file === "Logo.dst" && r.bytes === 42 && log.join(",") === "ask Logo dst,render dst,save Logo.dst", "export_design: the user's yes first, then the file, then the Save dialog");
  check(JSON.stringify(S().doc) === before && S().past.length === 0, "  the design unchanged, no Undo step");
  log.length = 0;
  yes = false;
  const e3 = await codeOf(exportDesign({ format: "pes" }, ex));
  check(e3?.code === "not_confirmed" && log.join(",") === "ask Logo pes", "the user says no: refused, nothing made or written");
  yes = true;
  where = null;
  log.length = 0;
  const e4 = await codeOf(exportDesign({ format: "pes" }, ex));
  check(e4?.code === "cancelled", "the Save dialog cancelled: refused «cancelled»");
  S().setDoc({ ...d0, objects: [] }, { history: false });
  log.length = 0;
  const e5 = await codeOf(exportDesign({ format: "dst" }, ex));
  check(e5?.code === "empty" && log.length === 0, "an empty design: refused before asking");
  const failing: ExportDeps = { ...ex, render: async () => Promise.reject(new Error("troppi punti")) };
  reset(null);
  const e6 = await codeOf(exportDesign({ format: "dst" }, failing));
  check(e6?.code === "export_failed" && !!e6.message?.includes("troppi punti"), "the engine fails: refused with its reason");

  // PES: the user's PES version (P10): 6 unless 1 was chosen by hand
  const mem = new Map<string, string>();
  const ls = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) } });
  reset("/lavori/Logo.nsd");
  where = "/lavori/Logo.pes";
  r = await exportDesign({ format: "pes" }, ex);
  check(r.pes_version === 6 && pesVersionChoice() === 6, "export_design: PES 6 unless chosen otherwise");
  mem.set("filum.pesVersion", "1");
  r = await exportDesign({ format: "pes" }, ex);
  check(r.pes_version === 1 && pesVersionChoice() === 1, "  PES 1 when the user chose it by hand");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: ls });

  // only machine formats
  const schema = TOOLS.find((x) => x.name === "export_design")!.inputSchema;
  check(!checkArgs(schema, { format: "png_realistic" }).ok && !checkArgs(schema, { format: "svg" }).ok && checkArgs(schema, { format: "dst" }).ok, "pictures and project files are not machine formats: refused by the schema");

  done("assistente/files");
}
void main();
