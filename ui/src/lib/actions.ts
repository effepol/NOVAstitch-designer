import { runImportSteps } from "../nova/core/registry";
import { askImportMinJump } from "../nova/core/importMinJump";
import { replaceAction } from "../nova/core/actionReplacement";
import { withNewDesignLocks } from "../nova/core/newDesign";
import { withMachineBase } from "../nova/core/machineBase";
import { t, tn } from "../nova/i18n/filum";
import { engine, type SvgText } from "../engine/client";
import { machineById, presetById } from "./machines";
import { conjugate, makeClone } from "./clones";
import { emptyDoc, useStore, withObjectsAdded } from "../store"; // NOVAstitch (module m, rev 2357): withObjectsAdded (module 0)
import type { DesignObject, ExportOptions, StitchDocument } from "../types";
import { objectBounds, transformObject, translateMat, unionBoxes, uid } from "./geometry";
import { dec, enc, isTauri, openFile, openFiles, saveFile, type OpenedFile } from "./platform";
import { pendingThreadList, THREAD_LIST_EXT } from "./threadList";
import { freshCopies } from "./copies";
import { checkDoc } from "./docCheck";
import { emit } from "../nova/core/events";
import { finishFirst, unfinished, warnPendingWork } from "../nova/core/pendingWork"; // NOVAstitch (module m, B40, rev 2462): Save and Export say what is not in the file yet
import { dropWriting } from "./textOps"; // NOVAstitch (module q, data, Architect, B69)
import { projectFormat, takeOtherFiles, type ProjectRead } from "../nova/core/project";
import { modulesReady } from "../nova/core/modules";
import { withHoop } from "../nova/core/hoopChoice";
import { addReference } from "./references";
import { tracciatiOf } from "../nova/satin-tools/svgTracciati"; // NOVAstitch (module m, rev 2342, 2347)

// every embroidery format the engine reads (crates/formats), extension aliases included
export const MACHINE_EXT = [
  ...["dst", "pes", "pec", "jef", "exp", "vp3", "xxx", "u01", "u00", "u02", "tbf", "sew"],
  ...["hus", "shv", "pcs", "pcd", "pcq", "pcm", "ksm", "max", "spx", "phb", "phc", "jpx"],
  ...["dsb", "dsz", "zxy", "tap", "dat", "stx", "emd", "exy", "e00", "e01", "e02", "fxy", "f00", "f01", "f02"],
  ...["zhs", "10o", "100", "bro", "gt", "inb", "mit", "new", "stc"],
];
const IMAGE_EXT = ["png", "jpg", "jpeg", "webp", "bmp", "gif"];

export const fit = (what: "hoop" | "design" | number = "hoop") =>
  window.dispatchEvent(new CustomEvent("filum:fit", { detail: what }));

/** Exported for NOVAstitch (module 0): the one place a design replaces the open one. */
export function loadDoc(doc: StitchDocument, path: string | null, warnings: string[] = [], read?: Omit<ProjectRead, "doc" | "warnings">) {
  const s = useStore.getState();
  // a design from a file: the fields every part of the app reads are there
  const checked = checkDoc(doc, emptyDoc());
  if (!checked) throw new Error(t("filum.messaggi.not_a_design"));
  if (checked.dropped) s.toast(tn("filum.messaggi.damaged_left_out", checked.dropped), "error");
  s.setDoc(checked.doc);
  s.set({ filePath: path, saved: true, past: [], future: [], selection: [], nodeSel: [], gradNodes: [], activeThread: null, anim: { ...s.anim, index: null, playing: false } });
  setTimeout(() => fit("hoop"), 0);
  // NOVAstitch: what the project format read (module a); without it, schema 0 = a Filum file
  emit("doc.loaded", {
    path,
    fromSchema: read?.fromSchema ?? checked.doc.nova?.schemaVersion ?? 0,
    migrated: read?.migrated ?? false,
    readOnly: read?.readOnly ?? false,
    warnings: [...warnings, ...(checked.dropped ? [t("filum.messaggi.damaged_objects_left_out", { n: checked.dropped })] : [])],
  });
}

