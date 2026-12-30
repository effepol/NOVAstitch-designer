import { runEditPasses, toolInPlaceOf } from "./nova/core/registry";
import { changesHeld, copiesOf, keepUnchangedHeld } from "./nova/core/optimizedLock";
import { t } from "./nova/i18n/filum";
import { create } from "zustand";
import { syncClones } from "./lib/clones";
import { pruneGroups } from "./lib/layerRows";
import { translateMat, type Mat } from "./lib/geometry";
import { engine } from "./engine/client";
import { defaultStitch, uid } from "./lib/geometry";
import { loadPrefs, savePrefs, type Prefs } from "./lib/prefs";
import { loadLayout, saveLayout, type Layout } from "./lib/layout";
import type { DensityMode } from "./lib/density";
import { freshCopies, mergeThreads, placeCopies, remapThreads } from "./lib/copies";
import { settleTexts } from "./lib/textSettle";
import { repairLayers } from "./lib/fillLayers";
import { safeSetItem } from "./lib/storage";
import { checkDoc } from "./lib/docCheck";
import { INKSTITCH_DEFAULTS } from "./lib/machines";
import { recordEdits } from "./nova/core/edited";
import { novaDefaults } from "./nova/format/nova";
import { chooseFabric } from "./nova/core/fabricChoice";
import { markToolPicked } from "./nova/core/canvasHint";
import { withShownThreadNames } from "./nova/core/engineThreads";
import type {
  DensityField,
  DesignObject,
  Fabric,
  GradientKind,
  NodeRef,
  PlanData,
  StitchDocument,
  LessonState,
  StitchParams,
  Thread,
  Tool,
  ViewMode,
} from "./types";
import { finishFirst, giveUp, stuck, unfinished } from "./nova/core/pendingWork"; // NOVAstitch (module q, data, Architect, B69)
import { writeWriting, WRITING_KEY } from "./nova/core/writing";
import { derivedName } from "./lib/objectName"; // NOVAstitch (module m, B14): a name made from an object with no name stays none (rev 2385)
import { personsTrim } from "./nova/core/letteringTrims"; // NOVAstitch (module q, 31/12, Architect, rev 3102)

export type StitchPatch = { type?: StitchParams["type"] } & Record<string, unknown>;

export interface View {
  scale: number; // px per mm
  ox: number; // screen px of mm origin
  oy: number;
}

export type DialogName =
  | "calibrate"
  | "swatches"
  | "crossstitch"
  | "palette"
  | "knockdown"
  | "export"
  | "fonts"
  | "threads"
  | "production"
  | "shortcuts"
  | "about"
  | "licenses"
  | "repeat"
  | "outline"
  | "effects"
  | "convert"
  | "settings"
  | "threadlist"
  | "rebuild"
  | null;

export interface Toast {
  id: number;
  text: string;
  kind?: "info" | "error" | "success";
}

/** Settings of the drawing tools (persisted). */
export interface ToolOptions {
  pen: { stitch: "running" | "triple"; length: number; closed: "run" | "fill" };
  freehand: { smoothing: number; output: "running" | "triple" | "satin"; width: number; closed: "run" | "fill"; corners?: number; lines?: boolean };
  satin: { width: number };
  /** Rectangle tool: rectangle / polygon / star, corner radius. */
  shape: { kind: "rect" | "polygon" | "star"; radius: number; sides: number; inner: number };
  /** Type of the gradients the gradient tool creates. */
  gradient: {
    kind: GradientKind;
    /** Colour gradients, or density gradients / colour blends. */
    mode?: "colour" | "density" | "blend";
    profile?: import("./types").RampProfile;
    dense?: number;
    sparse?: number;
  };
  /** Shape Builder: drag merges or deletes regions. */
  builder: { mode: "merge" | "delete" };
}
const TOOL_OPTS_KEY = "filum.toolOptions";
export const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  pen: { stitch: "running", length: 2.5, closed: "run" },
  freehand: { smoothing: 0.5, output: "running", width: 3, closed: "run", corners: 65, lines: true },
  satin: { width: 3 },
  gradient: { kind: "linear", mode: "colour", profile: "linear", dense: 0.25, sparse: 2 },
  builder: { mode: "merge" },
  shape: { kind: "rect", radius: 0, sides: 6, inner: 0.5 },
};
function loadToolOptions(): ToolOptions {
  try {
    const raw = JSON.parse(localStorage.getItem(TOOL_OPTS_KEY) ?? "{}");
    const legacyWidth = parseFloat(localStorage.getItem("filum.satinWidth") ?? "");
    return {
      pen: { ...DEFAULT_TOOL_OPTIONS.pen, ...raw.pen },
      freehand: { ...DEFAULT_TOOL_OPTIONS.freehand, ...raw.freehand },
      satin: { ...DEFAULT_TOOL_OPTIONS.satin, ...(legacyWidth > 0 ? { width: legacyWidth } : {}), ...raw.satin },
      gradient: { ...DEFAULT_TOOL_OPTIONS.gradient, ...raw.gradient },
      builder: { ...DEFAULT_TOOL_OPTIONS.builder, ...raw.builder },
      shape: { ...DEFAULT_TOOL_OPTIONS.shape, ...raw.shape },
    };
  } catch {
    return DEFAULT_TOOL_OPTIONS;
  }
}

