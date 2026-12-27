// Module k (Font Creator): the font being made in the app, and the cell open
// in the canvas. Opening a cell puts the glyph in the canvas as the design
// (the cell is its hoop), so every tool of the program digitizes it; the
// user's own design is put aside and comes back when the cell is closed.
// While a cell is open, every change of the design is the glyph's.

import { useSyncExternalStore, type ReactNode } from "react";
import "./texts";
import { t } from "../core/i18n";
import { showCanvasStrip, showModeBar, takeSaveKey } from "../core/registry";
import { closePanel, openPanel } from "../core/openPanels";
import { on } from "../core/events";
import { useStore } from "../../store";
import { fit } from "../../lib/actions";
import { saveFile } from "../../lib/platform";
import type { Hoop, StitchDocument } from "../../types";
import { partFileName, testSheet } from "./sheet";
import { appEngine, type FontEngine } from "./engine";
import type { Issue } from "../../lib/issues";
import { glyphIssues, type FontIssue } from "./checks";
import { accentOf, applyToAll, composeAccent, groupsChanged, makeRtl, trimPieces, type ApplyGroup } from "./tools";
import { cellHoop, fromCell, toCell } from "./cell";
import { designOf } from "./glyphs";
import { emptyGlyph, glyphOf, newFont, type FontProject, type GlyphStatus, LETTER_SIDES, type LetterSide } from "./model";
import { asSewn, type AsSewn } from "./recipe/asSewn";
import { freeAfter, handEnds, piecesOf } from "./recipe/hand";
import { isTappa, type Tappa } from "./steps";
import type { Prefs } from "../core/prefs";
import { assignUnassigned, importEmbroideryFiles, importOutlineFont, importSvgFiles, notTheAuthor, readOutlineFont, type ImportResult, type OutlineFont } from "./outlines";
import { fontSaved } from "./source";
import { openProgress } from "../core/progress";
import { fontFile, letteringFont, readFontFile } from "./nsdFont";
import { fontIdentity } from "./workFile";
import { recipesInWorker, type RecipeRunner } from "./recipe/client";
import { keptFrom, type FontRecipes, type Kept } from "./recipe/fontRecipes";
import { notOptimized } from "./noOptimize";
import { recipeInput } from "./recipe/input";
import { fontJoins, packJoins, type FontJoins, type JoinTable } from "./recipe/joins";
import type { Shape } from "./recipe/prepare";
import { shapesInWorkers, type ShapeRunner } from "./recipe/prepareRun";
import { fontShapes, shapeWork, tablesFor } from "./recipe/shapes";
import { copyFontFolder, FONT_DIR, fontFolders, fontZip, licenseText, openFontFolder, openFont, pickFontFolder, saveFont, saveProblem, tauriFontStore, type FontStore, type PickedFolder } from "./folder";

/** An exported font: how many letters have their way, and the ones to look at. */
export interface Exported {
  font: FontProject;
  letters: number;
  /** Sewn cleanly only with a column cut. */
  cut: string[];
  /** They sew cleanly as they are. */
  fine: string[];
  /** Of parts that stand apart: a cut between them. */
  apart: string[];
  /** No clean way found, and there would be something to gain. */
  none: string[];
  /** With a start or an end by hand that can't be kept. */
  lost: string[];
  /** Of the letters that can be prepared for the letterings, how many the file has (a .nsd only). */
  prepared?: { ready: number; of: number };
}

export interface Session {
  font: FontProject;
  /** The folder the font was saved in or opened from (FONT/<name>); null: never saved. */
  dir: string | null;
  /** Changed since it was last saved. */
  dirty: boolean;
  /** The character whose cell is open in the canvas. */
  editing: string | null;
  /** Which of its versions: left-to-right, or right-to-left (rtl.svg). */
  variant: "ltr" | "rtl";
  /** The last outcome to show (saved, refused…). */
  message: { kind: "ok" | "error"; text: string } | null;
  busy: boolean;
  /** «Chiudi il Creatore di font» asked with unsaved changes: Save / Don't save / Cancel shown. */
  closing: boolean;
  /** In the Font Creator's mode (entered from Tools › Font Creator, left with «Esci»). */
  mode: boolean;
  /** A font is open (new, opened or loaded): without one the panel shows step 0. */
  started: boolean;
  /** The step shown in the panel (k-10). */
  tappa: Tappa;
  /** The fonts saved in FONT, as last read (step 0 lists them). */
  fonts: string[];
  /** The group the cassa shows in step 3 (k-12): "masters" or a group of charset.ts. */
  cassa: string;
  /** The test line's text under the canvas in step 3 (k-12). */
  prova: string;
  /** «Apri font da un'altra cartella…»: FONT has a folder by that name; the folder waits for a new one. */
  /** What the last export made (module q, B71): shown while the font is still the one exported. */
  exported?: Exported | null;
  copying?: { picked: PickedFolder; name: string; suggested: string } | null;
}