/** Whether the design may be replaced: saved, empty, or the user says so. */
export function confirmDiscard(): boolean {
  const s = useStore.getState();
  return s.saved || !s.doc.objects.length || confirm(t("filum.messaggi.discard_unsaved_changes"));
}

/** NOVAstitch (module q, B69): a lettering being edited is finished; if it can't be, it is dropped, and the design counts
 *  as not saved: the question comes. */
export async function beforeDiscard(): Promise<void> {
  if (!unfinished() || (await finishFirst())) return;
  dropWriting();
  useStore.getState().set({ saved: false });
}

export function newDocument() {
  // NOVAstitch (module q, data, Architect, B69): finished first, so the question on unsaved changes counts it
  if (unfinished()) return void beforeDiscard().then(newDocument);
  if (!confirmDiscard()) return;
  loadDoc(newDesign(), null);
}

/** An empty design on the machine and hoop chosen for new designs (Preferences ▸ Export). */
export function newDesign() {
  // NOVAstitch (02/12, c.2): new designs lock «back and forth» (nova/core/newDesign.ts)
  // NOVAstitch (rev 1896): then the user's base values of the Machine section (nova/core/machineBase.tsx), the last word
  const doc = withMachineBase(withNewDesignLocks(emptyDoc()));
  const preset = presetById(localStorage.getItem("filum.machine") ?? "");
  if (!preset) return doc;
  const m = machineById(preset.id);
  const f = m.frames.find((x) => x.id === localStorage.getItem("filum.frame"));
  const design = withMachineBase(withNewDesignLocks({ ...doc, machine: { ...preset.values, profile: preset.id } }));
  // NOVAstitch: the machine's frame through withHoop (module a writes nova.hoopKind: a cap frame is "cap" from the first moment)
  return f
    ? withHoop(design, { source: "preset", id: `machine:${m.id}/${f.id}` }, (d) => ({ ...d, hoop: { name: `${m.brand} ${f.name}`.trim(), width: f.width, height: f.height, ...(f.shape ? { shape: f.shape } : {}) } }))
    : design;
}

/** `launch`: a file Filum was opened with replaces the design (once it has loaded; the user was asked already). */
async function handleBytes(name: string, path: string | null, bytes: Uint8Array, mode: "open" | "import" | "launch") {
  // NOVAstitch: a file opened at launch may come before the modules have started (module a reads .nsd)
  await modulesReady();
  const s = useStore.getState();
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  try {
    // NOVAstitch (module 0, contract rev 2153/2208): a picture is a reference picture, no more the auto-digitizer
    if (IMAGE_EXT.includes(ext)) {
      await addReference(name, bytes);
      return;
    }
    // thread lists: apply their colours to the design (Ink/Stitch apply thread list)
    if (THREAD_LIST_EXT.includes(ext)) {
      Object.assign(pendingThreadList, { name, bytes });
      s.setDialog("threadlist");
      return;
    }
    let doc: StitchDocument;
    let warnings: string[] = [];
    // NOVAstitch: a project goes through the registered project format (module a)
    const fmt = projectFormat();
    let read: ProjectRead | null = null;
    if (fmt?.extensions.includes(ext)) {
      try {
        read = fmt.read(name, bytes);
      } catch (e) {
        // its message names the file («File danneggiato: …»); the open design stays as it was
        s.toast((e as Error).message, "error");
        return;
      }
      doc = read.doc;
      warnings = read.warnings;
    } else if (ext === "svg") {
      // NOVAstitch (module m, rev 2357): read in readSvgImport, shared with the import command (m.file.importSvg)
      const r = await readSvgImport(name, bytes);
      doc = r.doc;
      // NOVAstitch (rev 1988 point 7): a minimum jump from the file: «Align with the design's values?» first,
      // so that «Align» is one step with the import; the design is this one, or the file's when it opens as new
      const own = mode === "launch" || (mode === "open" && !s.doc.objects.length);
      doc = { ...doc, objects: await askImportMinJump(doc.objects, (own ? doc : s.doc).machine?.trimDistance ?? 10) };
      warnings = r.warnings;
    } else if (ext === "filum" || ext === "json") {
      doc = JSON.parse(dec.decode(bytes));
    } else {
      doc = await engine.importEmbroidery(bytes, name);
    }
    const project = read !== null || ext === "filum" || ext === "json";
    if (mode === "launch" || (mode === "open" && (project || !s.doc.objects.length))) {
      if (mode !== "launch" && !confirmDiscard()) return;
      if (read) loadDoc(doc, path, warnings, read);
      else loadDoc(doc, ext === "filum" ? path : null, warnings);
    } else {
      // merge into the current design, centred in the hoop (NOVAstitch, module m, rev 2357: in mergeImported,
      // shared with the import command; on the design as it is at the commit, not as it was before the awaits)
      let ids: string[] = [];
      s.commit((d) => {
        const merged = mergeImported(d, doc);
        ids = merged.ids;
        return merged.doc;
      });
      s.select(ids);
    }
    for (const w of warnings) s.toast(w);
    s.toast(t("filum.messaggi.loaded_name", { name }), "success");
  } catch (e) {
    s.toast(t("filum.messaggi.could_not_open_name_message", { name, message: (e as Error).message }), "error");
  }
}

