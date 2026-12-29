// Registries (contract, section 3, module 0): the modules hang their menu items,
// panels, canvas layers and bar buttons on Filum through these, without
// touching Filum's files. Texts are t() keys.

import { useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import type { DesignObject, StitchDocument, Tool, Vec2 } from "../../types";

interface Entry {
  /** "<module>.<name>", unique in its registry. */
  id: string;
  /** The module that registers it (named in errors). */
  module: string;
  /** Lower first; equal orders keep the order of registration. */
  order?: number;
}

export interface MenuItemEntry extends Entry {
  /** A menu of Filum's bar ("File", "Edit", "Object", "Path", "Stitch", "Threads", "View", "Tools", "Help") or a new one. */
  menu: string;
  /** t() key of the label. */
  label: string;
  hint?: string;
  kbd?: string;
  run: () => void;
  checked?: () => boolean;
  disabled?: () => boolean;
  /** Lesson anchor ("<module>.<name>", listed in the module's anchors.json): data-nova-anchor on the item. */
  anchor?: string;
}

/** A tab of the layers panel (beside Filum's Layers and Issues). */
export interface PanelEntry extends Entry {
  /** t() key of the tab's title. */
  title: string;
  /** The tab's icon (the title becomes its tooltip and aria-label); without one, the tab shows the title. */
  icon?: ComponentType<{ size?: number }>;
  render: () => ReactNode;
  /** Always in the panel (the human decision-maker, 02/12: only b.sequence). The others are opened from the View menu,
   *  sit after Issues with a × and are remembered at the next start (nova/core/openPanels.ts). */
  fixed?: boolean;
  /** A drawing tool (its id) that opens this panel when it is chosen (e.g. module m's split tool). */
  openWithTool?: string;
}

/** What a canvas layer draws with: the context is in mm (origin at the hoop's top-left, y down). */
export interface LayerInfo {
  scale: number;
  ox: number;
  oy: number;
  /** Canvas size in CSS px and device pixel ratio. */
  width?: number;
  height?: number;
  dpr?: number;
  mode?: string;
  dark?: boolean;
}

export interface CanvasLayerEntry extends Entry {
  /** Under the design (after Filum's grid and hoop) or over it (default). */
  z?: "under" | "over";
  draw: (ctx: CanvasRenderingContext2D, info: LayerInfo) => void;
  /** On or off (default: on). A layer that is off is not drawn and takes no click. */
  visible?: () => boolean;
  /** Does a click at `p` (mm of the design) touch what the layer draws? Tolerance: info.tol. */
  hit?: (p: Vec2, info: LayerHitInfo) => boolean;
  /** A click (select tool, left button, no drag) that hit the layer: it goes here, not to Filum's selection. */
  onClick?: (p: Vec2, info: LayerHitInfo, clientX: number, clientY: number) => void;
  /** A drag that starts on what the layer draws (03/12): "start" at the press, then "move", then "end" at the
   *  release, in mm with the view. If "start" returns true the layer keeps the drag to the release and Filum
   *  does not move the selection; false: the press is Filum's after all. */
  onDrag?: (e: LayerDragEvent) => boolean | void;
}

/** One step of a drag on a canvas layer. */
export interface LayerDragEvent {
  kind: "start" | "move" | "end";
  /** Where the pointer is (mm); for "start", where the press was. */
  p: Vec2;
  info: LayerHitInfo;
}

/** The view, and the click tolerance in mm (Filum's: 6 px). */
export interface LayerHitInfo extends LayerInfo {
  tol: number;
}

/** Filum's click tolerance, in screen pixels. */
export const LAYER_HIT_PX = 6;

/** A button of the bottom bar (beside the zoom buttons). */
export interface ToolbarButtonEntry extends Entry {
  /** t() key of the text, and of the tooltip. */
  label: string;
  title?: string;
  run: () => void;
  active?: () => boolean;
  /** Lesson anchor ("<module>.<name>", listed in the module's anchors.json): data-nova-anchor on the button. */
  anchor?: string;
  /** NOVAstitch (module m, rev 2344): its icon: the bar shows it alone, the name in the tooltip (no icon: the words). */
  icon?: ComponentType<{ size?: number }>;
  /** A short text beside the icon (the grid's step). */
  badge?: () => string;
  /** The bar starts a group before it: a separator and this icon, with this title (t() key). */
  group?: { icon: ComponentType<{ size?: number }>; title: string };
}

let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  for (const fn of [...listeners]) fn();
};

function registry<T extends Entry>(kind: string) {
  let seq = 0;
  const items = new Map<string, T & { seq: number }>();
  return {
    add(item: T): () => void {
      const had = items.get(item.id);
      if (had) throw new Error(`${kind} "${item.id}" from module "${item.module}": the id is already registered by module "${had.module}"`);
      const entry = { ...item, seq: seq++ };
      items.set(item.id, entry);
      changed();
      return () => {
        if (items.get(item.id) === entry) {
          items.delete(item.id);
          changed();
        }
      };
    },
    list: (): T[] => [...items.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.seq - b.seq),
  };
}

/** A pointer event on the canvas for a registered drawing tool: the point in mm, the button (0 left, 2 right). */
export interface ToolPointerEvent {
  kind: "down" | "move" | "up";
  p: Vec2;
  button: 0 | 2;
  shift: boolean;
  alt: boolean;
  ctrl: boolean;
  /** Canvas px per mm: tolerances in pixels divide by it. */
  scale: number;
}

