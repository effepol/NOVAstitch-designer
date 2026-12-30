// Operazioni fra forme (module m; rev 2177–2178, 2207, 2268, 2276).
// The first shape clicked commands (A), the others undergo (B); with a marquee (the selection in the
// document's order) the shape highest in the Sequenza commands; «Scambia» inverts.
//   Sottrai    each B loses the part A covers; A stays.
//   Interseca  each B keeps only the part A covers; A goes.
//   Unisci     A and every B become one shape, where the B highest in the Sequenza was; the others go.
//   Escludi    the same, keeping the parts covered once.
// The result keeps B's id, thread, look, place in the order and group; a B left empty goes.
// Parts apart (rev 2288): when the operation leaves B in more parts apart than it had, whatever the stitch, each part
// is an object of its own (a satin, a «Dividi e dirigi» group of its own), born with B's settings, then independent:
// «name · 1», «name · 2», … in reading order (top to bottom, then left to right); «· 1» keeps B's id (a group's id),
// the parts one after the other at B's place in the Sequenza.
// Unisci and Escludi are off on satins and running stitches (the reason in the tooltip).
// One operation = one undo step. A gradient's (tartan's, blend's) layers are one shape.

import { useStore } from "../../store";
import { engine } from "../../engine/client";
import type { DesignObject, SatinParams, SplitGroup, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import { flatten, uid } from "../../lib/geometry";
import { layerSetOf } from "../../lib/fillLayers";
import { pruneGroups } from "../../lib/layerRows";
import type { ShapeBooleanOpName } from "../core/registry";
import { t } from "../core/i18n";
import { editGroup, splitGroupOf, splitGroupState } from "./group";
import { satinSides } from "./outline";
import { groupIds, planSplit, type Line, type SplitParams } from "./split";
import { lineInside } from "./edges";
import { derivedName } from "../../lib/objectName";

export type ShapeOp = ShapeBooleanOpName;

/** A tracciato not yet digitized drawn as a line (an SVG stroke, rev 2342): no stitches, no closed path. */
const openTracciato = (o: DesignObject) => o.stitch.type === "none" && o.paths.every((sp) => !sp.closed);
/** Satins, running stitches and open tracciati: lines, not areas to join. */
const isLine = (o: DesignObject) => o.stitch.type === "satin" || o.stitch.type === "running" || openTracciato(o);

/**
 * The selected shapes, in the order of the selection (click order; a marquee gives the document's):
 * each a list of ids. A «Dividi e dirigi» group is one shape, and so are a gradient's layers
 * (all of them, as Filum's operations take them). Locked objects take no part.
 */
export function unitsOf(doc: StitchDocument, selection: readonly string[]): string[][] {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const keyOf = (o: DesignObject): string => {
    const g = splitGroupOf(doc, o.id);
    if (g) return `dd:${g.pieceIds[0]}`;
    const l = layerSetOf(o);
    return l ? `l:${l}` : `o:${o.id}`;
  };
  const units = new Map<string, string[]>();
  for (const id of selection) {
    const o = byId.get(id);
    if (!o || o.locked) continue;
    const k = keyOf(o);
    if (units.has(k)) continue;
    const members = k.startsWith("o:") ? [id] : doc.objects.filter((x) => !x.locked && keyOf(x) === k).map((x) => x.id);
    units.set(k, members);
  }
  return [...units.values()];
}

/** The shape that commands (A): the first of the selection. */
export function commanderOf(doc: StitchDocument, selection: readonly string[]): string[] | undefined {
  return unitsOf(doc, selection)[0];
}

/** «Scambia»: the second shape commands, the first undergoes; the selection to set. */
export function swapCommander(doc: StitchDocument, selection: readonly string[]): string[] {
  const u = unitsOf(doc, selection);
  if (u.length < 2) return [...selection];
  return [u[1], u[0], ...u.slice(2)].flat();
}

/** Why the operation is off (the tooltip), or null when it is on. */
export function shapeOpOff(doc: StitchDocument, selection: readonly string[], op: ShapeOp): string | null {
  const units = unitsOf(doc, selection);
  if (units.length < 2) return t("m.forme.pickTwo");
  if (op === "unite" || op === "exclude") {
    const byId = new Map(doc.objects.map((o) => [o.id, o]));
    if (units.flat().some((id) => isLine(byId.get(id)!))) return t("m.forme.noSatin");
  }
  return null;
}

type Bool = (doc: StitchDocument, objects: DesignObject[], op: ShapeOp) => Promise<SubPath[]>;
/** The engine's boolean on these objects alone, in this order (minusFront: the first minus the others). */
const engineBool: Bool = (doc, objects, op) => engine.booleanShapes({ ...doc, objects }, objects.map((o) => o.id), op);

/** A group's shape (a satin source: its column, as the engine covers it). */
function sourceCover(g: SplitGroup, id: string): DesignObject | null {
  return { ...g.source, id };
}

/** One object for a shape: a layer for a gradient; the union of the parts otherwise. */
async function shapeObject(doc: StitchDocument, unit: string[], bool: Bool, id: string): Promise<DesignObject | null> {
  // a «Dividi e dirigi» group: the shape it was made from
  const g = splitGroupOf(doc, unit[0]);
  if (g) return sourceCover(g, id);
  const objs = unit.map((x) => doc.objects.find((o) => o.id === x)!);
  const one = objs.filter((o, i) => !layerSetOf(o) || objs.findIndex((p) => layerSetOf(p) === layerSetOf(o)) === i);
  // an open tracciato: the engine covers a «none» as an area, an open one has none; as a running stitch it has its line
  if (one.length === 1) return openTracciato(one[0]) ? { ...one[0], stitch: { type: "running", length: 2.5, repeats: 1 } as DesignObject["stitch"] } : one[0];
  const paths = await bool(doc, one, "unite");
  return paths.length ? { ...one[0], id, paths, stitch: { ...(one[0].stitch.type === "fill" ? one[0].stitch : { type: "fill" }) } as DesignObject["stitch"] } : null;
}

export interface ShapeOpPlan {
  /** The document afterwards. */
  doc: StitchDocument;
  /** The selection afterwards. */
  select: string[];
}

// ---- running stitches and satins cut by A (Sottrai, Interseca) ---------------------------------------

/** Even-odd: q inside the rings. */
function inside(rings: Vec2[][], q: Vec2): boolean {
  let c = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[i], r[j]];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
  return c;
}