/**
 * NOVAstitch (module m, rev 2357): an SVG read as File ▸ Import reads it, without windows: the engine's import, its
 * texts, the import steps the modules register, then tracciatiOf (the elements not already digitized, no
 * inkstitch:/filum:/embroider_ attributes, come in as tracciati to digitize, without stitches, so no minimum jump is
 * left to ask about). Shared by handleBytes and the import command (m.file.importSvg).
 */
export async function readSvgImport(name: string, bytes: Uint8Array): Promise<{ doc: StitchDocument; warnings: string[] }> {
  const text = dec.decode(bytes);
  const r = await engine.importSvg(text);
  let doc = await withSvgTexts(r.document, r.texts ?? []);
  // NOVAstitch (03/12): the import steps the modules register (nova/core/registry); none: as before
  doc = { ...doc, objects: runImportSteps(doc.objects, { format: "svg", doc }) };
  // NOVAstitch (module m, rev 2342, 2347): the elements not already digitized come in as tracciati to digitize
  doc = tracciatiOf(doc, text);
  return { doc: { ...doc, name: name.replace(/\.[^.]+$/, "") }, warnings: r.warnings };
}

/**
 * NOVAstitch (module m, rev 2357): an imported design merged into this one, centred in the hoop, as File ▸ Import
 * does (Filum's code, made pure): its groups, letterings, gradients and blends get new ids (it may be the same file
 * again); threads of a colour the design has are shared. Gives the design and the new objects' ids.
 */
export function mergeImported(current: StitchDocument, doc: StitchDocument): { doc: StitchDocument; ids: string[] } {
  const box = unionBoxes(doc.objects.map(objectBounds));
  const dx = box ? current.hoop.width / 2 - (box.x + box.w / 2) : 0;
  const dy = box ? current.hoop.height / 2 - (box.y + box.h / 2) : 0;
  const m = translateMat(dx, dy);
  const fresh = freshCopies(doc, doc.objects);
  const objs = fresh.objects.map((o) => {
    const t = transformObject(o, m);
    // a clone moved with its original keeps its place relative to it
    return o.clone ? { ...t, clone: { ...conjugate(o.clone, m), of: fresh.ids.get(o.clone.of) ?? o.clone.of } } : t;
  });
  return { doc: withObjectsAdded(current, objs, doc.threads, fresh.parents, fresh.names), ids: objs.map((o) => o.id) };
}