/** The keys a drawing tool gets: "Delete" only if it asks for it (deleteKey). */
export type ToolKey = "Enter" | "Escape" | "Backspace" | "Delete";

/** Delete (Canc) for the tool `id`: as "Delete" to a tool that asks for it, then (unused) as "Backspace", as before. */
export function toolDeleteKey(id: string): boolean {
  if (drawingTool(id)?.deleteKey && toolKey(id, "Delete")) return true;
  return toolKey(id, "Backspace");
}

/** A drawing tool of a module, in Filum's tool rail (Architect, 18/11). Its id is "<module>.<name>". */
export interface DrawingToolEntry extends Entry {
  /** t() key of its name (the rail's tooltip). */
  label: string;
  /** NOVAstitch (module m, rev 2332): t() key of a short name for the Tools menu; there `label` becomes the item's
   *  tooltip. Without it the menu shows `label`, as before. */
  name?: string;
  icon: ComponentType<{ size?: number }>;
  /** CSS cursor on the canvas (default: crosshair). */
  cursor?: string;
  /** Module c's cursor cross applies to this tool (default true). */
  crosshair?: boolean;
  /** Pointer events on the canvas, left and right button (the right one opens no menu). Middle button and Space still pan. */
  onPointer(e: ToolPointerEvent): void;
  /** Enter, Escape or Backspace while the tool is active; true = used (Filum does nothing with it). */
  onKey?(key: ToolKey): boolean;
  /** NOVAstitch (05/12, for module m's «Direzioni»): Delete (Canc) comes to onKey as "Delete"; if the tool does not
   *  use it (false), it comes again as "Backspace". Without it Delete comes as "Backspace", as before. */
  deleteKey?: boolean;
  /** What it is drawing, over the design, in mm (like a canvas layer). */
  drawPreview?(ctx: CanvasRenderingContext2D, info: LayerInfo): void;
  /** The tool was picked / left (another tool, or Esc in Filum): drop a half-drawn shape on leaving. */
  onActivate?(): void;
  onDeactivate?(): void;
  /** The last point placed, for module c's cross ("the previous point"); null when none. */
  lastPoint?(): Vec2 | null;
  /** The canvas label (already translated): bottom centre, for 10 s from every choice of the tool,
   *  as pen, curve and satin's hints (nova/core/canvasHint.ts); null = none (the human decision-maker, 01/12). */
  hint?(): string | null;
  /** In the rail right after this Filum tool, in its group; without it, at the end in a group of their own (01/12). */
  after?: Tool;
  /** Its key (one letter, 03/12): picks the tool like Filum's letters, is shown in the button's tooltip and in the
   *  shortcut list (window and PDF). A letter Filum or another module uses is refused when it registers. */
  key?: string;
  /** NOVAstitch (the human decision-maker, 05/12, «Dividi e dirigi»): takes the place of this Filum tool. Filum's tool leaves
   *  the rail, the menus, the shortcut list and its key; this one gets its place in the rail and may take its key
   *  (only "guides", Stitch direction, D: module m's «Direzioni»). Without it Filum's tool stays as it is.
   *  With `after` too (the human decision-maker, 06/12) it goes where `after` says, like the other tools, instead of first in
   *  Filum's place: after "guides" it follows the tools placed after Stitch direction, in their order. */
  replaces?: Tool;
  /** NOVAstitch (module m, B138): the canvas draws it with its own Bézier pen, as a draft of this kind (canvas/penTool.ts):
   *  points, handles, the width at each point with the wheel, Enter to finish, as Satin. onPointer and onKey are not
   *  called; the module finishes the draft (finishDraft). */
  draft?: "pen";
}

const menus = registry<MenuItemEntry>("Menu item");
const panelReg = registry<PanelEntry>("Panel");
const layers = registry<CanvasLayerEntry>("Canvas layer");
const buttons = registry<ToolbarButtonEntry>("Bar button");

export const registerMenuItem = menus.add;
export const registerPanel = panelReg.add;
export const registerCanvasLayer = layers.add;
export const registerToolbarButton = buttons.add;

/** The registered menu items, and one in View for every panel that is not fixed (opens or closes it). */
export const menuItems = (): MenuItemEntry[] => [...menus.list(), ...panelMenuItems()];
export const panels = panelReg.list;
export const canvasLayers = layers.list;
export const toolbarButtons = buttons.list;
/** NOVAstitch (the human decision-maker, 02/12, i3.5): the registered buttons go up, in the title bar left of Optimise and
 *  Export, in their order; a button with a negative order is a note of the zoom and stays in the bottom bar beside it
 *  (module c's «not calibrated»). */
export const topBarButtons = (): ToolbarButtonEntry[] => buttons.list().filter((b) => (b.order ?? 0) >= 0);
export const bottomBarButtons = (): ToolbarButtonEntry[] => buttons.list().filter((b) => (b.order ?? 0) < 0);

const tools = registry<DrawingToolEntry>("Drawing tool");

/** The letters Filum's tools use (App.tsx TOOL_KEYS): a module's tool cannot take them. */
export const FILUM_TOOL_KEYS = "vachmpufsretgbd";

/** The Filum tools a module's tool can take the place of, with their key (the human decision-maker, 05/12). */
export const REPLACEABLE_TOOLS: Readonly<Record<string, string>> = { guides: "d" };

