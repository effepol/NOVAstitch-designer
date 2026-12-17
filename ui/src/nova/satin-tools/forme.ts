// Operazioni fra forme (module m; rev 2177–2178, 2207, 2268, 2276).
// The first shape clicked commands (A), the others undergo (B); with a marquee (the selection in the
// document's order) the shape highest in the Sequenza commands; «Scambia» inverts.
//   Sottrai    each B loses the part A covers; A stays.
//   Interseca  each B keeps only the part A covers; A goes.
//   Unisci     A and every B become one shape, where the B highest in the Sequenza was; the others go.
//   Escludi    the same, keeping the parts covered once.
// The result keeps B's id, thread, look, place in the order and group; a B left empty goes.
// Unisci and Escludi are off on satins and running stitches (the reason in the tooltip).
// One operation = one undo step. A gradient's (tartan's, blend's) layers are one shape.

import { useStore } from "../../store";
import { engine } from "../../engine/client";
import type { DesignObject, SatinParams, SplitGroup, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import { flatten } from "../../lib/geometry";
import { layerSetOf } from "../../lib/fillLayers";
import { pruneGroups } from "../../lib/layerRows";
import type { ShapeBooleanOpName } from "../core/registry";
import { t } from "../core/i18n";
import { editGroup, splitGroupOf, splitGroupState } from "./group";
import { satinOutline, satinSides } from "./outline";
import { groupIds, planSplit, type Line } from "./split";
import { lineInside } from "./edges";

export type ShapeOp = ShapeBooleanOpName;

/** Satins and running stitches: lines, not areas to join. */
const isLine = (o: DesignObject) => o.stitch.type === "satin" || o.stitch.type === "running";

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

/** A group's shape as a fill (a satin source: its outline). */
function sourceCover(g: SplitGroup, id: string): DesignObject | null {
  const src = g.source;
  if (src.stitch.type !== "satin") return { ...src, id };
  const ring = satinOutline(src);
  return ring ? { ...src, id, paths: [{ closed: true, nodes: ring.map((p) => ({ p })) }], stitch: { type: "fill" } as DesignObject["stitch"] } : null;
}

/** One object for a shape: a layer for a gradient; the union of the parts otherwise. */
async function shapeObject(doc: StitchDocument, unit: string[], bool: Bool, id: string): Promise<DesignObject | null> {
  // a «Dividi e dirigi» group: the shape it was made from
  const g = splitGroupOf(doc, unit[0]);
  if (g) return sourceCover(g, id);
  const objs = unit.map((x) => doc.objects.find((o) => o.id === x)!);
  const one = objs.filter((o, i) => !layerSetOf(o) || objs.findIndex((p) => layerSetOf(p) === layerSetOf(o)) === i);
  if (one.length === 1) return one[0];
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
function remadeGroup(doc: StitchDocument, g: SplitGroup, region: SubPath[], aRings: Vec2[][]): StitchDocument | null {
  const rings = ringsOf(region);
  const mid = (l: Line): Line => [
    [l[0][0] + (l[1][0] - l[0][0]) * 0.25, l[0][1] + (l[1][1] - l[0][1]) * 0.25],
    [l[0][0] + (l[1][0] - l[0][0]) * 0.75, l[0][1] + (l[1][1] - l[0][1]) * 0.75],
  ];
  const keep = (ls: Line[] | undefined) => (ls ?? []).filter((l) => lineInside(rings, mid(l), 0));
  // the new outline is fitted again (within 0.02 mm): a cut ending on the old one is brought to it along its line
  const cuts = keep(g.cuts).map((l) => toOutline(rings, l) ?? l);
  const stitch = g.source.stitch.type === "satin" ? ({ type: "fill" } as DesignObject["stitch"]) : g.source.stitch;
  const source: DesignObject = { ...g.source, paths: region, stitch };
  const end = (p: Vec2 | null) => (p && inside(aRings, p) ? null : p);
  const record: SplitGroup = { ...g, source, start: end(g.start), end: end(g.end) };
  const withRecord: StitchDocument = { ...doc, nova: { ...doc.nova!, splitGroups: (doc.nova?.splitGroups ?? []).map((x) => (x.id === g.id ? record : x)) } };
  const made = editGroup(withRecord, { group: g.id, cuts, rungs: keep(g.rungs), laps: keep(g.laps) });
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

/** What the operation does, or a message when it can't. */
export async function planShapeOp(doc: StitchDocument, selection: readonly string[], op: ShapeOp, bool: Bool = engineBool): Promise<ShapeOpPlan | string> {
  const off = shapeOpOff(doc, selection, op);
  if (off) return off;
  const index = new Map(doc.objects.map((o, i) => [o.id, i]));
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const [aUnit, ...bUnits] = unitsOf(doc, selection);
  const paths = new Map<string, SubPath[]>();
  const gone = new Set<string>();
  const select: string[] = [];
  const finish = (d: StitchDocument): ShapeOpPlan => {
    const objects = d.objects.filter((o) => !gone.has(o.id)).map((o) => (paths.has(o.id) ? { ...o, paths: paths.get(o.id)! } : o));
    const left = new Set(objects.map((o) => o.id));
    const groups = d.nova?.splitGroups;
    // a group gone whole goes with its record (never left broken)
    const nova = groups ? { ...d.nova!, splitGroups: groups.filter((g) => groupIds(g).some((id) => left.has(id))) } : d.nova;
    return { doc: pruneGroups({ ...d, objects, ...(nova ? { nova } : {}) }), select: select.filter((id) => left.has(id)) };
  };
  if (op === "unite" || op === "exclude") {
    const all: DesignObject[] = [];
    for (const [k, u] of [aUnit, ...bUnits].entries()) {
      const o = await shapeObject(doc, u, bool, `__forme${k}`);
      if (o) all.push(o);
    }
    const res = await bool(doc, all, op);
    if (!res.length) return t("m.forme.empty");
    const target = [...bUnits].sort((x, y) => index.get(x[0])! - index.get(y[0])!)[0];
    for (const id of target) paths.set(id, res);
    for (const u of [aUnit, ...bUnits]) if (u !== target) for (const id of u) gone.add(id);
    select.push(...target);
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
      const remade = remadeGroup(d, g, region, await ringsOfA());
      if (!remade) return t("m.forme.noColumn");
      d = remade;
      const g2 = splitGroupOf(d, (d.nova?.splitGroups ?? []).find((x) => x.id === g.id)!.pieceIds[0])!;
      select.push(...g2.pieceIds, ...g2.linkIds);
      continue;
    }
    if (first.stitch.type === "running") {
      const cut = clipLines(first.paths, await ringsOfA(), op === "intersect" ? "in" : "out");
      if (cut.length) {
        paths.set(first.id, cut);
        select.push(first.id);
      } else gone.add(first.id);
      continue;
    }
    if (first.stitch.type === "satin") {
      const sides = satinSides(first);
      const ring = satinOutline(first);
      if (!sides || !ring) return t("m.forme.noColumn");
      const cover: DesignObject = { ...first, id: "__formeB", paths: [{ closed: true, nodes: ring.map((p) => ({ p })) }], stitch: { type: "fill" } as DesignObject["stitch"] };
      const region = await bool(doc, [cover, a], op);
      if (!region.length) {
        gone.add(first.id);
        continue;
      }
      // the parts as a «Dividi e dirigi» group: the same rules as its cuts, the satin's own way as direction lines
      const filled: DesignObject = { ...first, paths: region, stitch: { type: "fill" } as DesignObject["stitch"] };
      const withFill = { ...d, objects: d.objects.map((o) => (o.id === first.id ? filled : o)) };
      const made = planSplit(withFill, { id: first.id, cuts: [], directions: satinRungs(sides, ringsOf(region)), laps: [], stitch: pieceSettings(first) });
      if (!made || made.blocked.length) return t("m.forme.noColumn");
      d = made.doc;
      const g = splitGroupOf(d, made.made[0]);
      select.push(...(g ? [...g.pieceIds, ...g.linkIds] : made.made));
      continue;
    }
    const res = await bool(doc, [b, a], op);
    if (res.length) {
      for (const id of u) paths.set(id, res);
      select.push(...u);
    } else u.forEach((id) => gone.add(id));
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
  const plan = await planShapeOp(doc, s.selection, op, bool);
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