/** NOVAstitch (module m, rev 2357): the file window, as File ▸ Open and Import use it (a file that can't be read says so). */
export const pickFileForImport = (filters: Parameters<typeof openFile>[0]) => pickFile(filters);

/** NOVAstitch: open a file's bytes as File ▸ Open does (the project format's hook test uses it). */
export const openBytes = (name: string, path: string | null, bytes: Uint8Array) => openAll([{ name, path, bytes }], "open");

/**
 * NOVAstitch (module q, data, Architect): files of presets are installed, all in one window, and the open design stays;
 * of the others the first is opened, as Filum does at launch.
 */
async function openAll(files: OpenedFile[], mode: "open" | "import" | "launch") {
  await modulesReady();
  await beforeDiscard();
  const [f, ...rest] = await takeOtherFiles(files);
  if (!f) return;
  // a restored design with unsaved changes is asked about at launch too
  if (mode === "launch" && !confirmDiscard()) return;
  await handleBytes(f.name, f.path, f.bytes, mode);
  if (rest.length) useStore.getState().toast(tn("filum.messaggi.opened_open_the_others", rest.length, { name: f.name }));
}

export async function openDocument() {
  // NOVAstitch: the project format's extensions (module a: .nsd) first
  const fmt = projectFormat();
  const projectExt = fmt ? fmt.extensions.filter((e) => e !== "json") : [];
  // NOVAstitch (module q): several at once, for files of presets
  const files = await picked(() => openFiles([
    { name: t("filum.messaggi.all_supported"), extensions: [...new Set([...projectExt, "filum", "svg", ...MACHINE_EXT, ...IMAGE_EXT])] },
    ...(fmt ? [{ name: fmt.filterName(), extensions: projectExt }] : []),
    { name: t("filum.messaggi.filum_project"), extensions: ["filum"] },
    { name: t("filum.messaggi.ink_stitch_svg"), extensions: ["svg"] },
    { name: t("filum.messaggi.embroidery_files"), extensions: MACHINE_EXT },
  ]));
  if (files?.length) await openAll(files, "open");
}

/** The file picker; a file that can't be read says so. */
const pickFile = (filters: Parameters<typeof openFile>[0]) => picked(() => openFile(filters));
async function picked<T>(pick: () => Promise<T>): Promise<T | null> {
  try {
    return await pick();
  } catch (e) {
    useStore.getState().toast(t("filum.messaggi.could_not_open_the_file", { v1: (e as Error)?.message ?? e }), "error");
    return null;
  }
}

export async function importFile() {
  const f = await pickFile([
    { name: t("filum.messaggi.artwork_embroidery"), extensions: ["svg", ...MACHINE_EXT, ...IMAGE_EXT] },
  ]);
  if (f) await handleBytes(f.name, f.path, f.bytes, "import");
}

/**
 * Desktop: open the file Filum was started with ("Open with Filum",
 * a double-clicked design or picture), and on macOS the files the system hands
 * over while it runs. A file opened at launch replaces the restored design
 * instead of being merged into it.
 */
export async function openLaunchFiles() {
  if (!isTauri) return;
  const [{ invoke }, { listen }, { readFile }] = await Promise.all([
    import("@tauri-apps/api/core"),
    import("@tauri-apps/api/event"),
    import("@tauri-apps/plugin-fs"),
  ]);
  const openQueued = async () => {
    const files: OpenedFile[] = [];
    for (const path of await invoke<string[]>("startup_files")) {
      const name = path.split(/[\\/]/).pop() ?? path;
      try {
        files.push({ name, path, bytes: await readFile(path) });
      } catch (e) {
        useStore.getState().toast(t("filum.messaggi.could_not_open_name_v2", { name, v2: (e as Error).message ?? e }), "error");
      }
    }
    // replaced only once the file has loaded (a broken file leaves the design as it was)
    await openAll(files, "launch");
  };
  await listen("open-files", () => void openQueued());
  await openQueued();
}