export interface State {
  doc: StitchDocument;
  selection: string[];
  tool: Tool;
  viewMode: ViewMode;
  theme: "light" | "dark";
  view: View;
  plan: PlanData | null;
  planning: boolean;
  planError: string | null;
  past: StitchDocument[];
  future: StitchDocument[];
  saved: boolean;
  filePath: string | null;
  showJumps: boolean;
  /** The finished piece: the jump threads you snip by hand and the basting left out. */
  finished: boolean;
  showGrid: boolean;
  /** Grid spacing (mm; 0 = automatic). */
  gridStep: number;
  showUnderlay: boolean;
  // NOVAstitch (module 0, contract rev 2050): no «Show hidden stitching» view, every design is sewn whole
  /** The stitch-out player: position (null = closed), speed (stitches/s, 0 = auto), whether the view follows the needle. */
  anim: { playing: boolean; index: number | null; speed: number; follow: boolean };
  dialog: DialogName;
  toasts: Toast[];
  activeThread: string | null;
  /** The tab of the layers panel. */
  /** "layers", "issues", or the id of a panel a NOVAstitch module registered. */
  outlineTab: "layers" | "issues" | (string & {});
  /** Object groups folded in the Layers tab (UI state: remembered, not undone). */
  foldedGroups: string[];
  /** The properties panel: the selection, or the design (follows the selection). */
  inspectorTab: "selection" | "design";
  /** Panel sizes and placement. */
  layout: Layout;
  showDensity: boolean;
  /** What the density map shows (lib/density.ts). */
  densityMode: DensityMode;
  /** The density model of the current plan, while the map is on. */
  density: DensityField | null;
  /** Lettering group whose text is being typed on the canvas. */
  editingText: string | null;
  fabricColor: string;
  /** Fabric texture on the canvas: the design's fabric, another weave, or none. */
  fabricTexture: "auto" | Fabric | "none";
  /** The fabric also in the vector and stitch views. */
  fabricAll: boolean;
  /** Draw the weave coarse enough to see when zoomed out (else true size). */
  fabricWeave: boolean;
  toolOptions: ToolOptions;
  /** Snap to other objects and the hoop while moving and scaling. */
  smartGuides: boolean;
  /** Hint shown in the tool options bar while drawing. */
  drawHint: string | null;
  /** Selected mesh nodes / freeform points of the selected gradient. */
  gradNodes: number[];
  /** Selected path nodes (node tool). */
  nodeSel: NodeRef[];
  /** Reference picture being adjusted on the canvas. */
  refEdit: string | null;
  /** How stitches are coloured on screen: thread colours, one hue per colour block, or monochrome. */
  stitchColors: "thread" | "sequence" | "mono";
  /** Dim every colour but the active thread. */
  colorFocus: boolean;
  /** User preferences (look, hints, nudging, autosave). */
  prefs: Prefs;
  /** Section the settings dialog opens at. */
  settingsTab: string;
  /** A pen or satin path is being drawn (for the shortcut hints). */
  drafting: boolean;
  /**
   * Objects being moved, scaled, rotated or skewed by a drag: the matrix from
   * where they were when the drag began. The plan is not recomputed meanwhile
   * — the renderer moves the stitches it has — and is once the drag ends.
   */
  live: { ids: string[]; m: Mat } | null;