/** The test line's text until one writes another (letters, not words to translate). */
export const PROVA_SAMPLE = "AVATAR HOHO noon";

/** The panel's id (module 0's registry). */
export const FONT_PANEL = "k.fontCreator";

let state: Session = { font: newFont(), dir: null, dirty: false, editing: null, variant: "ltr", message: null, busy: false, closing: false, mode: false, started: false, tappa: "open", fonts: [], cassa: "masters", prova: PROVA_SAMPLE };
const listeners = new Set<() => void>();
const set = (patch: Partial<Session>) => {
  state = { ...state, ...patch };
  rememberTappa();
  syncBench();
  for (const fn of [...listeners]) fn();
};

// --- the mode (k-11) ------------------------------------------------------------------
// Tools › Font Creator enters it: the user's design is put aside, untouched; the canvas
// shows the open letter, or nothing; the red bar (module 0's showModeBar) is shown. Only
// «Esci» leaves it: another panel or tool does not, the Sequence opens with the letter open.

/** The red bar's content (RedBar.tsx, set by install.ts: the session does not import the panel). */
let barRender: () => ReactNode = () => null;
export const setModeBarRender = (fn: () => ReactNode) => {
  barRender = fn;
};
let offMode: (() => void) | null = null;

// --- the bench of step 3 (k-12) -----------------------------------------------------------
// In the mode, at step 3 «Lettere» with a font open: above the canvas the cassa (module 0's
// showCanvasStrip, top), below it the test line (bottom). Elsewhere, and after «Esci», neither.

/** The strips' content (Banco.tsx, set by install.ts). */
let benchRender: { top: () => ReactNode; bottom: () => ReactNode } = { top: () => null, bottom: () => null };
export const setBenchRender = (r: { top: () => ReactNode; bottom: () => ReactNode }) => {
  benchRender = r;
};
/** The strips' heights, CSS px. */
export const CASSA_HEIGHT = 96;
export const PROVA_HEIGHT = 72;
let offBench: (() => void) | null = null;

function syncBench(): void {
  const want = state.mode && state.started && state.tappa === "letters";
  if (want && !offBench) {
    const offTop = showCanvasStrip({ id: "k.cassa", module: "k", side: "top", height: CASSA_HEIGHT, render: () => benchRender.top() });
    const offBottom = showCanvasStrip({ id: "k.prova", module: "k", side: "bottom", height: PROVA_HEIGHT, render: () => benchRender.bottom() });
    offBench = () => {
      offTop();
      offBottom();
    };
  } else if (!want && offBench) {
    offBench();
    offBench = null;
  }
}

/** The cassa's group (a click on its tab). */
export const setCassa = (group: string): void => set({ cassa: group });
/** The test line's text, as one writes it. */
export const setProva = (text: string): void => set({ prova: text });

/** Strumenti › Creatore di font: into the mode, the panel open. */
export function enterFontCreator(): void {
  if (!state.mode) {
    putAside();
    showBench();
    const offBar = showModeBar({ id: "k.mode", module: "k", render: () => barRender() });
    // Ctrl S, Ctrl Shift S, File › Save and Save as save the font, never the design set aside (k-14);
    // «Salva con nome» as «Salva»: the font with its own name, no new name asked (Signor Poletti, 04/12)
    const offSave = takeSaveKey({ id: "k.save", module: "k", save: () => saveCurrent() });
    offMode = () => {
      offSave();
      offBar();
    };
    set({ mode: true });
  }
  openPanel(FONT_PANEL);
}

/** The user's design put aside (once), with its history, selection and file. */
function putAside(): void {
  const s = useStore.getState();
  if (!stash) stash = { doc: s.doc, past: s.past, future: s.future, saved: s.saved, filePath: s.filePath, selection: s.selection };
}

/** No letter open in the mode: an empty canvas (the user's design stays aside). */
function showBench(): void {
  const f = state.font;
  lastDoc = null;
  useStore.getState().set({ doc: designOf(f, [], String(f.info.name || "").trim() || t("k.untitled")), past: [], future: [], saved: true, filePath: null, selection: [] });
}

export const session = (): Session => state;
export const subscribeSession = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useSession = (): Session => useSyncExternalStore(subscribeSession, session, session);

/** The disk (desktop app) or null; the tests set their own. */
let storeOf: () => FontStore | null = tauriFontStore;
/** The FONT folder's store now (the lettering's font source reads it). */
export const fontStore = (): FontStore | null => storeOf();
export const setFontStore = (fn: () => FontStore | null) => {
  storeOf = fn;
};

/** A change to the font (info, guides, a glyph…). */
export function changeFont(fn: (f: FontProject) => FontProject): void {
  set({ font: fn(state.font), dirty: true, message: null });
}

