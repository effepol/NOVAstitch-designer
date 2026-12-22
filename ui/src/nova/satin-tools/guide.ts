// Guide dai righelli (rev 2333, 2336). A guide is a line across the whole canvas, dragged out of a ruler: from
// the top ruler a horizontal one (axis "y", at = its y), from the left ruler a vertical one (axis "x", at = its x),
// in mm of the design (origin at the hoop's top-left, as the objects). They are kept in the file's «nova» space
// (nova.guides): in the .nsd standard (SPEC §8, nsd-format 778a596, rev 2360; B9), information only, never in an
// embroidery file.
//
// The snaps (View ▸ Snap to, each on or off): guides, nodes, grid, objects' edges and centres, the hoop's edges and
// centre. Nodes and objects keep Filum's own switches (prefs.snapPoints, smartGuides); guides, grid and hoop are
// remembered here (localStorage «nova.m.snap»), with «Show guides».

import type { NovaGuide, StitchDocument, Vec2 } from "../../types";
import { NOVA_SCHEMA } from "../format/nova";
import { objectBoundsCached, type Box } from "../../lib/geometry";
import type { SnapTargets } from "../../canvas/transform";
import { safeSetItem } from "../../lib/storage";

export type { NovaGuide };

/** A complete guide: axis "x" or "y" and a finite number in at. */
const complete = (g: unknown): g is NovaGuide => {
  const c = g as Partial<NovaGuide> | null;
  return !!c && typeof c === "object" && (c.axis === "x" || c.axis === "y") && typeof c.at === "number" && Number.isFinite(c.at);
};

/** The design's guides. An incomplete one (no axis "x" | "y", no finite at) is skipped, the others kept; a
 *  nova.guides that is not a list: none (rev 2362; the standard's rule, SPEC §8). */
export const guidesOf = (doc: StitchDocument): NovaGuide[] => {
  const list: unknown = doc.nova?.guides;
  return Array.isArray(list) ? list.filter(complete) : [];
};

/** The design with these guides (none: the list leaves nova). A Filum design gets its nova block. */
export function withGuides(doc: StitchDocument, list: NovaGuide[]): StitchDocument {
  const { guides: _old, ...rest } = doc.nova ?? { schemaVersion: NOVA_SCHEMA };
  return { ...doc, nova: list.length ? { ...rest, guides: list } : rest };
}

export const addGuide = (doc: StitchDocument, g: NovaGuide): StitchDocument => withGuides(doc, [...guidesOf(doc), { axis: g.axis, at: g.at }]);
export const moveGuide = (doc: StitchDocument, i: number, at: number): StitchDocument => withGuides(doc, guidesOf(doc).map((g, k) => (k === i ? { ...g, at } : g)));
export const removeGuide = (doc: StitchDocument, i: number): StitchDocument => withGuides(doc, guidesOf(doc).filter((_, k) => k !== i));
export const clearGuides = (doc: StitchDocument): StitchDocument => withGuides(doc, []);

/** Which snaps are on. */
export interface SnapOn {
  guides: boolean;
  nodes: boolean;
  grid: boolean;
  objects: boolean;
  hoop: boolean;
}

/** Module m's own switches, remembered: guides, grid, hoop, and «Show guides». */
interface Kept {
  guides: boolean;
  grid: boolean;
  hoop: boolean;
  show: boolean;
}
const KEY = "nova.m.snap";
const DEFAULTS: Kept = { guides: true, grid: true, hoop: true, show: true };
let kept: Kept | null = null;

function load(): Kept {
  if (kept) return kept;
  try {
    kept = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    kept = { ...DEFAULTS };
  }
  return kept!;
}

/** The switches module m keeps (guides, grid, hoop) and «Show guides». */
export const snapOn = (): Kept => ({ ...load() });

const snapListeners = new Set<() => void>();
/** Told whenever a switch changes (the bar's buttons, rev 2344); returns the function that stops it. */
export function onSnapChange(fn: () => void): () => void {
  snapListeners.add(fn);
  return () => void snapListeners.delete(fn);
}

export function setSnapOn(p: Partial<Kept>): void {
  kept = { ...load(), ...p };
  safeSetItem(KEY, JSON.stringify(kept));
  for (const fn of [...snapListeners]) fn();
}

/** The grid as it is drawn (canvas/render.ts): shown or not, the chosen step (0: automatic) and the zoom. */
export interface GridView {
  show: boolean;
  step: number;
  scale: number;
}

/** The step the grid is drawn with (render.ts: the chosen one when at least 4 px, else 5 or 10 mm by zoom). */
export const gridStepOf = (g: GridView): number => (g.step && g.step * g.scale >= 4 ? g.step : g.scale > 12 ? 5 : 10);