  // actions
  setDoc: (doc: StitchDocument, opts?: { history?: boolean; keepSelection?: boolean }) => void;
  checkpoint: () => void;
  /** A drag that changed nothing: take back its checkpoint (the redo steps and saved state come back). */
  dropCheckpoint: () => void;
  liveUpdate: (fn: (d: StitchDocument) => StitchDocument) => void;
  /** NOVAstitch (module g): the document's nova.lesson, without an undo step; Undo and Redo leave it as it is. */
  setLesson: (lesson: LessonState | null) => void;
  /** A drag transform: the document and the live matrix together; `null` ends it. */
  liveTransform: (live: { ids: string[]; m: Mat } | null, fn?: (d: StitchDocument) => StitchDocument) => void;
  commit: (fn: (d: StitchDocument) => StitchDocument) => void;
  undo: () => void;
  redo: () => void;
  select: (ids: string[]) => void;
  setTool: (t: Tool) => void;
  setViewMode: (m: ViewMode) => void;
  setTheme: (t: "light" | "dark") => void;
  setView: (v: Partial<View>) => void;
  updateObject: (id: string, patch: Partial<DesignObject>) => void;
  /** A stitch change for one object or several (all of the same stitch type, edited together). */
  updateStitch: (id: string | string[], patch: StitchPatch, live?: boolean) => void;
  addObjects: (objs: DesignObject[], threads?: Thread[], groupParents?: Record<string, string>, groupNames?: Record<string, string>) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  moveInOrder: (id: string, delta: number) => void;
  reorder: (id: string, toIndex: number) => void;
  ensureThread: (color: string, name?: string) => string;
  setFabric: (f: Fabric) => void;
  toast: (text: string, kind?: Toast["kind"]) => void;
  setDialog: (d: DialogName) => void;
  set: (p: Partial<State>) => void;
  setToolOptions: <K extends keyof ToolOptions>(tool: K, patch: Partial<ToolOptions[K]>) => void;
  setPrefs: (patch: Partial<Prefs>) => void;
  setLayout: (patch: Partial<Layout>) => void;
  openSettings: (tab?: string) => void;
}

const THEME_KEY = "filum.theme";
/** The last checkpoint, so a drag that changed nothing can take it back. */
/** NOVAstitch: `doc` with the nova.lesson of `now` (Undo and Redo leave the lesson's progress as it is). */
function withLessonOf(doc: StitchDocument, now: StitchDocument): StitchDocument {
  const lesson = now.nova?.lesson;
  if (doc.nova?.lesson === lesson || (lesson === undefined && !doc.nova)) return doc;
  const nova = { ...(doc.nova ?? novaDefaults()), lesson };
  if (lesson === undefined) delete nova.lesson;
  return { ...doc, nova };
}

let pendingCheckpoint: { doc: StitchDocument; future: StitchDocument[]; saved: boolean } | null = null;
/** NOVAstitch (03/12): the document a live edit (a canvas drag) started from, while its undo step is open. */
export const liveCheckpoint = (): StitchDocument | null => pendingCheckpoint?.doc ?? null;
/** NOVAstitch (module q, data, Architect, B124): the same change in the design and in every step of Undo and Redo, with no step
 *  of its own (nova/core/meeting.ts). `fn` gives back the same design where it has nothing to change. */
export function inHistory(fn: (d: StitchDocument) => StitchDocument): void {
  const done = new Map<StitchDocument, StitchDocument>();
  const once = (d: StitchDocument) => {
    if (!done.has(d)) done.set(d, fn(d));
    return done.get(d)!;
  };
  const list = (l: StitchDocument[]) => (l.some((d) => once(d) !== d) ? l.map(once) : l);
  const s = useStore.getState();
  if (pendingCheckpoint) pendingCheckpoint = { ...pendingCheckpoint, doc: once(pendingCheckpoint.doc), future: list(pendingCheckpoint.future) };
  const doc = once(s.doc);
  useStore.setState({ past: list(s.past), future: list(s.future), ...(doc !== s.doc ? { doc, saved: false } : {}) });
}
/** View toggles remembered between sessions. */
const VIEW_KEY = "filum.view";
const VIEW_FIELDS = ["showGrid", "showJumps", "finished", "showUnderlay", "smartGuides", "stitchColors", "fabricColor", "fabricTexture", "fabricAll", "fabricWeave", "densityMode", "foldedGroups"] as const;
const savedView: Partial<Pick<State, (typeof VIEW_FIELDS)[number]>> = (() => {
  try {
    return JSON.parse(localStorage.getItem(VIEW_KEY) ?? "{}");
  } catch {
    return {};
  }
})();
const DOC_KEY = "filum.autosave";
const DIRTY_KEY = "filum.autosave.dirty";
/** The stitch-out player's speed and follow setting, remembered between sessions. */
const PLAYER_KEY = "filum.player";
function playerPrefs(): { speed: number; follow: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? "{}");
    return { speed: typeof p.speed === "number" && p.speed >= 0 ? p.speed : 0, follow: p.follow === true };
  } catch {
    return { speed: 0, follow: false };
  }
}