export const openDroppedFile = (file: File) => openDroppedFiles([file]);
/** NOVAstitch (module q): all the files dropped, for those of presets. */
export async function openDroppedFiles(files: Iterable<File>) {
  await openAll(await Promise.all([...files].map(async (f) => ({ name: f.name, path: null, bytes: new Uint8Array(await f.arrayBuffer()) }))), "import");
}

export async function saveDocument(saveAs = false): Promise<boolean> {
  if (unfinished() && !(await finishFirst())) return false; // NOVAstitch (module q, data, Architect, B69): the lettering being edited first
  warnPendingWork(); // NOVAstitch (module m, B40, rev 2462): before the file window, both branches
  const s = useStore.getState();
  const doc = s.doc;
  let path: string | null;
  // NOVAstitch: the project format decides where and how (module a: .nsd, in two steps)
  const fmt = projectFormat();
  if (fmt) {
    try {
      path = await fmt.save(doc, { saveAs });
    } catch (e) {
      s.toast(t("filum.messaggi.could_not_save_v1", { v1: (e as Error)?.message ?? e }), "error");
      return false;
    }
    if (!path) return false;
    useStore.getState().set({ saved: useStore.getState().doc === doc, filePath: path });
    s.toast(t("filum.messaggi.saved"), "success");
    emit("doc.saved", { path });
    return true;
  }
  const bytes = enc.encode(JSON.stringify(doc, null, 1));
  try {
    path = await saveFile(`${doc.name || "design"}.filum`, bytes, [{ name: t("filum.messaggi.filum_project"), extensions: ["filum"] }], saveAs ? null : s.filePath);
  } catch (e) {
    s.toast(t("filum.messaggi.could_not_save_v1", { v1: (e as Error)?.message ?? e }), "error");
    return false;
  }
  if (!path) return false;
  // saved is what was written: edits made while the file was written stay unsaved
  s.set({ saved: useStore.getState().doc === doc, filePath: path.includes("/") || path.includes("\\") ? path : s.filePath });
  s.toast(t("filum.messaggi.saved"), "success");
  emit("doc.saved", { path });
  return true;
}

/** Export; `fileName` (without extension) defaults to the document name. */
export async function exportDesign(format: string, opts: ExportOptions = {}, fileName?: string) {
  if (unfinished() && !(await finishFirst())) return; // NOVAstitch (module q, data, Architect, B69): the lettering being edited first
  warnPendingWork(); // NOVAstitch (module m, B40, rev 2462)
  const s = useStore.getState();
  try {
    const bytes = await engine.export(s.doc, format, opts);
    const name = `${fileName || s.doc.name || "design"}.${format}`;
    const path = await saveFile(name, bytes, [{ name: format.toUpperCase(), extensions: [format] }]);
    if (path) s.toast(t("filum.messaggi.exported_name", { name }), "success");
  } catch (e) {
    s.toast(t("filum.messaggi.export_failed_message", { message: (e as Error).message }), "error");
  }
}

export async function optimizeOrder() {
  if (unfinished() && !(await finishFirst())) return; // NOVAstitch (module q, data, Architect, B69): the lettering being edited first
  const s = useStore.getState();
  if (!s.doc.objects.length) return;
  // NOVAstitch (contract rev 1888): a module's replacement (module r's optimizer) runs instead (nova/core/actionReplacement)
  if (await replaceAction("optimizeOrder")) return;
  const r = await engine.optimize(s.doc);
  // the order applied to the design as it is now: edits made meanwhile stay, new objects go last
  s.commit((d) => {
    const byId = new Map(d.objects.map((o) => [o.id, o]));
    const ordered = r.order.map((id) => byId.get(id)).filter((o): o is DesignObject => !!o);
    const placed = new Set(ordered.map((o) => o.id));
    return { ...d, objects: [...ordered, ...d.objects.filter((o) => !placed.has(o.id))] };
  });
  s.toast(
    t("filum.messaggi.optimised_colour_changes_colorchangesbefore_colorchangesafter", { colorChangesBefore: r.colorChangesBefore, colorChangesAfter: r.colorChangesAfter, v3: Math.round(r.travelBeforeMm), v4: Math.round(r.travelAfterMm) }),
    "success",
  );
}