/** The lines a point can snap to, per axis. */
function lines(doc: StitchDocument, on: SnapOn, exclude: Set<string> = new Set()): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  if (on.guides) for (const g of guidesOf(doc)) (g.axis === "x" ? xs : ys).push(g.at);
  if (on.hoop) {
    xs.push(0, doc.hoop.width / 2, doc.hoop.width);
    ys.push(0, doc.hoop.height / 2, doc.hoop.height);
  }
  if (on.objects) {
    let n = 0;
    for (const o of doc.objects) {
      if (o.visible === false || exclude.has(o.id)) continue;
      const b = objectBoundsCached(o);
      if (!b || n++ >= 600) continue;
      xs.push(b.x, b.x + b.w / 2, b.x + b.w);
      ys.push(b.y, b.y + b.h / 2, b.y + b.h);
    }
  }
  return { xs, ys };
}

const nearest = (v: number, list: number[], tol: number): number | null => {
  let best: number | null = null;
  for (const c of list) if (Math.abs(c - v) <= tol && (best === null || Math.abs(c - v) < Math.abs(best - v))) best = c;
  return best;
};

/** The grid line nearest `v` (lines from the hoop's centre `c`), within tol. */
const gridLine = (v: number, c: number, step: number, tol: number): number | null => {
  const at = c + Math.round((v - c) / step) * step;
  const r = Math.round(at * 1e6) / 1e6;
  return Math.abs(r - v) <= tol ? r : null;
};

/**
 * Where a point snaps: `node` (the nearest node, found by the canvas when node snapping is on) wins as a whole;
 * else each axis on its own to the nearest guide, grid line, object edge or centre, hoop edge or centre within
 * `tol`. Null: nothing near.
 */
export function snapPointWith(doc: StitchDocument, p: Vec2, tol: number, on: SnapOn, grid: GridView, node: Vec2 | null, exclude?: Set<string>): Vec2 | null {
  if (node && on.nodes) return node;
  const { xs, ys } = lines(doc, on, exclude);
  let x = nearest(p[0], xs, tol);
  let y = nearest(p[1], ys, tol);
  if (on.grid && grid.show) {
    const step = gridStepOf(grid);
    const gx = gridLine(p[0], doc.hoop.width / 2, step, tol);
    const gy = gridLine(p[1], doc.hoop.height / 2, step, tol);
    if (gx !== null && (x === null || Math.abs(gx - p[0]) < Math.abs(x - p[0]))) x = gx;
    if (gy !== null && (y === null || Math.abs(gy - p[1]) < Math.abs(y - p[1]))) y = gy;
  }
  if (x === null && y === null) return null;
  return [x ?? p[0], y ?? p[1]];
}

/** Targets for moving or scaling objects (canvas/transform.ts snapBox): guides, other objects and the hoop as
 *  switched; null when there are none. Spans: the hoop's for guides and the hoop, the object's own for objects. */
export function moveTargetsWith(doc: StitchDocument, exclude: Set<string>, on: SnapOn): SnapTargets | null {
  const xs: SnapTargets["xs"] = [];
  const ys: SnapTargets["ys"] = [];
  const W = doc.hoop.width;
  const H = doc.hoop.height;
  if (on.guides) for (const g of guidesOf(doc)) (g.axis === "x" ? xs : ys).push({ v: g.at, a: 0, b: g.axis === "x" ? H : W });
  const add = (b: Box) => {
    for (const v of [b.x, b.x + b.w / 2, b.x + b.w]) xs.push({ v, a: b.y, b: b.y + b.h });
    for (const v of [b.y, b.y + b.h / 2, b.y + b.h]) ys.push({ v, a: b.x, b: b.x + b.w });
  };
  if (on.objects) {
    let n = 0;
    for (const o of doc.objects) {
      if (exclude.has(o.id) || o.visible === false) continue;
      const b = objectBoundsCached(o);
      if (b && n++ < 600) add(b);
    }
  }
  if (on.hoop) add({ x: 0, y: 0, w: W, h: H });
  return xs.length || ys.length ? { xs, ys } : null;
}

/** The ruler a press at (x, y) px of the canvas is in: the top one gives a horizontal guide (axis "y"), the left
 *  one a vertical guide (axis "x"); the corner where they meet, and the canvas, none. */
export function rulerAxis(x: number, y: number, ruler: number): "x" | "y" | null {
  const top = y < ruler;
  const left = x < ruler;
  if (top === left) return null;
  return top ? "y" : "x";
}