/** Register a drawing tool; returns the function that removes it. A key Filum or another tool uses is an error. */
export function registerDrawingTool(e: DrawingToolEntry): () => void {
  if (e.replaces !== undefined) {
    if (!(e.replaces in REPLACEABLE_TOOLS)) throw new Error(`Drawing tool "${e.id}" from module "${e.module}": Filum's tool "${e.replaces}" cannot be replaced`);
    const other = replacementOf(e.replaces);
    if (other) throw new Error(`Drawing tool "${e.id}" from module "${e.module}": Filum's tool "${e.replaces}" is already replaced by "${other.id}" (module "${other.module}")`);
  }
  if (e.key !== undefined) {
    const k = e.key.toLowerCase();
    if (!/^[a-z]$/.test(k)) throw new Error(`Drawing tool "${e.id}" from module "${e.module}": its key must be one letter («${e.key}»)`);
    // the key of the Filum tool it replaces is free for it
    if (FILUM_TOOL_KEYS.includes(k) && !(e.replaces && REPLACEABLE_TOOLS[e.replaces] === k)) throw new Error(`Drawing tool "${e.id}" from module "${e.module}": the key «${e.key.toUpperCase()}» is Filum's`);
    const taken = tools.list().find((x) => x.key?.toLowerCase() === k);
    if (taken) throw new Error(`Drawing tool "${e.id}" from module "${e.module}": the key «${e.key.toUpperCase()}» is already "${taken.id}"'s (module "${taken.module}")`);
  }
  return tools.add(e);
}

/** The module's tool that takes the place of Filum's tool `tool` (undefined: Filum's tool is there, as in Filum). */
export const replacementOf = (tool: string): DrawingToolEntry | undefined => tools.list().find((x) => x.replaces === tool);
/** Filum's tool `tool` was replaced by a module's: it is not shown, its key and its menu items are gone. */
export const isReplaced = (tool: string): boolean => replacementOf(tool) !== undefined;
/** The tool to pick for Filum's tool `tool`: the module's that replaces it, else Filum's. */
export const toolInPlaceOf = (tool: string): string => replacementOf(tool)?.id ?? tool;

/** The registered tool a letter picks (undefined: none). */
export const toolForKey = (k: string): DrawingToolEntry | undefined => tools.list().find((x) => x.key?.toLowerCase() === k.toLowerCase());
export const drawingTools = tools.list;
/** The registered tool with this id (undefined for Filum's own tools). */
export const drawingTool = (id: string): DrawingToolEntry | undefined => tools.list().find((x) => x.id === id);

/** The registered tool `id` takes the canvas's pointer and keys itself (not one the canvas draws as a draft). */
export const ownsCanvas = (id: string): boolean => !!drawingTool(id) && !drawingTool(id)!.draft;

/** The label of the registered tool `id` now; null for Filum's tools, without hint(), or if it fails. */
export function drawingToolHint(id: string): string | null {
  const tool = drawingTool(id);
  if (!tool?.hint) return null;
  try {
    return tool.hint() || null;
  } catch (e) {
    console.error(`nova: drawing tool "${id}" failed to give its hint`, e);
    return null;
  }
}

// Filum's rail (components/Bars.tsx RAIL): a tool `after` one of these goes right after it
const FILUM_RAIL: readonly string[] = ["select", "pan", "ruler", "node", "cut", "pen", "curve", "freehand", "satin", "guides", "rect", "ellipse", "text", "gradient", "builder"];

/** Where the registered tools go in the rail: after a Filum tool, or at the end (in order). */
export function railTools(): { after: Map<string, DrawingToolEntry[]>; end: DrawingToolEntry[] } {
  const after = new Map<string, DrawingToolEntry[]>();
  const end: DrawingToolEntry[] = [];
  for (const d of tools.list()) {
    // a tool in place of Filum's goes first in its place (the rail leaves Filum's button out), unless it chose
    // its place with `after` (06/12): then it goes there like the others
    if (d.replaces && !d.after && FILUM_RAIL.includes(d.replaces)) after.set(d.replaces, [d, ...(after.get(d.replaces) ?? [])]);
    else if (d.after && FILUM_RAIL.includes(d.after)) after.set(d.after, [...(after.get(d.after) ?? []), d]);
    else end.push(d);
  }
  return { after, end };
}

/**
 * NOVAstitch (the human decision-maker, 06/12): a button in the corner at the foot of the tool rail, on the bottom bar, after the
 * empty space and not against the last tools. For buttons that open a mode or a panel (module k's Font Creator, later
 * Studio Assistito). `order` counts from the bottom: the lowest sits right on the bottom bar, the next one above it
 * (equal orders: the first registered lower). Without room (a low window) the corner follows the tools and scrolls with
 * them, never over them. Nothing registered: no corner, the rail is Filum's.
 */
export interface RailCornerEntry extends Entry {
  /** t() key of its name (the button's tooltip). */
  label: string;
  icon: ComponentType<{ size?: number }>;
  /** The click: opens the mode or the panel. */
  run(): void;
  /** The mode or panel is open: the button shows pressed. */
  active?(): boolean;
}

const corner = registry<RailCornerEntry>("Rail corner button");
export const registerRailCorner = corner.add;
/** The corner's buttons as shown, top to bottom (the lowest order last, on the bottom bar). */
export const railCorner = (): RailCornerEntry[] => [...corner.list()].reverse();

/**
 * NOVAstitch (module m, rev 2276): a button in the selection bar (two or more objects selected: «N oggetti
 * selezionati»), after Filum's Arrange buttons, in order (module m's shape operations). Nothing registered: the bar is
 * Filum's.
 */