/** Start again with an empty font (or with this one). */
export function startFont(f: FontProject = newFont(), dir: string | null = null): void {
  if (state.editing) closeCell();
  // a font opened again: the step where one was with it (the program's settings); else «Imposta»
  set({ font: f, dir, dirty: false, message: null, started: true, tappa: (dir && remembered[dir]) || "setup" });
}

// --- the steps (k-10) --------------------------------------------------------------
// The step one was at, per font, is kept in the program's settings (nova-prefs.json in
// the app's config folder, key «k.tappe»: font folder → step), never in the font's files:
// entering with a font open, or opening it again after a restart, goes back there.

export const TAPPE_PREF = "k.tappe";
let remembered: Record<string, Tappa> = {};
let tappePrefs: Prefs | null = null;

/** At start: the steps kept last time; changes are kept there. */
export function loadTappe(p: Prefs): void {
  const saved = p.get<Record<string, unknown>>(TAPPE_PREF);
  remembered = Object.fromEntries(Object.entries(saved && typeof saved === "object" ? saved : {}).filter((e): e is [string, Tappa] => isTappa(e[1])));
  tappePrefs = p;
}

function rememberTappa(): void {
  const { dir, tappa, started } = state;
  if (!dir || !started || tappa === "open" || remembered[dir] === tappa) return;
  remembered = { ...remembered, [dir]: tappa };
  // one write at a time (each writes a temporary file and renames it): the last one wins
  const p = tappePrefs;
  if (p) writing = writing.then(() => p.set(TAPPE_PREF, remembered)).catch((e) => console.warn("nova: the Font Creator's step could not be kept", e));
}
let writing: Promise<void> = Promise.resolve();
/** The steps kept so far written (the tests wait on it). */
export const tappeWritten = (): Promise<void> => writing;

/** Show a step of the panel (step 0 is where one opens a font). */
export function goTappa(tappa: Tappa): void {
  if (tappa === state.tappa) return;
  set({ tappa, message: null });
}

// --- the cell in the canvas --------------------------------------------------

type Stash = Pick<ReturnType<typeof useStore.getState>, "doc" | "past" | "future" | "saved" | "filePath" | "selection">;
let stash: Stash | null = null;
let lastDoc: StitchDocument | null = null;

/** The open cell's design back into the font. */
function writeBack(): void {
  const ch = state.editing;
  if (!ch) return;
  const doc = useStore.getState().doc;
  if (doc === lastDoc) return;
  lastDoc = doc;
  const f = state.font;
  const g = glyphOf(f, ch);
  const objects = fromCell(f, doc.objects);
  const threads = doc.threads.map((x) => ({ ...x }));
  if (state.variant === "rtl") {
    set({ font: { ...f, threads, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...g, rtlObjects: objects } } }, dirty: true });
    return;
  }
  const status: GlyphStatus = objects.length ? (g.status === "todo" ? "doing" : g.status) : g.status === "done" ? "done" : "todo";
  // a setting changed by hand on this glyph: «Applica a tutte» leaves it (k.32)
  const edited = [...new Set([...g.edited, ...groupsChanged(g.objects, objects)])];
  // NOVAstitch (module q, data, Architect): a start or an end moved by hand is the digitizer's again (B55)
  const free = freeAfter(g, objects);
  const { free: _f, ...kept } = g;
  void _f;
  set({ font: { ...f, threads, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...kept, objects, status, edited, ...(free ? { free } : {}) } } }, dirty: true });
}

// NOVAstitch (module q, data, Architect): who chooses a letter's start and end (B55). `chars`: the letters, or all.
/** The program may choose the start or the end of these letters (`free`), or the points set on them stay. */
export function setFreeEnds(sides: readonly LetterSide[], free: boolean, chars?: readonly string[]): void {
  writeBack();
  changeFont((f) => {
    const glyphs = { ...f.glyphs };
    for (const ch of chars ?? Object.keys(glyphs)) {
      const g = glyphs[ch];
      if (!g?.objects.length) continue;
      const next = LETTER_SIDES.filter((x) => (sides.includes(x) ? free : g.free?.includes(x)));
      const { free: _f, ...kept } = g;
      void _f;
      glyphs[ch] = next.length ? { ...kept, free: next } : kept;
    }
    return { ...f, glyphs };
  });
}

/** Put a glyph in the canvas (its cell as the hoop). */
export function openCell(ch: string, variant: "ltr" | "rtl" = "ltr"): void {
  writeBack();
  const s = useStore.getState();
  putAside();
  const f = state.font;
  const objs = variant === "rtl" ? glyphOf(f, ch).rtlObjects : glyphOf(f, ch).objects;
  const doc: StitchDocument = { ...designOf(f, toCell(f, objs), `${String(f.info.name || "Font")} · ${ch}${variant === "rtl" ? " ←" : ""}`), hoop: cellHoop(f, ch) };
  lastDoc = doc;
  s.set({ doc, past: [], future: [], saved: true, filePath: null, selection: [] });
  set({ editing: ch, variant });
  setTimeout(() => fit("hoop"), 0);
}