export const emptyDoc = (): StitchDocument => ({
  version: 1,
  name: t("filum.messaggi.untitled"),
  threads: [],
  objects: [],
  hoop: { name: "100 × 100 mm", width: 100, height: 100 },
  fabric: "cotton",
  // Ink/Stitch's machine defaults
  machine: { ...INKSTITCH_DEFAULTS },
});

/** The thread new objects get: the one last picked, if the design still has it. */
export const activeThreadOf = (s: { activeThread: string | null; doc: StitchDocument }): string | null =>
  s.activeThread && s.doc.threads.some((t) => t.id === s.activeThread) ? s.activeThread : null;

// NOVAstitch (05/12, module 0): the pure part of Filum's actions below, shared with the named commands
// the assistant uses (nova/core/filumCommands.ts): the same change, from the panel or from a command.

/** Objects added (addObjects): their threads merged, groups and layered fills repaired. */
export function withObjectsAdded(d: StitchDocument, objs: DesignObject[], threads?: Thread[], groupParents?: Record<string, string>, groupNames?: Record<string, string>): StitchDocument {
  // threads from elsewhere (clipboard, another design): the same colour is reused,
  // an id that is another colour here gets a new one
  const { add, map } = mergeThreads(d.threads, threads ?? []);
  const placed = map.size ? objs.map((o) => remapThreads(o, (id) => map.get(id) ?? id)) : objs;
  const parents = groupParents && Object.keys(groupParents).length ? { ...d.groupParents, ...groupParents } : d.groupParents;
  const names = groupNames && Object.keys(groupNames).length ? { ...d.groupNames, ...groupNames } : d.groupNames;
  // groups a paste holds only one thing of dissolve (one object copied out of a group);
  // a gradient or tartan copied only in part is renumbered (one layer: a plain fill)
  return pruneGroups(
    repairLayers({
      ...d,
      threads: [...d.threads, ...add],
      objects: [...d.objects, ...placed],
      ...(parents ? { groupParents: parents } : {}),
      ...(names ? { groupNames: names } : {}),
    }),
  );
}

/** Objects deleted (deleteSelection): locked ones stay; a gradient or tartan that lost layers is renumbered. */
export const withObjectsDeleted = (d: StitchDocument, ids: ReadonlySet<string>): StitchDocument =>
  pruneGroups(repairLayers({ ...d, objects: d.objects.filter((o) => !ids.has(o.id) || o.locked) }));

/** The copies duplicateSelection adds: their own groups, letterings, gradients and blends, 5 mm on. */
export function duplicatesOf(doc: StitchDocument, ids: ReadonlySet<string>): { copies: DesignObject[]; parents: Record<string, string>; names: Record<string, string> } {
  const fresh = freshCopies(
    doc,
    // NOVAstitch (B140): a piece Ottimizza holds is copied as the design before had it
    copiesOf(doc, doc.objects.filter((o) => ids.has(o.id))),
    { inPlace: true },
  );
  const copies = placeCopies(fresh.objects, translateMat(5, 5)).map((c) => ({ ...c, name: derivedName(c.name, `${c.name} copy`) }));
  return { copies, parents: fresh.parents, names: fresh.names };
}

/** A stitch change (updateStitch): a new type starts from its defaults, keeping what carries over. */
export function withStitchPatch(d: StitchDocument, id: string | string[], patch: StitchPatch): StitchDocument {
  const ids = new Set(typeof id === "string" ? [id] : id);
  return {
    ...d,
    objects: d.objects.map((o) => {
      if (!ids.has(o.id)) return o;
      const next =
        "type" in patch && patch.type && patch.type !== o.stitch.type
          ? defaultStitch(patch.type as StitchParams["type"], o.stitch)
          : ({ ...o.stitch, ...patch } as StitchParams);
      return { ...o, stitch: next };
    }),
  };
}