export interface SelectionButtonEntry extends Entry {
  /** t() key of its text. */
  label: string;
  /** t() key of its tooltip (when it can be used). */
  title?: string;
  icon?: ComponentType<{ size?: number }>;
  /** null: it can be used; else the reason it cannot (already a text, shown as its tooltip; the button off). */
  enabled?: (selection: readonly string[]) => string | null;
  run: () => void;
}

const selectionButtons = registry<SelectionButtonEntry>("Selection bar button");
export const registerSelectionButton = selectionButtons.add;
export const selectionBarButtons = selectionButtons.list;
/** A selection button pressed: a module's error stays there (0's review of #463). */
export function runSelectionButton(b: SelectionButtonEntry): void {
  try {
    b.run();
  } catch (e) {
    console.error(`nova: selection button "${b.id}" (module "${b.module}") failed`, e);
  }
}

let activeTool: string | null = null;

/** The canvas tells the registry which tool is picked: the old registered tool is left, the new one picked. */
export function activateDrawingTool(id: string): void {
  if (id === activeTool) return;
  const before = activeTool ? drawingTool(activeTool) : undefined;
  activeTool = id;
  // NOVAstitch (02/12): a panel that opens with this tool (openWithTool) opens and comes to the front
  for (const p of panelReg.list()) if (p.openWithTool === id && !panelFixed(p)) panelToggle.open(p.id);
  try {
    before?.onDeactivate?.();
    drawingTool(id)?.onActivate?.();
  } catch (e) {
    console.error(`nova: drawing tool "${id}" failed to switch`, e);
  }
}

/** A pointer event for the tool `id`: true if it is a registered tool and got it. */
export function toolPointer(id: string, e: ToolPointerEvent): boolean {
  const tool = drawingTool(id);
  if (!tool || tool.draft) return false;
  try {
    tool.onPointer(e);
  } catch (err) {
    console.error(`nova: drawing tool "${id}" failed`, err);
  }
  return true;
}

/** A key for the tool `id`: true if it is a registered tool and used it. */
export function toolKey(id: string, key: ToolKey): boolean {
  const tool = drawingTool(id);
  if (!tool?.onKey || tool.draft) return false;
  try {
    return tool.onKey(key);
  } catch (err) {
    console.error(`nova: drawing tool "${id}" failed`, err);
    return false;
  }
}

/**
 * Where module c hooks its cursor cross: for the tool `id`, whether it is a
 * registered drawing tool, whether it takes the cross, and the previous point.
 */
export function drawingCursor(id: string): { registered: boolean; crosshair: boolean; last: Vec2 | null } {
  const tool = drawingTool(id);
  if (!tool) return { registered: false, crosshair: false, last: null };
  let last: Vec2 | null = null;
  try {
    last = tool.lastPoint?.() ?? null;
  } catch {
    last = null;
  }
  return { registered: true, crosshair: tool.crosshair !== false, last };
}

/** Draw the registered layers of one level (the canvas calls this); a layer that fails is skipped.
 * Over the design, the active drawing tool's preview comes last. */
export function drawCanvasLayers(ctx: CanvasRenderingContext2D, info: LayerInfo, z: "under" | "over" = "over"): void {
  const tool = z === "over" && activeTool ? drawingTool(activeTool) : undefined;
  const all: { id: string; draw: (ctx: CanvasRenderingContext2D, info: LayerInfo) => void }[] = [
    ...layers.list().filter((l) => (l.z ?? "over") === z && isOn(l)),
    ...(tool?.drawPreview ? [{ id: tool.id, draw: tool.drawPreview }] : []),
  ];
  for (const l of all) {
    ctx.save?.();
    try {
      l.draw(ctx, info);
    } catch (e) {
      console.error(`nova: canvas layer "${l.id}" failed`, e);
    } finally {
      ctx.restore?.();
    }
  }
}

function isOn(l: CanvasLayerEntry): boolean {
  try {
    return l.visible?.() ?? true;
  } catch (e) {
    console.error(`nova: canvas layer "${l.id}" failed`, e);
    return false;
  }
}

/** The layer a click at `p` (mm) touches: the topmost one that is on and answers hit; null: Filum's. */
export function layerHit(p: Vec2, view: LayerInfo): CanvasLayerEntry | null {
  const info: LayerHitInfo = { ...view, tol: LAYER_HIT_PX / view.scale };
  // over the design before under it, the last registered (drawn last, on top) first
  const order = [...layers.list().filter((l) => (l.z ?? "over") === "over").reverse(), ...layers.list().filter((l) => l.z === "under").reverse()];
  for (const l of order) {
    if (!l.hit || !(l.onClick || l.onDrag) || !isOn(l)) continue;
    try {
      if (l.hit(p, info)) return l;
    } catch (e) {
      console.error(`nova: canvas layer "${l.id}" failed`, e);
    }
  }
  return null;
}

/** A click at `p`: to the layer it touches (true), else false (Filum's selection). */
export function layerClick(p: Vec2, view: LayerInfo, clientX: number, clientY: number): boolean {
  const l = layerHit(p, view);
  if (!l?.onClick) return false;
  try {
    l.onClick!(p, { ...view, tol: LAYER_HIT_PX / view.scale }, clientX, clientY);
  } catch (e) {
    console.error(`nova: canvas layer "${l.id}" failed`, e);
  }
  return true;
}

const redraws = new Set<() => void>();
let layerVersion = 0;

/** Changes whenever the layers may draw differently: the canvas repaints what it keeps under the design. */
export const canvasLayersVersion = (): string => `${version}.${layerVersion}`;