/** Where segment p→q crosses the rings' edges (fractions along it, 0..1). */
function crossings(rings: Vec2[][], p: Vec2, q: Vec2): number[] {
  const out: number[] = [];
  const d: Vec2 = [q[0] - p[0], q[1] - p[1]];
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const e: Vec2 = [r[i][0] - r[j][0], r[i][1] - r[j][1]];
      const den = d[0] * e[1] - d[1] * e[0];
      if (Math.abs(den) < 1e-12) continue;
      const w: Vec2 = [r[j][0] - p[0], r[j][1] - p[1]];
      const tt = (w[0] * e[1] - w[1] * e[0]) / den;
      const u = (w[0] * d[1] - w[1] * d[0]) / den;
      if (tt > 1e-9 && tt < 1 - 1e-9 && u >= 0 && u <= 1) out.push(tt);
    }
  return out.sort((x, y) => x - y);
}

/** A running stitch's lines cut by the rings: the stretches inside (keep "in") or outside. */
export function clipLines(paths: SubPath[], rings: Vec2[][], keep: "in" | "out"): SubPath[] {
  const out: SubPath[] = [];
  const at = (p: Vec2, q: Vec2, k: number): Vec2 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  for (const sp of paths) {
    const pts = flatten(sp, 16);
    if (sp.closed && pts.length > 1) pts.push(pts[0]);
    let run: Vec2[] = [];
    const close = () => {
      if (run.length >= 2) out.push({ closed: false, nodes: run.map((p) => ({ p })) });
      run = [];
    };
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      const ts = [0, ...crossings(rings, p, q), 1];
      for (let k = 1; k < ts.length; k++) {
        const a = at(p, q, ts[k - 1]);
        const b = at(p, q, ts[k]);
        if (inside(rings, at(p, q, (ts[k - 1] + ts[k]) / 2)) === (keep === "in")) {
          if (!run.length) run.push(a);
          run.push(b);
        } else close();
      }
    }
    close();
  }
  return out;
}