/** The thread of a colour (ensureThread): the design's own of that colour, or a new one. */
export function withThreadOfColor(d: StitchDocument, color: string, name?: string, newId: string = uid("t")): { doc: StitchDocument; id: string } {
  const hit = d.threads.find((t) => t.color.toLowerCase() === color.toLowerCase());
  if (hit) return { doc: d, id: hit.id };
  const t: Thread = { id: newId, name: name ?? color.toUpperCase(), color, brand: "", code: "" };
  return { doc: { ...d, threads: [...d.threads, t] }, id: newId };
}

/** NOVAstitch (module m, B137, rev 2935): an edit of what Ottimizza holds is not made; the Sequence's notice says why,
 *  with «De-ottimizza» and «Chiudi» (one at a time). Loaded when needed: the notice's window imports this store. */
function refuseHeld(): void {
  queueMicrotask(() => void import("./nova/core/orderLocked").then((m) => m.tellOrderLocked()));
}

export const useStore = create<State>((set, get) => ({
  doc: emptyDoc(),
  selection: [],
  tool: "select",
  viewMode: "vector",
  theme: (localStorage.getItem(THEME_KEY) as "light" | "dark") ?? "light",
  view: { scale: 5, ox: 100, oy: 60 },
  plan: null,
  planning: false,
  planError: null,
  past: [],
  future: [],
  saved: true,
  filePath: null,
  showJumps: false,
  finished: false,
  showGrid: true,
  gridStep: 0,
  showUnderlay: true,
  anim: { playing: false, index: null, ...playerPrefs() },
  dialog: null,
  toasts: [],
  activeThread: null,
  // NOVAstitch (02/12, i3.3): Sequence first (module b), Layers is gone
  outlineTab: "b.sequence",
  foldedGroups: [],
  inspectorTab: "design",
  layout: loadLayout(),
  showDensity: false,
  densityMode: "coverage",
  density: null,
  editingText: null,
  toolOptions: loadToolOptions(),
  smartGuides: true,
  drawHint: null,
  gradNodes: [],
  nodeSel: [],
  refEdit: null,
  stitchColors: "thread",
  colorFocus: false,
  fabricColor: "#f4f1ea",
  fabricTexture: "auto",
  fabricAll: true,
  fabricWeave: true,
  prefs: loadPrefs(),
  settingsTab: "appearance",
  drafting: false,
  live: null,
  ...savedView,

  setDoc: (doc0, opts) => {
    const s = get();
    const doc = settleTexts(syncClones(doc0));
    // NOVAstitch (B137): what Ottimizza holds is not changed (a design opened, Ottimizza and De-ottimizza change the
    // record and pass); an automatic change (no history) is dropped without a word
    if (changesHeld(s.doc, doc)) {
      if (opts?.history !== false) refuseHeld();
      return;
    }
    pendingCheckpoint = null;
    set({
      nodeSel: opts?.keepSelection ? s.nodeSel.filter((n) => doc.objects.find((o) => o.id === n.id)?.paths[n.sp]?.nodes[n.ni]) : [],
      doc,
      past: opts?.history === false ? s.past : [...s.past.slice(-99), s.doc],
      future: opts?.history === false ? s.future : [],
      selection: opts?.keepSelection ? s.selection.filter((id) => doc.objects.some((o) => o.id === id)) : [],
      saved: false,
    });
  },
  checkpoint: () => {
    const s = get();
    pendingCheckpoint = { doc: s.doc, future: s.future, saved: s.saved };
    set({ past: [...s.past.slice(-99), s.doc], future: [], saved: false });
  },
  dropCheckpoint: () => {
    const s = get();
    const cp = pendingCheckpoint;
    pendingCheckpoint = null;
    if (cp && s.doc === cp.doc && s.past[s.past.length - 1] === cp.doc) set({ past: s.past.slice(0, -1), future: cp.future, saved: cp.saved });
  },
  // clones follow their originals; a lettering moved apart letter by letter becomes plain shapes
  // NOVAstitch: recordEdits notes the parameters changed by hand (nova.edited)
  setLesson: (lesson) => set({ doc: { ...get().doc, nova: { ...(get().doc.nova ?? novaDefaults()), lesson } }, saved: false }),
  // NOVAstitch (B137): a drag on what Ottimizza holds: the notice at the first move, nothing moves, no empty undo step
  liveUpdate: (fn) => {
    const next = keepUnchangedHeld(get().doc, fn(get().doc));
    if (next === get().doc) return;
    if (changesHeld(get().doc, next)) {
      get().dropCheckpoint();
      return refuseHeld();
    }
    set({ doc: recordEdits(get().doc, settleTexts(syncClones(next, get().doc), get().doc)), saved: false });
  },
  liveTransform: (live, fn) => {
    if (!fn) return set({ live });
    const next = keepUnchangedHeld(get().doc, fn(get().doc));
    if (next === get().doc) return set({ live: null });
    if (changesHeld(get().doc, next)) {
      get().dropCheckpoint();
      set({ live: null });
      return refuseHeld();
    }
    set({ live, doc: recordEdits(get().doc, settleTexts(syncClones(next, get().doc), get().doc)), saved: false });
  },
  commit: (fn) => {
    const s = get();
    const next = fn(s.doc);
    // NOVAstitch (B137): what Ottimizza holds is not changed, wherever the edit comes from
    if (changesHeld(s.doc, next)) {
      get().dropCheckpoint();
      return refuseHeld();
    }
    pendingCheckpoint = null;
    // NOVAstitch (03/12): the modules' passes after an edit (nova/core/registry), in this same undo step
    const edited = recordEdits(s.doc, settleTexts(syncClones(next, s.doc), s.doc));
    // a pass does not change what Ottimizza holds either (B137): the edit without the passes, then
    const passed = runEditPasses(s.doc, edited);
    const doc = changesHeld(s.doc, passed) ? edited : passed;
    // ids of objects the change removed leave the selection
    let selection = s.selection;
    if (selection.length && doc.objects !== s.doc.objects) {
      const ids = new Set(doc.objects.map((o) => o.id));
      if (!selection.every((id) => ids.has(id))) selection = selection.filter((id) => ids.has(id));
    }
    set({ past: [...s.past.slice(-99), s.doc], future: [], doc, saved: false, live: null, ...(selection !== s.selection ? { selection } : {}) });
  },
  undo: () => {
    // NOVAstitch (module q, data, Architect, B69): a lettering being edited is finished first, then undone: Redo brings it back
    if (stuck()) {
      // it can't be finished: Undo takes the edit away, with the step it had opened
      giveUp();
      const last = get().past.at(-1);
      if (last?.objects !== get().doc.objects) return;
    } else if (unfinished()) return void finishFirst().then((ok) => (ok || stuck()) && get().undo());
    const s = get();
    const prev = s.past[s.past.length - 1];
    if (!prev) return;
    pendingCheckpoint = null;
    set({
      // NOVAstitch: the lesson's progress is not a step of the design
      doc: withLessonOf(prev, s.doc),
      past: s.past.slice(0, -1),
      future: [s.doc, ...s.future],
      selection: s.selection.filter((id) => prev.objects.some((o) => o.id === id)),
      // point indices may name other points now
      nodeSel: [],
      gradNodes: [],
      saved: false,
    });
  },
  redo: () => {
    if (unfinished()) return void finishFirst().then((ok) => ok && get().redo());
    const s = get();
    const next = s.future[0];
    if (!next) return;
    pendingCheckpoint = null;
    set({
      doc: withLessonOf(next, s.doc),
      past: [...s.past, s.doc],
      future: s.future.slice(1),
      selection: s.selection.filter((id) => next.objects.some((o) => o.id === id)),
      nodeSel: [],
      gradNodes: [],
      saved: false,
    });
  },
  select: (ids) => set({ selection: ids, gradNodes: [], nodeSel: get().nodeSel.filter((n) => ids.includes(n.id)) }),
  setTool: (tool) => {
    markToolPicked();
    // NOVAstitch (the human decision-maker, 05/12): a Filum tool a module's tool replaced picks that one (Stitch direction → Direzioni)
    tool = toolInPlaceOf(tool) as Tool;
    // NOVAstitch (the human decision-maker, 25/11): every choice of a tool, the same one too, shows the canvas label again for 10 s
    set({ tool, nodeSel: [], refEdit: null });
  },
  setViewMode: (viewMode) => set({ viewMode }),
  setTheme: (theme) => {
    safeSetItem(THEME_KEY, theme);
    set({ theme });
  },
  setView: (v) => set({ view: { ...get().view, ...v } }),
  updateObject: (id, patch) =>
    get().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === id ? { ...("trimAfter" in patch ? personsTrim(o) : o), ...patch } : o)) })), // NOVAstitch (module q, 31/12, Architect, rev 3102)
  updateStitch: (id, patch, live) => {
    // NOVAstitch (module 0, PR 5): a locked object is not changed
    const fn = (d: StitchDocument) => withStitchPatch(d, (typeof id === "string" ? [id] : id).filter((x) => !d.objects.find((o) => o.id === x)?.locked), patch);
    if (live) get().liveUpdate(fn);
    else get().commit(fn);
  },
  addObjects: (objs, threads, groupParents, groupNames) => get().commit((d) => withObjectsAdded(d, objs, threads, groupParents, groupNames)),
  deleteSelection: () => {
    const sel = new Set(get().selection);
    if (!sel.size) return;
    // a gradient or tartan that lost colour layers is renumbered (one layer left: a plain fill)
    get().commit((d) => withObjectsDeleted(d, sel));
    set({ selection: [] });
  },
  duplicateSelection: () => {
    const sel = new Set(get().selection);
    if (!sel.size) return;
    // copies of their own: new groups, letterings, gradients and blends, 5 mm on
    const { copies, parents, names } = duplicatesOf(get().doc, sel);
    // NOVAstitch (B140, 0 on #710): only Ottimizza's passages chosen: nothing to copy, nothing done
    if (!copies.length) return;
    get().addObjects(copies, undefined, parents, names);
    set({ selection: copies.map((c) => c.id) });
  },
  moveInOrder: (id, delta) =>
    get().commit((d) => {
      const i = d.objects.findIndex((o) => o.id === id);
      const j = Math.max(0, Math.min(d.objects.length - 1, i + delta));
      if (i < 0 || i === j) return d;
      const objs = d.objects.slice();
      const [o] = objs.splice(i, 1);
      objs.splice(j, 0, o);
      return { ...d, objects: objs };
    }),
  reorder: (id, toIndex) =>
    get().commit((d) => {
      const i = d.objects.findIndex((o) => o.id === id);
      if (i < 0) return d;
      const objs = d.objects.slice();
      const [o] = objs.splice(i, 1);
      objs.splice(Math.max(0, Math.min(objs.length, toIndex)), 0, o);
      return { ...d, objects: objs };
    }),
  ensureThread: (color, name) => {
    const d = get().doc;
    const r = withThreadOfColor(d, color, name);
    if (r.doc !== d) set({ doc: r.doc });
    return r.id;
  },
  // NOVAstitch: through chooseFabric (module e: e.preset.apply, one undo step)
  setFabric: (fabric) => chooseFabric(fabric, () => get().commit((d) => ({ ...d, fabric }))),
  toast: (text, kind = "info") => {
    const id = Date.now() + Math.random();
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), kind === "error" ? 6000 : 3500);
  },
  setDialog: (dialog) => set({ dialog }),
  set: (p) => set(p),
  setLayout: (patch) => {
    const layout = { ...get().layout, ...patch };
    saveLayout(layout);
    set({ layout });
  },
  setPrefs: (patch) => {
    const prefs = { ...get().prefs, ...patch };
    savePrefs(prefs);
    set({ prefs });
  },
  openSettings: (tab) => set({ dialog: "settings", ...(tab ? { settingsTab: tab } : {}) }),
  setToolOptions: (tool, patch) => {
    const toolOptions = { ...get().toolOptions, [tool]: { ...get().toolOptions[tool], ...patch } };
    safeSetItem(TOOL_OPTS_KEY, JSON.stringify(toolOptions));
    set({ toolOptions });
  },
}));