/**
 * A layer's own state changed: the canvas paints again. `under`: a layer under
 * the design changed (grid step…), so the kept background is repainted too;
 * leave it false for layers over the design (a cursor cross), which cost nothing.
 */
export function redrawCanvas(under = false): void {
  if (under) layerVersion++;
  for (const fn of [...redraws]) fn();
}

/** The canvas listens: it paints again on a redraw request and when layers come or go. */
export function onCanvasRedraw(fn: () => void): () => void {
  redraws.add(fn);
  listeners.add(fn);
  return () => {
    redraws.delete(fn);
    listeners.delete(fn);
  };
}

/** React: re-render when something is registered or removed. */
export function useRegistry(): number {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    // the same on the server (rendered in tests)
    () => version,
  );
}

// ---------------------------------------------------------------------------
// Hook points for modules c and d (Architect, 18/11)

/** Filum's 1×: 96 CSS px per inch, until a module calibrates the screen. */
export const DEFAULT_PX_PER_MM = 96 / 25.4;

/** A screen scale (module c's ruler calibration): CSS px per mm at 1×, or null while not calibrated. */
export interface ScreenScaleEntry extends Entry {
  pxPerMm(): number | null;
}
const scales = registry<ScreenScaleEntry>("Screen scale");
export const registerScreenScale = scales.add;

/** The scale of zoom 1× (px per mm): the registered screen scale, else 96/25.4. */
export function oneToOneScale(): number {
  for (const s of scales.list()) {
    try {
      const v = s.pxPerMm();
      if (v && Number.isFinite(v) && v > 0) return v;
    } catch (e) {
      console.error(`nova: screen scale "${s.id}" failed`, e);
    }
  }
  return DEFAULT_PX_PER_MM;
}

/** Where the pointer is on the canvas while drawing, for module c's cross (mm of the design). */
export interface CanvasPointer {
  tool: string;
  /** A registered drawing tool (else one of Filum's). */
  registered: boolean;
  /** The pointer, or null when it is off the canvas. */
  cursor: Vec2 | null;
  /** The last point of the path being drawn, or null. */
  last: Vec2 | null;
  /** A path is being drawn (there is a last point). */
  drawing: boolean;
  /** NOVAstitch (module m, rev 2336): where the pointer snapped (a guide, node, grid line, object's edge or centre,
   *  the hoop); the cursor is then that point. Module c's cross turns pink. Absent: not snapped (each move starts so). */
  snapped?: Vec2 | null;
}

let pointer: CanvasPointer = { tool: "select", registered: false, cursor: null, last: null, drawing: false };
let filumLast: () => Vec2 | null = () => null;
const pointerListeners = new Set<(p: CanvasPointer) => void>();

/** The canvas tells where the last point of Filum's own drawing tools is (pen, curve, satin, freehand, shapes). */
export function setFilumLastPoint(fn: () => Vec2 | null): void {
  filumLast = fn;
}

/** The canvas tells where the pointer is (null: it left the canvas); modules are told. */
export function setCanvasPointer(tool: string, cursor: Vec2 | null): void {
  const reg = drawingTool(tool);
  let last: Vec2 | null = null;
  try {
    last = reg ? reg.lastPoint?.() ?? null : filumLast();
  } catch {
    last = null;
  }
  pointer = { tool, registered: !!reg, cursor, last, drawing: !!last };
  tellPointer();
}

/** NOVAstitch (module m, rev 2336): the pointer snapped at `at` (null: not snapped), after setCanvasPointer. */
export function setCanvasSnapped(at: Vec2 | null): void {
  const was = pointer.snapped ?? null;
  if (was === at || (was && at && was[0] === at[0] && was[1] === at[1])) return;
  const { snapped: _was, ...rest } = pointer;
  pointer = at ? { ...rest, snapped: at, cursor: at } : rest;
  tellPointer();
}

function tellPointer(): void {
  for (const fn of [...pointerListeners]) {
    try {
      fn(pointer);
    } catch (e) {
      console.error("nova: a canvas pointer listener failed", e);
    }
  }
}

export const canvasPointer = (): CanvasPointer => pointer;

/** Hear the pointer's moves on the canvas; returns the function that stops listening. */
export function onCanvasPointer(fn: (p: CanvasPointer) => void): () => void {
  pointerListeners.add(fn);
  return () => pointerListeners.delete(fn);
}

let hideCursor = false;
/** Module c's cross is on: the system cursor hides over the canvas. */
export function setSystemCursorHidden(hidden: boolean): void {
  if (hidden === hideCursor) return;
  hideCursor = hidden;
  changed();
}
export const systemCursorHidden = (): boolean => hideCursor;
/** NOVAstitch (module m, rev 2338): hidden only for a tool that shows the cross; a registered tool that refuses it
 *  (crosshair: false, module m's «Angoli») keeps its own pointer, else neither cross nor pointer would show. */
export function systemCursorHiddenFor(tool: string): boolean {
  if (!hideCursor) return false;
  const c = drawingCursor(tool);
  return !c.registered || c.crosshair;
}

/** What a needle-path line draws with: the view, the plan and how far it is sewn (the stitch-out player). */
export interface StitchLineInfo extends LayerInfo {
  showUnderlay?: boolean;
}

/** A line that takes the place of Filum's stitch line in the stitch view (module d's needle path). */
export interface StitchLineEntry extends Entry {
  /** On: Filum draws no stitch line of its own (WebGL or 2D) and this one is drawn. */
  active(): boolean;
  draw(ctx: CanvasRenderingContext2D, info: StitchLineInfo, plan: import("../../types").PlanData, limit: number): void;
}
const stitchLines = registry<StitchLineEntry>("Stitch line");
export const registerStitchLine = stitchLines.add;