/** The letter closed: in the mode an empty canvas; outside it (the tests) the user's design back. */
export function closeCell(): void {
  writeBack();
  set({ editing: null, variant: "ltr" });
  lastDoc = null;
  if (state.mode) showBench();
  else giveBack();
  setTimeout(() => fit("hoop"), 0);
}

/** The user's design back, as it was put aside. */
function giveBack(): void {
  if (stash) useStore.getState().set(stash);
  stash = null;
}

/**
 * «Esci» (the red bar): the open cell back into the font, the user's design back
 * in the canvas, the bar gone, the panel closed. With unsaved changes it asks
 * first (Save / Don't save / Cancel, answered with answerClose).
 */
export function closeFontCreator(): void {
  writeBack();
  if (state.dirty) return set({ closing: true, message: null });
  finishClose();
}

/** The answer to «save the changes?»: cancel leaves everything as it was. */
export async function answerClose(choice: "save" | "discard" | "cancel"): Promise<void> {
  if (choice === "cancel") return set({ closing: false });
  if (choice === "save") {
    await saveCurrent();
    // not saved (no name, refused…): the panel stays, with the reason
    if (state.dirty) return set({ closing: false });
  }
  finishClose();
}

/** «Esci»: the letter into the font, the user's design back, the red bar gone, the panel closed. */
function finishClose(): void {
  set({ closing: false });
  if (state.editing) {
    writeBack();
    set({ editing: null, variant: "ltr" });
    lastDoc = null;
  }
  giveBack();
  offMode?.();
  offMode = null;
  set({ mode: false });
  closePanel(FONT_PANEL);
  setTimeout(() => fit("hoop"), 0);
}

/** The cell open again after a change that moves it (font height, guides): the glyph keeps its place on the baseline. */
export function refreshCell(): void {
  if (!state.editing) return;
  const ch = state.editing;
  writeBack();
  const f = state.font;
  const g = glyphOf(f, ch);
  const doc = { ...useStore.getState().doc, objects: toCell(f, state.variant === "rtl" ? g.rtlObjects : g.objects), hoop: cellHoop(f, ch) };
  lastDoc = doc;
  useStore.getState().set({ doc });
}

export function setStatus(ch: string, status: GlyphStatus): void {
  changeFont((f) => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...glyphOf(f, ch), status } } }));
}

// --- tools (k-7) -------------------------------------------------------------------

/** «Applica a tutte»: the open glyph's settings to the others (not what was retouched by hand). */
export function applyAll(groups: ApplyGroup[]): void {
  const ch = state.editing;
  if (!ch || !groups.length) return;
  writeBack();
  const r = applyToAll(state.font, ch, groups);
  set({ font: r.font, dirty: true });
  message("ok", [t("k.apply.done", { n: r.changed.length }), ...(r.kept.length ? [t("k.apply.kept", { chars: r.kept.join(" ") })] : [])].join("\n"));
}

/** «Componi accento» for an accented character: its cell opens with the letter and the sign. */
export function composeAccentCell(ch: string): void {
  writeBack();
  const a = accentOf(ch);
  const f = a ? composeAccent(state.font, ch) : null;
  if (!f) return message("error", t("k.accent.noBase", { base: a?.base ?? "?" }));
  set({ font: f, dirty: true, message: null });
  openCell(ch);
  message("ok", t("k.accent.done", { ch }));
}

/** «Crea la versione destra→sinistra». */
export function createRtl(): void {
  writeBack();
  set({ font: makeRtl(state.font), dirty: true });
  if (state.editing) openCell(state.editing, state.variant);
  message("ok", t("k.rtl.done"));
}

/** «Rasafilo tra i pezzi» on the open cell. */
export function trimOpenCell(): void {
  if (!state.editing) return;
  useStore.getState().commit((d) => ({ ...d, objects: trimPieces(d.objects) }));
  writeBack();
}

// --- «Foglio di prova» (k-8) ----------------------------------------------------------