/** The plan of each document the editor planned (side views reuse it instead of planning again). */
export const planOf = new WeakMap<StitchDocument, PlanData>();
/** NOVAstitch (module q, B69): the objects a plan was made of. */
export const planObjects = new WeakMap<PlanData, StitchDocument["objects"]>();

// Re-plan whenever the document changes (latest wins inside the client): on
// the next frame, so a burst of changes in one frame plans once, without a
// fixed delay on every edit.
let planFrame: unknown = 0;
const nextFrame = (f: () => void): unknown => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : setTimeout(f, 0));
let lastPlanned: StitchDocument | null = null;
/** Same document for the engine (reference pictures are not stitched). */
const sameForEngine = (a: StitchDocument | null, b: StitchDocument) =>
  !!a && (Object.keys(b) as (keyof StitchDocument)[]).every((k) => k === "references" || a[k] === b[k]) && Object.keys(a).length === Object.keys(b).length;
useStore.subscribe((s) => {
  // a drag moves the stitches it has; the plan follows when it ends
  if (s.live) return;
  if (s.doc === lastPlanned) return;
  const skip = sameForEngine(lastPlanned, s.doc);
  lastPlanned = s.doc;
  if (skip) return;
  if (planFrame) return;
  planFrame = nextFrame(() => {
    planFrame = 0;
    const doc = useStore.getState().doc;
    useStore.setState({ planning: true });
    engine
      .plan(doc)
      .then((engined) => {
        // NOVAstitch (04/12): the engine's own threads (knockdown, appliqué) named in the current language
        const plan = withShownThreadNames(engined);
        planOf.set(doc, plan);
        planObjects.set(plan, doc.objects);
        useStore.setState({ plan, planning: false, planError: null });
      })
      .catch((e: Error) => {
        if (e.message !== "superseded") useStore.setState({ planning: false, planError: e.message });
      });
  });
});