/** The module's line in force, if its option is on. */
export function activeStitchLine(): StitchLineEntry | undefined {
  return stitchLines.list().find((l) => {
    try {
      return l.active();
    } catch {
      return false;
    }
  });
}

/** Draw the active needle-path line (the canvas calls this in the stitch view, in mm). */
export function drawStitchLine(ctx: CanvasRenderingContext2D, info: StitchLineInfo, plan: import("../../types").PlanData, limit: number): void {
  const l = activeStitchLine();
  if (!l) return;
  ctx.save?.();
  try {
    l.draw(ctx, info, plan, limit);
  } catch (e) {
    console.error(`nova: stitch line "${l.id}" failed`, e);
  } finally {
    ctx.restore?.();
  }
}

// ---------------------------------------------------------------------------
// Panels that are not fixed: a View menu item each (the human decision-maker, 02/12, i3.4)

/** Fixed by the human decision-maker's decision (02/12) even before its module says fixed: true. */
const FIXED_PANELS = new Set(["b.sequence"]);
/** Is the panel always in the tab row (fixed), or opened from the View menu? */
export const panelFixed = (p: PanelEntry): boolean => p.fixed ?? FIXED_PANELS.has(p.id);

let panelToggle: { isOpen: (id: string) => boolean; toggle: (id: string) => void; open: (id: string) => void } = { isOpen: () => false, toggle: () => {}, open: () => {} };
/** Module 0's open panels (openPanels.ts) say which are open and open or close them. */
export function setPanelToggle(t: typeof panelToggle): void {
  panelToggle = t;
}
function panelMenuItems(): MenuItemEntry[] {
  return panelReg
    .list()
    .filter((p) => !panelFixed(p))
    .map((p) => ({ id: `${p.id}.open`, module: p.module, menu: "View", order: 1000 + (p.order ?? 0), label: p.title, run: () => panelToggle.toggle(p.id), checked: () => panelToggle.isOpen(p.id) }));
}

// ---------------------------------------------------------------------------
// The hoop editor (module a; the human decision-maker, 02/12, i3.2): the right panel's «Hoop» section
// shows «New hoop» always and «Edit hoop» when the chosen hoop is the user's (nova.hoopRef).

export interface HoopEditorEntry {
  module: string;
  /** Opens the form for a new hoop of the user's. */
  newHoop(): void;
  /** Opens the form filled in with the user's hoop `id` (nova.hoopRef.id), with Delete. */
  editHoop(id: string): void;
}

let hoopEditorEntry: HoopEditorEntry | null = null;

/** One hoop editor; returns the function that removes it. */
export function registerHoopEditor(e: HoopEditorEntry): () => void {
  if (hoopEditorEntry) throw new Error(`Hoop editor from module "${e.module}": one is already registered by module "${hoopEditorEntry.module}"`);
  hoopEditorEntry = e;
  changed();
  return () => {
    if (hoopEditorEntry === e) {
      hoopEditorEntry = null;
      changed();
    }
  };
}

export const hoopEditor = (): HoopEditorEntry | null => hoopEditorEntry;

// ---------------------------------------------------------------------------
// Dragging on a canvas layer (03/12; module b's S/E handles of groups)

let dragging: CanvasLayerEntry | null = null;

/**
 * A press on a layer became a drag (the canvas calls it): the layer under the press point gets "start"; if it
 * takes the drag, true, and the moves and the release go to it (layerDragTo / layerDragEnd).
 */
export function layerDragStart(p: Vec2, view: LayerInfo): boolean {
  const l = layerHit(p, view);
  dragging = null;
  if (!l?.onDrag) return false;
  try {
    if (l.onDrag({ kind: "start", p, info: { ...view, tol: LAYER_HIT_PX / view.scale } }) === true) dragging = l;
  } catch (e) {
    console.error(`nova: canvas layer "${l.id}" failed`, e);
  }
  return dragging !== null;
}

/** Is a layer keeping a drag now? */
export const layerDragging = (): boolean => dragging !== null;

const dragStep = (kind: "move" | "end", p: Vec2, view: LayerInfo) => {
  const l = dragging;
  if (!l) return;
  if (kind === "end") dragging = null;
  try {
    l.onDrag?.({ kind, p, info: { ...view, tol: LAYER_HIT_PX / view.scale } });
  } catch (e) {
    console.error(`nova: canvas layer "${l.id}" failed`, e);
  }
};
export const layerDragTo = (p: Vec2, view: LayerInfo): void => dragStep("move", p, view);
export const layerDragEnd = (p: Vec2, view: LayerInfo): void => dragStep("end", p, view);

// ---------------------------------------------------------------------------
// Double click on an object with the Select tool (03/12; module m reopens its split lines)