/** The test sheet for a hoop, each part saved as an embroidery file of its own. */
export async function exportSheet(hoop: Hoop, format: string): Promise<void> {
  writeBack();
  const { parts, tooBig } = testSheet(state.font, hoop);
  if (!parts.length) return message("error", t(tooBig.length ? "k.sheet.allTooBig" : "k.sheet.empty"));
  set({ busy: true });
  try {
    const eng = await appEngine();
    const saved: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      const bytes = await eng.export(parts[i].doc, format);
      const path = await saveFile(partFileName(state.font, i, parts.length, format, t("k.sheet.file"), t("k.sheet.of")), bytes, [{ name: format.toUpperCase(), extensions: [format] }]);
      if (!path) break;
      saved.push(path);
    }
    const lines = [t("k.sheet.saved", { n: saved.length, all: parts.length })];
    if (tooBig.length) lines.push(t("k.sheet.tooBig", { chars: tooBig.join(" ") }));
    message(saved.length ? "ok" : "error", lines.join("\n"));
  } catch (e) {
    message("error", t("k.saveFailed", { why: String((e as Error)?.message ?? e) }));
  }
}

// --- the font's folder -------------------------------------------------------

const message = (kind: "ok" | "error", text: string) => set({ message: { kind, text }, busy: false });

/** «Salva font»: in FONT/<name>. */
export async function saveCurrent(): Promise<void> {
  writeBack();
  const store = storeOf();
  if (!store) return message("error", t("k.desktopOnly"));
  set({ busy: true });
  try {
    const r = await saveFont(state.font, store, await appEngine());
    if (!r.ok) return message("error", r.message);
    set({ dir: r.dir, dirty: false });
    // the canvas shows the font's letter (or nothing), not the user's design: «Salvato» in the context bar (k-14)
    if (stash) useStore.getState().set({ saved: true });
    // the lettering sees it at once, in this version (module 0's font sources)
    fontSaved(r.dir.slice(FONT_DIR.length + 1));
    message("ok", t("k.saved", { dir: r.dir }));
  } catch (e) {
    message("error", t("k.saveFailed", { why: String((e as Error)?.message ?? e) }));
  }
}

// NOVAstitch (module q, data, Architect, B71): the recipes of the letters, for the saves to share. The first time it may
// take minutes: the window of «Ottimizza», with its bar and Stop. What was computed is kept beside the font: the next
// time only the changed letters (and the ones beside them) are computed.
const RECIPES_FILE = "font-recipes.json";
let runRecipes: RecipeRunner = recipesInWorker;
/** The tests compute them without a worker. */
export const setRecipeRunner = (fn: RecipeRunner) => {
  runRecipes = fn;
};

/** The last computed, for a font never saved, that has no folder: each letter has its key, so another font's is not taken. */
let lastKept: Kept = {};