// The density model follows the plan while the map is on (one request at a
// time, the latest plan next).
let densityBusy = false;
let densityFor: PlanData | null = null;
function requestDensity() {
  const s = useStore.getState();
  if (densityBusy || !s.showDensity || !s.plan || s.plan === densityFor) return;
  densityBusy = true;
  densityFor = s.plan;
  engine
    .densityField(s.doc)
    .then((density) => useStore.setState({ density }))
    // a failure waits for the next plan (retrying the same one would loop)
    .catch(() => {})
    .finally(() => {
      densityBusy = false;
      requestDensity();
    });
}
useStore.subscribe((s, p) => {
  if (s.showDensity && (s.plan !== p.plan || !p.showDensity)) requestDensity();
});

// Autosave to local storage (desktop users also get real files via Save).
let saveTimer: ReturnType<typeof setTimeout> | null = null;
useStore.subscribe((s, prev) => {
  if (s.anim.speed !== prev.anim.speed || s.anim.follow !== prev.anim.follow) safeSetItem(PLAYER_KEY, JSON.stringify({ speed: s.anim.speed, follow: s.anim.follow }));
  if (VIEW_FIELDS.some((k) => s[k] !== prev[k])) safeSetItem(VIEW_KEY, JSON.stringify(Object.fromEntries(VIEW_FIELDS.map((k) => [k, s[k]]))));
  if (!s.prefs.autosave) return;
  // whether the autosaved design has changes not in a file (asked about before it's replaced)
  if (s.saved !== prev.saved && !autosaveDiscarded) safeSetItem(DIRTY_KEY, s.saved ? "0" : "1");
  if (s.doc === prev.doc) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushAutosave(), 600);
});