export interface ObjectDoubleClickEntry extends Entry {
  /** true: the module answered (Filum does not switch to Nodes or open the lettering); false: Filum's. */
  onDoubleClick(o: DesignObject, p: Vec2): boolean;
}
const doubleClicks = registry<ObjectDoubleClickEntry>("Object double click");
export const registerObjectDoubleClick = doubleClicks.add;
/** The canvas asks: does a module answer the double click on `o`? The first that answers (in order) wins. */
export function objectDoubleClick(o: DesignObject, p: Vec2): boolean {
  for (const d of doubleClicks.list()) {
    try {
      if (d.onDoubleClick(o, p)) return true;
    } catch (e) {
      console.error(`nova: double click "${d.id}" failed`, e);
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// After an import (03/12; module m makes every detached part of an SVG an object)

export interface ImportStepEntry extends Entry {
  /** The objects just imported (SVG), in the imported design; returns them changed (or nothing: unchanged). */
  step(objects: DesignObject[], info: { format: "svg"; doc: StitchDocument }): DesignObject[] | void;
}
const importSteps = registry<ImportStepEntry>("Import step");
export const registerImportStep = importSteps.add;
/** The imported objects through every registered step, in order; a step that fails is skipped. */
export function runImportSteps(objects: DesignObject[], info: { format: "svg"; doc: StitchDocument }): DesignObject[] {
  let out = objects;
  for (const st of importSteps.list()) {
    try {
      out = st.step(out, { ...info, doc: { ...info.doc, objects: out } }) ?? out;
    } catch (e) {
      console.error(`nova: import step "${st.id}" failed`, e);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// After an edit of the design (03/12; module m redoes the groups with automatic S/E whose neighbours changed)

/** What an edit did to the objects: ids added, removed, and moved (their outlines changed). */
export interface EditChange {
  before: StitchDocument;
  after: StitchDocument;
  added: string[];
  removed: string[];
  moved: string[];
}

export interface EditPassEntry extends Entry {
  /** Called after an edit that added, removed or moved objects; returns the document changed (or nothing). */
  pass(change: EditChange): StitchDocument | void;
}
const editPasses = registry<EditPassEntry>("Edit pass");
export const registerEditPass = editPasses.add;

/** The objects an edit added, removed or moved; null when it touched none of that. */
export function editChange(before: StitchDocument, after: StitchDocument): EditChange | null {
  if (before.objects === after.objects) return null;
  const was = new Map(before.objects.map((o) => [o.id, o]));
  const now = new Set(after.objects.map((o) => o.id));
  const added = after.objects.filter((o) => !was.has(o.id)).map((o) => o.id);
  const removed = before.objects.filter((o) => !now.has(o.id)).map((o) => o.id);
  const moved = after.objects.filter((o) => was.has(o.id) && was.get(o.id)!.paths !== o.paths).map((o) => o.id);
  return added.length || removed.length || moved.length ? { before, after, added, removed, moved } : null;
}

/**
 * The document after an edit, through the registered passes (in order): Filum calls it inside the edit's own
 * undo step, so one Undo goes back to before both. No pass, or an edit that touched no object: `after` itself.
 */
export function runEditPasses(before: StitchDocument, after: StitchDocument): StitchDocument {
  const list = editPasses.list();
  if (!list.length) return after;
  const change = editChange(before, after);
  if (!change) return after;
  let doc = after;
  for (const p of list) {
    try {
      doc = p.pass({ ...change, after: doc }) ?? doc;
    } catch (e) {
      console.error(`nova: edit pass "${p.id}" failed`, e);
    }
  }
  return doc;
}

// --- Filum sections hidden by a module (the human decision-maker, 04/12; module j first: foam and free edge)

/**
 * Stable names of the sections of Filum's properties panel for one object. A module hides them for
 * an object with registerHiddenSections; a hidden section is not shown, the object's values stay.
 */
export const FILUM_SECTIONS = [
  "transform",
  "thread",
  "stitchPatterns",
  "clone",
  "stitchOptions",
  "fillUnderlay",
  "colourStripes",
  "satinUnderlay",
  "lengthPattern",
  "placement",
  "tackdown",
  "cover",
  "commands",
  "elementInfo",
  // a row, not a section: the tatami's «Carving» (the human decision-maker, 05/12, for module n's Varieties panel)
  "carving",
] as const;
export type FilumSection = (typeof FILUM_SECTIONS)[number];

export interface HiddenSectionsEntry extends Entry {
  /** The sections to hide for this object (unknown names are ignored). */
  sections: (o: DesignObject) => readonly string[];
}

const hiddenEntries = registry<HiddenSectionsEntry>("Hidden sections");
let anonymous = 0;

/**
 * Hide Filum sections for the objects a module chooses:
 * registerHiddenSections({ id: "j.foam", module: "j", sections: (o) => ["satinUnderlay", "tackdown"] }),
 * or just the function (registerHiddenSections((o) => [...])). Returns the function that removes it.
 */
export function registerHiddenSections(e: HiddenSectionsEntry | ((o: DesignObject) => readonly string[])): () => void {
  return hiddenEntries.add(typeof e === "function" ? { id: `?.hidden${++anonymous}`, module: "?", sections: e } : e);
}

/**
 * The sections hidden for these objects: with several, only those hidden for every one of them
 * (a section shared by objects that show it stays). A module that fails hides nothing.
 */
export function hiddenSectionsFor(objects: readonly DesignObject[]): ReadonlySet<string> {
  const entries = hiddenEntries.list();
  if (!entries.length || !objects.length) return NO_SECTIONS;
  const per = objects.map((o) => {
    const out = new Set<string>();
    for (const e of entries) {
      try {
        for (const n of e.sections(o)) if ((FILUM_SECTIONS as readonly string[]).includes(n)) out.add(n);
      } catch (err) {
        console.error(`nova: hidden sections "${e.id}" (module "${e.module}") failed`, err);
      }
    }
    return out;
  });
  const all = [...per[0]].filter((n) => per.every((s) => s.has(n)));
  return all.length ? new Set(all) : NO_SECTIONS;
}
const NO_SECTIONS: ReadonlySet<string> = new Set();

// ---------------------------------------------------------------------------
// The Font Creator's interface 3B (the human decision-maker, 04/12; contract, «Font Creator: interfaccia 3B»):
// a mode bar, fixed strips above and below the canvas, and Ctrl S, each shown by a module and removed
// by the function it gets back. With none of them the window and Ctrl S are as in Filum.

/** One holder at a time: a second module gets an error naming the one that holds it. */
function single<T extends Entry>(kind: string) {
  let held: T | null = null;
  return {
    set(item: T): () => void {
      if (held) throw new Error(`${kind} "${item.id}" from module "${item.module}": module "${held.module}" already shows one ("${held.id}")`);
      const entry = { ...item };
      held = entry;
      changed();
      return () => {
        if (held === entry) {
          held = null;
          changed();
        }
      };
    },
    get: (): T | null => held,
  };
}

/** A full-width bar between the title bar and the context bar (a module's mode, e.g. the Font Creator's red bar). */
export interface ModeBarEntry extends Entry {
  render: () => ReactNode;
}

/** A strip fixed above or below the canvas: it does not move with zoom or scrolling; the canvas gets smaller by its height. */
export interface CanvasStripEntry extends Entry {
  side: "top" | "bottom";
  /** CSS px. */
  height: number;
  render: () => ReactNode;
}

/** Ctrl S (and Ctrl Shift S, File › Save, the save button) to a module while its mode is on, instead of saving the design. */
export interface SaveKeyEntry extends Entry {
  save: (saveAs: boolean) => void | Promise<unknown>;
}

const modeBar = single<ModeBarEntry>("Mode bar");
const strips = { top: single<CanvasStripEntry>("Top canvas strip"), bottom: single<CanvasStripEntry>("Bottom canvas strip") };
const saveKeyHolder = single<SaveKeyEntry>("Save key");

export const showModeBar = modeBar.set;
export const activeModeBar = modeBar.get;
export function showCanvasStrip(e: CanvasStripEntry): () => void {
  if (e.side !== "top" && e.side !== "bottom") throw new Error(`Canvas strip "${e.id}" from module "${e.module}": side is "top" or "bottom"`);
  if (!(e.height > 0)) throw new Error(`Canvas strip "${e.id}" from module "${e.module}": the height is a number of px above 0`);
  return strips[e.side].set(e);
}
export const canvasStrip = (side: "top" | "bottom"): CanvasStripEntry | null => strips[side].get();
export const takeSaveKey = saveKeyHolder.set;
export const saveKeyTaker = saveKeyHolder.get;

/**
 * NOVAstitch (module m, rev 2276): Filum's shape booleans (Path ▸ Unite, Minus front, Intersect, Exclude and the Shape
 * Builder's buttons, lib/arrange.ts combineShapes) to a module first. run answers true when it did the operation (Filum's
 * own does not run), false to leave it to Filum. One holder (module m's shape operations); nothing registered: Filum's.
 */
export type ShapeBooleanOpName = "unite" | "minusFront" | "intersect" | "exclude";
export interface ShapeBooleanEntry extends Entry {
  /** run changes nothing before it has decided the operation is its own; after that it answers true even when
   *  something goes wrong (Filum's own must not start over a change made by half; 0's review of #463). */
  run: (op: ShapeBooleanOpName) => Promise<boolean>;
  /** NOVAstitch (module m, rev 2332): the menu's and the Shape Builder's name, tip and rule, the selection bar's own
   *  (null: on; a text: off, and why). */
  label?: (op: ShapeBooleanOpName) => string;
  tip?: (op: ShapeBooleanOpName) => string;
  off?: (op: ShapeBooleanOpName) => string | null;
}

const shapeBooleanHolder = single<ShapeBooleanEntry>("Shape boolean");
export const registerShapeBoolean = shapeBooleanHolder.set;
/** The registered operation's name, tip and rule for `op`, read now; null when none is registered. */
export function shapeBooleanLook(op: ShapeBooleanOpName): { label?: string; tip?: string; off: string | null } | null {
  const e = shapeBooleanHolder.get();
  if (!e) return null;
  return { label: e.label?.(op), tip: e.tip?.(op), off: e.off ? e.off(op) : null };
}
/** combineShapes asks here: true, a module did it (rev 2332: Filum's own booleans are gone). */
export async function shapeBoolean(op: ShapeBooleanOpName): Promise<boolean> {
  const e = shapeBooleanHolder.get();
  if (!e) return false;
  try {
    return await e.run(op);
  } catch (err) {
    console.error(`nova: shape boolean "${e.id}" (module "${e.module}") failed`, err);
    return false;
  }
}

// NOVAstitch (module m, B127, 0 on #702): «the cell of a letter is open». Registered by the Font Creator; false when
// nobody does. A letter of a font is drawn at one size and sewn at any: in it «Dividi e dirigi» leaves the jump to a part
// standing apart at any distance (the lettering trims it at its real size). A call's parameter, never in the file.
let letterCell: (() => boolean) | null = null;

/** The Font Creator says when the open design is the cell of a letter. Returns the function that removes it. */
export function registerLetterCell(fn: () => boolean): () => void {
  letterCell = fn;
  return () => {
    if (letterCell === fn) letterCell = null;
  };
}

/** The open design is the cell of a letter of the Font Creator. */
export function letterCellOpen(): boolean {
  try {
    return !!letterCell?.();
  } catch (err) {
    console.error("nova: letter cell failed", err);
    return false;
  }
}