/** A point at fraction f along a polyline (by length). */
function along(pts: Vec2[], f: number): Vec2 {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let rest = f * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (rest <= seg[i] || i === seg.length - 1) {
      const k = seg[i] > 1e-12 ? Math.min(1, rest / seg[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
    }
    rest -= seg[i];
  }
  return pts[pts.length - 1];
}

/** Direction lines across the satin every RUNG_STEP mm, as it sews; those whose middle lies in the new shape. */
const RUNG_STEP = 2;
function satinRungs(sides: [Vec2[], Vec2[]], rings: Vec2[][]): Line[] {
  const lenOf = (p: Vec2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const n = Math.max(2, Math.ceil(Math.max(lenOf(sides[0]), lenOf(sides[1])) / RUNG_STEP));
  const out: Line[] = [];
  for (let k = 1; k < n; k++) {
    const a = along(sides[0], k / n);
    const b = along(sides[1], k / n);
    const l: Line = [
      [a[0] + (b[0] - a[0]) * 0.25, a[1] + (b[1] - a[1]) * 0.25],
      [a[0] + (b[0] - a[0]) * 0.75, a[1] + (b[1] - a[1]) * 0.75],
    ];
    if (lineInside(rings, l, 0)) out.push(l);
  }
  return out;
}

/** A satin's settings for the pieces of its group (no guides, no corner field). */
function pieceSettings(o: DesignObject): SatinParams {
  const { guides: _g, type: _t, cornerStyle: _c, ...settings } = o.stitch as StitchParams & SatinParams & { type: string };
  void _g;
  void _t;
  void _c;
  return settings as SatinParams;
}

/**
 * A «Dividi e dirigi» group made again on its new shape (same group): its cuts, direction lines and
 * overlap corners that still lie in the shape; a start or end A took: the program's choice. Null: a
 * piece would be no column (nothing changes then).
 */
/** A group's lines that lie in the new shape (their middle half inside it); cuts brought to the new outline. */
function linesIn(g: SplitGroup, region: SubPath[]): { cuts: Line[]; rungs: Line[]; laps: Line[] } {
  const rings = ringsOf(region);
  const mid = (l: Line): Line => [
    [l[0][0] + (l[1][0] - l[0][0]) * 0.25, l[0][1] + (l[1][1] - l[0][1]) * 0.25],
    [l[0][0] + (l[1][0] - l[0][0]) * 0.75, l[0][1] + (l[1][1] - l[0][1]) * 0.75],
  ];
  const keep = (ls: Line[] | undefined) => (ls ?? []).filter((l) => lineInside(rings, mid(l), 0));
  // the new outline is fitted again (within 0.02 mm): a cut ending on the old one is brought to it along its line
  return { cuts: keep(g.cuts).map((l) => toOutline(rings, l) ?? l), rungs: keep(g.rungs), laps: keep(g.laps) };
}
/** A group's shape on a new outline: a satin's group is made from the fill of its area. */
const groupSource = (g: SplitGroup, region: SubPath[], o: Partial<DesignObject> = {}): DesignObject => ({
  ...g.source,
  paths: region,
  stitch: g.source.stitch.type === "satin" ? ({ type: "fill" } as DesignObject["stitch"]) : g.source.stitch,
  ...o,
});

function remadeGroup(doc: StitchDocument, g: SplitGroup, region: SubPath[], aRings: Vec2[][], part?: { name: string; start: Vec2 | null; end: Vec2 | null }): StitchDocument | null {
  const { cuts, rungs, laps } = linesIn(g, region);
  const source = groupSource(g, region, part ? { name: part.name } : {});
  const end = (p: Vec2 | null) => (p && inside(aRings, p) ? null : p);
  const record: SplitGroup = { ...g, source, start: end(part ? part.start : g.start), end: end(part ? part.end : g.end) };
  const withRecord: StitchDocument = { ...doc, nova: { ...doc.nova!, splitGroups: (doc.nova?.splitGroups ?? []).map((x) => (x.id === g.id ? record : x)) } };
  const made = editGroup(withRecord, { group: g.id, cuts, rungs, laps });
  if (made === withRecord) return null;
  const now = (made.nova?.splitGroups ?? []).find((x) => x.id === g.id);
  return now && splitGroupState(made, now).state === "ok" ? made : null;
}

/** How far past the new outline a cut reaching it is brought (mm): the outline is fitted again within 0.02. */
export const CUT_PAST = 0.05;
/** An end short of the new outline by more than this (mm) is not the fitting's doing: it stays as drawn. */
export const CUT_GAP = 0.1;

/**
 * A cut after the outline was fitted again: an end that falls short of the outline it meets from the cut's middle,
 * by at most CUT_GAP, goes on to CUT_PAST beyond it; any other end stays (a cut is never shortened). Null: no
 * outline on a side.
 */
export function toOutline(rings: Vec2[][], l: Line): Line | null {
  const m: Vec2 = [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2];
  const end = (to: Vec2): Vec2 | null => {
    const d = Math.hypot(to[0] - m[0], to[1] - m[1]);
    if (d < 1e-9) return null;
    const u: Vec2 = [(to[0] - m[0]) / d, (to[1] - m[1]) / d];
    const far: Vec2 = [m[0] + u[0] * (d * 4 + 1), m[1] + u[1] * (d * 4 + 1)];
    const ts = crossings(rings, m, far);
    if (!ts.length) return null;
    const gap = ts[0] * (d * 4 + 1) - d;
    if (gap <= 1e-6 || gap > CUT_GAP) return to;
    const reach = d + gap + CUT_PAST;
    return [m[0] + u[0] * reach, m[1] + u[1] * reach];
  };
  const a = end(l[0]);
  const b = end(l[1]);
  return a && b ? [a, b] : null;
}

const ringsOf = (paths: SubPath[]) => paths.map((sp) => flatten(sp, 16)).filter((r) => r.length >= 3);

// ---- parts apart (rev 2288) ------------------------------------------------------------------------------

/**
 * The smallest part (mm²): a tenth of a millimetre a side. Below it no stitch fits: the empty rings the engine's
 * boolean leaves (0.00 mm², already in a tribal's shape) are no part, neither a part apart nor a hole.
 */
export const MIN_PART_AREA = 0.01;
const ringArea = (r: Vec2[]) => Math.abs(r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2;

/** An area's parts apart: each outline with the holes right inside it (even-odd nesting); empty rings left out. */
export function areaParts(paths: SubPath[]): SubPath[][] {
  const rings = paths.map((sp) => flatten(sp, 16));
  const ok = rings.map((r) => r.length >= 3 && ringArea(r) >= MIN_PART_AREA);
  // a point of ring j well on it: the middle of its first edge
  const at = (j: number): Vec2 => [(rings[j][0][0] + rings[j][1][0]) / 2, (rings[j][0][1] + rings[j][1][1]) / 2];
  const holders = rings.map((_, j) => (ok[j] ? rings.map((_, i) => i).filter((i) => i !== j && ok[i] && inside([rings[i]], at(j))) : []));
  const depth = holders.map((h) => h.length);
  const outers = rings.map((_, j) => j).filter((j) => ok[j] && depth[j] % 2 === 0);
  return outers.map((o) => [paths[o], ...rings.map((_, h) => h).filter((h) => ok[h] && depth[h] === depth[o] + 1 && holders[h].includes(o)).map((h) => paths[h])]);
}

type Box = [number, number, number, number];
const boxOfPaths = (paths: SubPath[]): Box => {
  let b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const sp of paths) for (const n of sp.nodes) b = [Math.min(b[0], n.p[0]), Math.min(b[1], n.p[1]), Math.max(b[2], n.p[0]), Math.max(b[3], n.p[1])];
  return b;
};
/**
 * Reading order (the parts' names, rev 2288): top to bottom, then left to right. A part whose centre lies within the
 * height of the first part of a row is in that row; a row goes from left to right by the parts' centres.
 */
export function readingOrder(parts: SubPath[][]): SubPath[][] {
  const items = parts.map((p) => ({ p, b: boxOfPaths(p) })).sort((x, y) => x.b[1] - y.b[1]);
  const rows: (typeof items)[] = [];
  for (const it of items) {
    const row = rows[rows.length - 1];
    const cy = (it.b[1] + it.b[3]) / 2;
    if (row && cy >= row[0].b[1] && cy <= row[0].b[3]) row.push(it);
    else rows.push([it]);
  }
  return rows.flatMap((r) => r.sort((x, y) => x.b[0] + x.b[2] - (y.b[0] + y.b[2])).map((it) => it.p));
}
// B14 (rev 2385): a part of an object with no name has no name either
const partName = (name: string, k: number) => derivedName(name, `${name} · ${k + 1}`);
/** A layer set's stitch with a set id of its own (a part's layers are a new set). */
function withSet(st: DesignObject["stitch"], set: string): DesignObject["stitch"] {
  const s = st as StitchParams & { gradient?: { group: string }; tartan?: { group: string }; ramp?: { group?: string } };
  if (s.gradient) return { ...s, gradient: { ...s.gradient, group: set } } as DesignObject["stitch"];
  if (s.tartan) return { ...s, tartan: { ...s.tartan, group: set } } as DesignObject["stitch"];
  if (s.ramp?.group) return { ...s, ramp: { ...s.ramp, group: set } } as DesignObject["stitch"];
  return st;
}
/** The part a point belongs to: the one it is in, else the nearest outline. */
function partOf(parts: SubPath[][], p: Vec2): number {
  let best = [Infinity, 0];
  parts.forEach((part, k) => {
    const rings = ringsOf(part);
    if (inside(rings, p)) best = [-1, k];
    for (const r of rings)
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [a, b] = [r[j], r[i]];
        const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
        const l2 = e[0] * e[0] + e[1] * e[1];
        const tt = l2 > 1e-12 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2)) : 0;
        const d = Math.hypot(a[0] + e[0] * tt - p[0], a[1] + e[1] * tt - p[1]);
        if (d < best[0]) best = [d, k];
      }
  });
  return best[1];
}
/** The doc with `objs` right after the last of the ids `after` (in the doc's order). */
function insertAfter(doc: StitchDocument, after: Iterable<string>, objs: DesignObject[]): StitchDocument {
  const ids = new Set(after);
  let at = -1;
  doc.objects.forEach((o, i) => ids.has(o.id) && (at = i));
  const objects = [...doc.objects];
  objects.splice(at + 1, 0, ...objs);
  return { ...doc, objects };
}