/** null: stopped by the person; nothing was written. */
async function recipesOf(f: FontProject): Promise<FontRecipes | null> {
  const store = storeOf();
  const { dir } = state;
  let kept: Kept = lastKept;
  try {
    const bytes = dir && (await store?.read(`${dir}/${RECIPES_FILE}`));
    if (bytes) kept = keptFrom(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    // computed again
  }
  const window = openProgress(t("k.export.title"), t("k.export.text"));
  const abort = new AbortController();
  const keep = async (now: Kept) => {
    lastKept = now;
    if (dir && store) await store.write(`${dir}/${RECIPES_FILE}`, new TextEncoder().encode(JSON.stringify(now))).catch(() => {});
  };
  const ready: Kept = {};
  void window?.stopped.then(() => abort.abort());
  try {
    const { kept: now, ...recipes } = await runRecipes(recipeInput(f), kept, abort.signal, (total) => window?.report?.({ phase: "order", done: total, total }), (name, entry) => void (ready[name] = entry));
    await keep(now);
    return recipes;
  } catch (e) {
    // stopped, or failed: the letters computed so far are not computed again (B85)
    if (Object.keys(ready).length) await keep({ ...kept, ...ready });
    if (abort.signal.aborted) return null;
    throw e;
  } finally {
    window?.close();
  }
}

// NOVAstitch (module q, data, Architect, B139, B153): the letters prepared for the letterings: from its button, for it may
// take minutes; stopped, what is ready stays beside the font, and the next time only the letters missing or changed are
// worked out. The .nsd carries the ones there are for the letters as they are now.
const JOINS_FILE = "font-joins.json";
let runShapes: ShapeRunner = shapesInWorkers;
/** The tests work them out without a worker. */
export const setShapeRunner = (fn: ShapeRunner) => {
  runShapes = fn;
};
let lastJoins: FontJoins = {};

async function keptJoins(): Promise<FontJoins> {
  try {
    const bytes = state.dir && (await storeOf()?.read(`${state.dir}/${JOINS_FILE}`));
    if (bytes) return (await fontJoins(JSON.parse(new TextDecoder().decode(bytes)))) ?? {};
  } catch {
    // worked out again
  }
  return lastJoins;
}

/** The letters as the file gives them to the letterings: that is where their routes are looked for. */
const lettersOf = async (bytes: Uint8Array): Promise<Map<string, Shape[]>> => fontShapes(letteringFont(readFontFile(bytes), ""));

/** «Prepara le lettere». */
export async function prepareLetters(): Promise<void> {
  writeBack();
  const { font, dir } = state;
  const problem = saveProblem(font);
  if (problem) return message("error", problem);
  if (!Object.values(font.glyphs).some((g) => g.objects.length)) return message("error", t("k.export.noLetters"));
  if (notOptimized(font)) return message("ok", t("k.joins.off"));
  set({ busy: true, message: null });
  const window = openProgress(t("k.joins.title"), t("k.joins.text"));
  const abort = new AbortController();
  void window?.stopped.then(() => abort.abort());
  try {
    const letters = await lettersOf((await fontFile(font, NO_ID, 1, {})).bytes);
    const first = tablesFor(letters, await keptJoins());
    const joins: Record<string, JoinTable> = { ...first.joins };
    const { missing } = first;
    const of = letters.size;
    const work = new Map(missing.map((x) => [x.key, shapeWork(x)]));
    const all = [...work.values()].reduce((a, b) => a + b, 0);
    let done = 0;
    const report = () => window?.report?.({ phase: "order", done, total: all ? done / all : 1, note: t("k.joins.count", { n: tablesFor(letters, joins).ready, of }) });
    report();
    try {
      await runShapes(missing, abort.signal, (key, table) => {
        joins[key] = table;
        done += work.get(key)!;
        report();
      });
    } catch (e) {
      if (!abort.signal.aborted) throw e;
    } finally {
      lastJoins = joins;
      const store = storeOf();
      if (done && dir && store) await store.write(`${dir}/${JOINS_FILE}`, new TextEncoder().encode(JSON.stringify(await packJoins(joins)))).catch(() => {});
    }
    message("ok", t(abort.signal.aborted ? "k.joins.stopped" : "k.joins.done", { n: tablesFor(letters, joins).ready, of }));
  } catch (e) {
    message("error", t("k.joins.failed", { why: String((e as Error)?.message ?? e) }));
  } finally {
    window?.close();
  }
}
/** A font's name in a file that is not written. */
const NO_ID = "00000000-0000-4000-8000-000000000000";

/** What to say of the letters: one piece alone has nothing to choose, and is not counted as one without a way. */
export async function exportedOf(font: FontProject, { steps, others, cuts }: FontRecipes, plan: FontEngine["plan"]): Promise<Exported> {
  const has = (o: object, ch: string) => Object.hasOwn(o, ch);
  const done = Object.keys(font.glyphs).filter((ch) => font.glyphs[ch].objects.length);
  const single = (ch: string) => piecesOf(font.glyphs[ch].objects).length < 2;
  const cut = done.filter((ch) => !has(steps, ch) && has(cuts, ch));
  const how = new Map<string, AsSewn>();
  for (const ch of done) if (!has(steps, ch) && !single(ch) && !cut.includes(ch)) how.set(ch, await asSewn(font.glyphs[ch].objects, plan, has(others, ch) ? others[ch] : undefined));
  const those = (x: AsSewn) => done.filter((ch) => how.get(ch) === x);
  return {
    font,
    letters: done.filter((ch) => has(steps, ch) || single(ch)).length,
    cut,
    fine: those("fine"),
    apart: those("apart"),
    none: those("look"),
    lost: done.filter((ch) => handEnds(font.glyphs[ch]).lost.length),
  };
}

/** The same, after the file is written: if it can't be told, the file is there all the same. */
export const outcome = async (font: FontProject, recipes: FontRecipes): Promise<Exported | null> => {
  try {
    return await exportedOf(font, recipes, (await appEngine()).plan);
  } catch {
    return null;
  }
};

/** «Esporta zip per Inkscape». */
export async function exportZip(): Promise<void> {
  writeBack();
  const { font } = state;
  const problem = saveProblem(font);
  if (problem) return message("error", problem);
  set({ busy: true, message: null, exported: null });
  try {
    const recipes = await recipesOf(font);
    if (!recipes) return message("ok", t("k.export.stopped"));
    const r = await fontZip(font, await appEngine(), null, undefined, recipes.steps);
    if (!r.ok) return message("error", r.message);
    const path = await saveFile(r.name, r.bytes, [{ name: "Zip", extensions: ["zip"] }]);
    if (path) {
      set({ exported: await outcome(font, recipes) });
      message("ok", t("k.zipSaved", { path }));
    } else set({ busy: false });
  } catch (e) {
    message("error", t("k.saveFailed", { why: String((e as Error)?.message ?? e) }));
  }
}

/** The LICENSE of the font just saved, as it is in its folder. */
export async function savedLicence(store: FontStore, dir: string, font: FontProject): Promise<string> {
  const bytes = await store.read(`${dir}/LICENSE`);
  try {
    if (bytes?.length) return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    // not a text that a file can carry: written again from the font
  }
  return licenseText(font);
}

/** «Esporta font .nsd» (module q, B71): the font as one file, with the recipes. Saved first: the file has the id and the
 *  revision of the font in FONT, so whoever has it knows a new version of it. */
export async function exportNsd(): Promise<void> {
  writeBack();
  const store = storeOf();
  if (!store) return message("error", t("k.desktopOnly"));
  const { font } = state;
  const problem = saveProblem(font);
  if (problem) return message("error", problem);
  if (!Object.values(font.glyphs).some((g) => g.objects.length)) return message("error", t("k.export.noLetters"));
  set({ busy: true, message: null, exported: null });
  try {
    const who = !state.dirty && state.dir ? await fontIdentity(store, state.dir) : null;
    if (!who) return message("error", t("k.export.saveFirst"));
    const recipes = await recipesOf(font);
    if (!recipes) return message("ok", t("k.export.stopped"));
    const licence = await savedLicence(store, state.dir!, font);
    const steps = { ...recipes.others, ...recipes.steps };
    let file = await fontFile(font, who.id, who.rev, steps, licence);
    const letters = notOptimized(font) ? null : await lettersOf(file.bytes);
    const { joins, ready } = tablesFor(letters ?? new Map(), letters ? await keptJoins() : {});
    if (ready) file = await fontFile(font, who.id, who.rev, steps, licence, await packJoins(joins));
    const path = await saveFile(file.name, file.bytes, [{ name: "NSD", extensions: ["nsd"] }]);
    if (path) {
      const exported = await outcome(font, recipes);
      set({ exported: exported && letters?.size ? { ...exported, prepared: { ready, of: letters.size } } : exported });
      message("ok", t("k.export.nsd", { path }));
    } else set({ busy: false });
  } catch (e) {
    message("error", t("k.saveFailed", { why: String((e as Error)?.message ?? e) }));
  }
}

/** «Apri la cartella FONT». */
export async function openFolder(): Promise<void> {
  const store = storeOf();
  if (!store) return message("error", t("k.desktopOnly"));
  await openFontFolder(store);
}

/** The fonts saved in FONT (folder names). */
export async function savedFonts(): Promise<string[]> {
  const store = storeOf();
  const fonts = store ? await fontFolders(store) : [];
  if (JSON.stringify(fonts) !== JSON.stringify(state.fonts)) set({ fonts });
  return fonts;
}

/** Open a saved font to go on with it. */
export async function openSaved(name: string): Promise<void> {
  const store = storeOf();
  if (!store) return message("error", t("k.desktopOnly"));
  set({ busy: true });
  try {
    const dir = `FONT/${name}`;
    const { font, notice } = await openFont(store, dir, await appEngine());
    startFont(font, dir);
    set({ busy: false, ...(notice ? { message: { kind: "error", text: notice } } : {}) });
  } catch (e) {
    message("error", String((e as Error)?.message ?? e));
  }
}

/** The system's folder picker; the tests give their own. */
let pickFolder: () => Promise<PickedFolder | null> = pickFontFolder;
export const setFolderPicker = (fn: () => Promise<PickedFolder | null>) => {
  pickFolder = fn;
};

/**
 * «Apri font da un'altra cartella…» (06/12 08:48): a font folder from anywhere is copied into FONT and
 * the copy opened; the original is not touched. Not a font: a clear message, nothing else. A folder by
 * that name already in FONT: nothing overwritten, a new name asked (copying).
 */
export async function openFromFolder(): Promise<void> {
  const store = storeOf();
  if (!store) return message("error", t("k.desktopOnly"));
  let picked: PickedFolder | null;
  try {
    picked = await pickFolder();
  } catch (e) {
    return message("error", String((e as Error)?.message ?? e));
  }
  if (!picked) return;
  await copyAndOpen(store, picked, picked.name);
}

/** The new name for the folder waiting (copying); null: cancelled. */
export async function copyAs(name: string | null): Promise<void> {
  const c = state.copying;
  set({ copying: null });
  const store = storeOf();
  if (!c || name === null || !store) return;
  await copyAndOpen(store, c.picked, name.trim() || c.suggested);
}

async function copyAndOpen(store: FontStore, picked: PickedFolder, name: string): Promise<void> {
  set({ busy: true, message: null, exported: null });
  try {
    const r = await copyFontFolder(store, picked, name);
    if (!r.ok && r.reason === "noFontJson") return message("error", t("k.other.noFontJson", { folder: picked.name }));
    if (!r.ok) return set({ busy: false, copying: { picked, name: r.name, suggested: r.suggested } });
    const { font, notice } = await openFont(store, r.dir, await appEngine());
    startFont(font, r.dir);
    const copied = t("k.other.copied", { name: r.name });
    set({ busy: false, message: notice ? { kind: "error", text: `${copied}\n${notice}` } : { kind: "ok", text: copied } });
    void savedFonts();
  } catch (e) {
    message("error", String((e as Error)?.message ?? e));
  }
}

// --- «Carica contorni» (k-4) ---------------------------------------------------

/** The files «Carica contorni» takes. */
export const OUTLINE_EXTENSIONS = ["svg", "ttf", "otf", "dst", "pes", "pec", "jef", "exp", "vp3", "xxx", "u01"];

/** A TTF/OTF waiting for the user to tick its characters. */
export interface PendingFont extends OutlineFont {
  fileName: string;
}

const ext = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

function applyImport(results: ImportResult[], extra: string[] = []): void {
  const filled = results.flatMap((r) => r.filled);
  const lines = [...(filled.length ? [t("k.load.filled", { chars: filled.join(" ") })] : []), ...results.flatMap((r) => r.warnings), ...extra];
  set({ message: lines.length ? { kind: filled.length || results.some((r) => r.unassigned) ? "ok" : "error", text: lines.join("\n") } : null, busy: false });
  refreshCell();
}

/**
 * «Carica contorni»: SVG and embroidery files go into their cells at once; a
 * TTF/OTF is given back, for the user to tick its characters. «Non sono
 * l'autore» marks the font and asks for the source's licence (k.6).
 */
export async function loadOutlines(files: { name: string; bytes: Uint8Array }[], notAuthor: boolean, engine?: FontEngine): Promise<PendingFont | null> {
  writeBack();
  set({ busy: true });
  const eng = engine ?? (await appEngine());
  const dec = new TextDecoder();
  const results: ImportResult[] = [];
  const extra: string[] = [];
  let pending: PendingFont | null = null;
  const svgs = files.filter((f) => ext(f.name) === "svg");
  const fonts = files.filter((f) => ["ttf", "otf"].includes(ext(f.name)));
  const embroidery = files.filter((f) => !["svg", "ttf", "otf"].includes(ext(f.name)));
  try {
    let f = state.font;
    if (svgs.length) {
      const r = await importSvgFiles(f, svgs.map((x) => ({ name: x.name, text: dec.decode(x.bytes) })), eng);
      f = r.font;
      results.push(r);
    }
    if (embroidery.length) {
      const r = await importEmbroideryFiles(f, embroidery, eng);
      f = r.font;
      results.push(r);
    }
    for (const x of fonts) {
      try {
        pending ??= { ...readOutlineFont(x.bytes), fileName: x.name };
      } catch {
        extra.push(t("k.import.unreadable", { name: x.name }));
      }
    }
    if (notAuthor) {
      const n = notTheAuthor(f, pending ? { name: pending.family, license: pending.license, url: pending.licenseUrl, copyright: [pending.copyright] } : {});
      f = n.font;
      extra.push(n.warning);
    }
    if (f !== state.font) set({ font: f, dirty: true });
    applyImport(results, extra);
  } catch (e) {
    message("error", String((e as Error)?.message ?? e));
  }
  return pending;
}

/** The ticked characters of a TTF/OTF into their cells (k.23). */
export function loadFontChars(src: OutlineFont, chars: string[]): void {
  writeBack();
  const r = importOutlineFont(state.font, src, chars);
  set({ font: r.font, dirty: true });
  applyImport([r]);
}

/** A group with no character put in a cell by hand (k.39). */
export function assignOutline(id: string, ch: string): void {
  changeFont((f) => assignUnassigned(f, id, ch));
  refreshCell();
}

// --- checks (k-5) ----------------------------------------------------------------

/**
 * The open cell's issues, for the program's Issues list (module 0's
 * registerIssueCheck): the glyph's own warnings, with the click that goes to
 * the object. No cell open: nothing (a normal design is not a font, k.20).
 */
export function cellIssues(doc: StitchDocument): Issue[] {
  const ch = state.editing;
  if (!ch || doc !== useStore.getState().doc) return [];
  // the cell's objects are the glyph's moved into the cell: widths and ends are the same, the places are the cell's
  return glyphIssues(state.font, ch, doc.objects)
    .filter((i) => i.objId)
    .map((i) => ({ id: `k.${i.kind}:${i.objId}`, objId: i.objId!, level: "warning" as const, title: t(`k.issue.${i.kind}`), detail: i.text, at: i.at ?? [0, 0] }));
}

/** «Controlla il font»: a click on a warning opens its cell and selects its object. */
export function goToIssue(i: FontIssue): void {
  if (!i.ch) return;
  // the letter is digitized in step 3
  goTappa("letters");
  if (state.editing !== i.ch) openCell(i.ch);
  if (i.objId) useStore.getState().select([i.objId]);
}

/** While a cell is open, the design is the glyph: every change goes into the font. */
export function followDesign(): () => void {
  return on("doc.changed", () => {
    if (state.editing) writeBack();
  });
}