export function selectAll() {
  const s = useStore.getState();
  s.select(s.doc.objects.filter((o) => o.visible && !o.locked).map((o) => o.id));
}

export function nudge(dx: number, dy: number) {
  const s = useStore.getState();
  if (!s.selection.length) return;
  const m = translateMat(dx, dy);
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (s.selection.includes(o.id) && !o.locked ? transformObject(o, m) : o)) }));
}

export function centerInHoop() {
  const s = useStore.getState();
  const ids = s.selection.length ? s.selection : s.doc.objects.map((o) => o.id);
  const box = unionBoxes(s.doc.objects.filter((o) => ids.includes(o.id)).map(objectBounds));
  if (!box) return;
  const m = translateMat(s.doc.hoop.width / 2 - (box.x + box.w / 2), s.doc.hoop.height / 2 - (box.y + box.h / 2));
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.includes(o.id) ? transformObject(o, m) : o)) }));
}

/** Hand-off slots for dialogs opened by other parts of the UI. */
/** What the digitizer opens with: a picture, and the output (shapes or cross stitch). */
export const pending: { image: { name: string; bytes: Uint8Array } | null; output: "shapes" | "cross" | null } = {
  image: null,
  output: null,
};

/** Open the digitizer, optionally set to an output (cross stitch from a picture). */
export function openDigitizer(output?: "shapes" | "cross") {
  pending.output = output ?? null;
  useStore.getState().setDialog("digitize");
}

/** Linked clones of the selection (Alt+D): they follow their originals. */
export function cloneSelection() {
  const s = useStore.getState();
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id));
  if (!sel.length) return;
  const columns = new Map<string, string>(); // NOVAstitch (module q, data, Architect, B112): the visits of one column stay one column
  const clones = sel.map((o) => makeClone(o, 5, columns));
  s.addObjects(clones);
  s.select(clones.map((c) => c.id));
  s.toast(tn("filum.messaggi.n_clones_follow", clones.length));
}

/**
 * SVG <text> as lettering (Ink/Stitch asks to convert text to paths first):
 * each text set in the default font at its size and colour, where it was
 * in the sewing order, aligned like the SVG text.
 */
export async function withSvgTexts(doc: StitchDocument, texts: SvgText[]): Promise<StitchDocument> {
  if (!texts.length) return doc;
  const { createLettering } = await import("./textOps");
  const objects = [...doc.objects];
  const threads = [...doc.threads];
  // last first, so the sewing positions stay valid; texts at one position
  // also last first (reversed before the stable sort), so they keep document order
  for (const t of [...texts].reverse().sort((a, b) => b.index - a.index)) {
    let thread = threads.find((x) => x.color.toLowerCase() === t.color.toLowerCase());
    if (!thread) {
      thread = { id: uid("t"), name: t.color, color: t.color, brand: "", code: "" };
      threads.push(thread);
    }
    // SVG sizes are the em; lettering sizes the capitals (about 0.7 em)
    let objs = await createLettering(t.text, [t.x, t.y], Math.max(3, t.size * 0.7), thread.id);
    if (!objs.length) continue;
    const box = unionBoxes(objs.map(objectBounds));
    if (box) {
      // the SVG text starts (or is centred / ends) at x, on the baseline at y
      const ax = t.anchor === "middle" ? box.x + box.w / 2 : t.anchor === "end" ? box.x + box.w : box.x;
      const m = translateMat(t.x - ax, t.y - (box.y + box.h));
      objs = objs.map((o) => transformObject(o, m));
    }
    objects.splice(Math.min(t.index, objects.length), 0, ...objs);
  }
  return { ...doc, objects, threads };
}