/** What the operation does, or a message when it can't. */
export async function planShapeOp(doc: StitchDocument, selection: readonly string[], op: ShapeOp, bool: Bool = engineBool): Promise<ShapeOpPlan | string> {
  const off = shapeOpOff(doc, selection, op);
  if (off) return off;
  const index = new Map(doc.objects.map((o, i) => [o.id, i]));
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const [aUnit, ...bUnits] = unitsOf(doc, selection);
  /** Objects changed in place (their new paths, their part's name) and new parts to put right after an id. */
  const patch = new Map<string, Partial<DesignObject>>();
  const after = new Map<string, DesignObject[]>();
  const gone = new Set<string>();
  const select: string[] = [];
  const finish = (d: StitchDocument): ShapeOpPlan => {
    const objects = d.objects
      .filter((o) => !gone.has(o.id))
      .flatMap((o) => [patch.has(o.id) ? { ...o, ...patch.get(o.id) } : o, ...(after.get(o.id) ?? [])]);
    const left = new Set(objects.map((o) => o.id));
    const groups = d.nova?.splitGroups;
    // a group gone whole goes with its record (never left broken)
    const nova = groups ? { ...d.nova!, splitGroups: groups.filter((g) => groupIds(g).some((id) => left.has(id))) } : d.nova;
    return { doc: pruneGroups({ ...d, objects, ...(nova ? { nova } : {}) }), select: select.filter((id) => left.has(id)) };
  };
  /**
   * A fill (a layer set: every layer) on its new area: one object, or (rev 2288) one per part apart when the area has
   * more parts than `before`; a set's part «· 2» on is a set of its own.
   */
  const toArea = (u: string[], area: SubPath[], before: number) => {
    const parts = areaParts(area);
    if (parts.length <= Math.max(1, before)) {
      for (const id of u) patch.set(id, { paths: area });
      select.push(...u);
      return;
    }
    const ordered = readingOrder(parts);
    const layers = u.map((id) => byId.get(id)!);
    const newParts: DesignObject[] = [];
    ordered.forEach((part, k) => {
      if (k === 0) {
        for (const o of layers) patch.set(o.id, { paths: part, name: partName(o.name, 0) });
        select.push(...u);
        return;
      }
      const set = uid();
      for (const o of layers) {
        const n: DesignObject = { ...o, id: uid(), name: partName(o.name, k), paths: part, stitch: layerSetOf(o) ? withSet(o.stitch, set) : o.stitch };
        newParts.push(n);
        select.push(n.id);
      }
    });
    // after the last of the set's layers
    const last = [...u].sort((x, y) => index.get(x)! - index.get(y)!).pop()!;
    after.set(last, newParts);
  };
  /** A group per part: each part's shape made a group with `make` (the first part: `first`), one after the other. */
  const groupsPerPart = (d0: StitchDocument, parts: SubPath[][], first: (d: StitchDocument, part: SubPath[], k: number) => { doc: StitchDocument; piece: string } | null, make: (part: SubPath[], k: number) => { source: DesignObject; params: Omit<SplitParams, "id"> }): StitchDocument | string => {
    let d = d0;
    let prev: string[] = [];
    for (const [k, part] of parts.entries()) {
      let made: StitchDocument;
      let madeId: string;
      if (k === 0) {
        const r = first(d, part, k);
        if (!r) return t("m.forme.noColumn");
        made = r.doc;
        madeId = r.piece;
      } else {
        const { source, params } = make(part, k);
        const plan = planSplit(insertAfter(d, prev, [source]), { id: source.id, ...params });
        if (!plan || plan.blocked.length) return t("m.forme.noColumn");
        made = plan.doc;
        madeId = plan.made[0];
      }
      d = made;
      const g = splitGroupOf(d, madeId);
      const ids = g ? groupIds(g) : [];
      select.push(...(g ? [...g.pieceIds, ...g.linkIds] : []));
      prev = ids;
    }
    return d;
  };
  // rev 3080: an area the engine counts as none (a border crossing itself in two equal halves) would vanish: said, nothing changes
  for (const u of [aUnit, ...bUnits]) {
    const o = byId.get(u[0])!;
    if (!isLine(o) && !splitGroupOf(doc, o.id) && !(await bool(doc, [o], "unite")).length) return t("m.forme.noArea");
  }
  if (op === "unite" || op === "exclude") {
    const all: DesignObject[] = [];
    for (const [k, u] of [aUnit, ...bUnits].entries()) {
      const o = await shapeObject(doc, u, bool, `__forme${k}`);
      if (o) all.push(o);
    }
    const res = await bool(doc, all, op);
    if (!res.length) return t("m.forme.empty");
    const target = [...bUnits].sort((x, y) => index.get(x[0])! - index.get(y[0])!)[0];
    toArea(target, res, areaParts(byId.get(target[0])!.paths).length);
    for (const u of [aUnit, ...bUnits]) if (u !== target) for (const id of u) gone.add(id);
    return finish(doc);
  }
  const a = await shapeObject(doc, aUnit, bool, "__formeA");
  if (!a) return t("m.forme.empty");
  let aRings: Vec2[][] | null = null;
  const ringsOfA = async () => (aRings ??= ringsOf(await bool(doc, [a], "unite")));
  let d = doc;
  let changed = false;
  for (const u of bUnits) {
    const first = byId.get(u[0])!;
    const b = await shapeObject(doc, u, bool, "__formeB");
    // a B that A does not touch: Sottrai leaves it, Interseca takes it away
    if (!b || !(await bool(doc, [b, a], "intersect")).length) {
      if (op === "intersect") {
        u.forEach((id) => gone.add(id));
        changed = true;
      }
      continue;
    }
    changed = true;
    const g = splitGroupOf(d, first.id);
    if (g) {
      const region = await bool(doc, [b, a], op);
      if (!region.length) {
        groupIds(g).forEach((id) => gone.add(id));
        continue;
      }
      const parts = areaParts(region);
      const before = g.source.stitch.type === "satin" ? 1 : areaParts(g.source.paths).length;
      const aR = await ringsOfA();
      if (parts.length <= before) {
        const remade = remadeGroup(d, g, region, aR);
        if (!remade) return t("m.forme.noColumn");
        d = remade;
        const g2 = splitGroupOf(d, (d.nova?.splitGroups ?? []).find((x) => x.id === g.id)!.pieceIds[0])!;
        select.push(...g2.pieceIds, ...g2.linkIds);
        continue;
      }
      // rev 2288: a group per part; the group's start and end go with the part they are in
      const ordered = readingOrder(parts);
      const startOf = (k: number) => (g.start && partOf(ordered, g.start) === k ? g.start : null);
      const endOf = (k: number) => (g.end && partOf(ordered, g.end) === k ? g.end : null);
      const name = g.source.name;
      const res = groupsPerPart(
        d,
        ordered,
        (dd, part, k) => {
          const r = remadeGroup(dd, g, part, aR, { name: partName(name, k), start: startOf(k), end: endOf(k) });
          const rec = r && (r.nova?.splitGroups ?? []).find((x) => x.id === g.id);
          return r && rec ? { doc: r, piece: rec.pieceIds[0] } : null;
        },
        (part, k) => {
          const lines = linesIn(g, part);
          const end = (p: Vec2 | null) => (p && inside(aR, p) ? null : p);
          return {
            source: groupSource(g, part, { id: uid(), name: partName(name, k) }),
            params: { cuts: lines.cuts, directions: lines.rungs, laps: lines.laps, start: end(startOf(k)), end: end(endOf(k)), stitch: g.stitch, ...(g.overlap !== undefined ? { overlap: g.overlap } : {}) },
          };
        },
      );
      if (typeof res === "string") return res;
      d = res;
      continue;
    }
    // a running stitch, or an open tracciato (rev 2342): clipped as a line, its stitch kept
    if (first.stitch.type === "running" || openTracciato(first)) {
      const cut = clipLines(first.paths, await ringsOfA(), op === "intersect" ? "in" : "out");
      if (!cut.length) {
        gone.add(first.id);
        continue;
      }
      if (cut.length <= first.paths.length) {
        patch.set(first.id, { paths: cut });
        select.push(first.id);
        continue;
      }
      // rev 2288: a running stitch per stretch apart
      readingOrder(cut.map((sp) => [sp])).forEach(([sp], k) => {
        if (k === 0) {
          patch.set(first.id, { paths: [sp], name: partName(first.name, 0) });
          select.push(first.id);
          return;
        }
        const n: DesignObject = { ...first, id: uid(), name: partName(first.name, k), paths: [sp] };
        after.set(first.id, [...(after.get(first.id) ?? []), n]);
        select.push(n.id);
      });
      continue;
    }
    if (first.stitch.type === "satin") {
      const sides = satinSides(first);
      if (!sides) return t("m.forme.noColumn");
      // the column's area as the engine covers it (an outline of its own would cross itself at a sharp inner corner)
      const region = await bool(doc, [{ ...first, id: "__formeB" }, a], op);
      if (!region.length) {
        gone.add(first.id);
        continue;
      }
      // the parts as «Dividi e dirigi» groups (rev 2288: one per part apart): the same rules as its cuts, the
      // satin's own way as direction lines
      const parts = readingOrder(areaParts(region));
      const many = parts.length > 1;
      const filled = (part: SubPath[], k: number, id: string): DesignObject => ({ ...first, id, name: many ? partName(first.name, k) : first.name, paths: part, stitch: { type: "fill" } as DesignObject["stitch"] });
      const params = (part: SubPath[]): Omit<SplitParams, "id"> => ({ cuts: [], directions: satinRungs(sides, ringsOf(part)), laps: [], stitch: pieceSettings(first) });
      const res = groupsPerPart(
        d,
        parts,
        (dd, part) => {
          const withFill = { ...dd, objects: dd.objects.map((o) => (o.id === first.id ? filled(part, 0, first.id) : o)) };
          const made = planSplit(withFill, { id: first.id, ...params(part) });
          return made && !made.blocked.length ? { doc: made.doc, piece: made.made[0] } : null;
        },
        (part, k) => ({ source: filled(part, k, uid()), params: params(part) }),
      );
      if (typeof res === "string") return res;
      d = res;
      continue;
    }
    const res = await bool(doc, [b, a], op);
    if (res.length) toArea(u, res, areaParts(b.paths).length);
    else u.forEach((id) => gone.add(id));
  }
  if (!changed) return t("m.forme.apart");
  if (!select.length) return t("m.forme.empty");
  if (op === "intersect") for (const id of aUnit) gone.add(id);
  return finish(d);
}

/**
 * The operation on the selection, as one undo step. Returns false when the selection is not two
 * shapes (Filum's own message then); true otherwise, done or not (an off operation: its reason).
 */
export async function shapeOp(op: ShapeOp, bool: Bool = engineBool): Promise<boolean> {
  const s = useStore.getState();
  const doc = s.doc;
  if (unitsOf(doc, s.selection).length < 2) return false;
  // the operation is module m's from here: a failure answers true, with nothing changed (Filum's own must not start)
  let plan: ShapeOpPlan | string;
  try {
    plan = await planShapeOp(doc, s.selection, op, bool);
  } catch (e) {
    console.error("m.forme: the operation failed", e);
    s.toast(t("m.forme.failed"), "error");
    return true;
  }
  if (typeof plan === "string") {
    s.toast(plan, "error");
    return true;
  }
  const st = useStore.getState();
  // changed while the engine worked: nothing done
  if (st.doc !== doc) return true;
  st.commit(() => plan.doc);
  st.select(plan.select);
  return true;
}