let autosaveWarned = false;
/** Write the autosave now (also when the window closes). */
/**
 * Write the autosave now (also when the window closes). True when the whole
 * design is in it (false: autosave is off, or the pictures or all of it
 * didn't fit).
 */
export function flushAutosave(): boolean {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const s = useStore.getState();
  if (!s.prefs.autosave || autosaveDiscarded) return false;
  safeSetItem(DIRTY_KEY, s.saved ? "0" : "1");
  writeWriting(); // NOVAstitch (module q, data, Architect, B69): the edit in progress beside it
  if (safeSetItem(DOC_KEY, JSON.stringify(s.doc))) return true;
  // quota: keep the design, drop the reference pictures from the autosave
  if (safeSetItem(DOC_KEY, JSON.stringify({ ...s.doc, references: undefined }))) return !s.doc.references?.length;
  // not even that: an old autosave must not come back in its place
  localStorage.removeItem(DOC_KEY);
  if (!autosaveWarned) {
    autosaveWarned = true;
    s.toast(t("filum.messaggi.the_design_is_too_big"), "error");
  }
  return false;
}

let autosaveDiscarded = false;
/** Forget the autosave for good in this session (the error screen's "Start afresh" reloads after it). */
export function discardAutosave() {
  autosaveDiscarded = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  localStorage.removeItem(DOC_KEY);
  localStorage.removeItem(DIRTY_KEY);
  localStorage.removeItem(WRITING_KEY);
}

/** The autosaved design (checked), and whether it had unsaved changes. */
export function loadAutosave(): { doc: StitchDocument; dirty: boolean } | null {
  try {
    const raw = localStorage.getItem(DOC_KEY);
    const checked = raw ? checkDoc(JSON.parse(raw), emptyDoc()) : null;
    return checked ? { doc: checked.doc, dirty: localStorage.getItem(DIRTY_KEY) === "1" } : null;
  } catch {
    return null;
  }
}

export const selectedObjects = (s: State) => s.doc.objects.filter((o) => s.selection.includes(o.id));
export const threadOf = (doc: StitchDocument, id: string) => doc.threads.find((t) => t.id === id);
