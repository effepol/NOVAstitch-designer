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
import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { layerSetOf } from "../../lib/fillLayers";
import { pruneGroups } from "../../lib/layerRows";
import type { ShapeBooleanOpName } from "../core/registry";
import { t } from "../core/i18n";
import { splitGroupOf } from "./group";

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

/** One object for a shape: a layer for a gradient; the union of the parts otherwise. */
async function shapeObject(doc: StitchDocument, unit: string[], bool: Bool, id: string): Promise<DesignObject | null> {
  const objs = unit.map((x) => doc.objects.find((o) => o.id === x)!);
  const one = objs.filter((o, i) => !layerSetOf(o) || objs.findIndex((p) => layerSetOf(p) === layerSetOf(o)) === i);
  if (one.length === 1) return one[0];
  const paths = await bool(doc, one, "unite");
  return paths.length ? { ...one[0], id, paths, stitch: { ...(one[0].stitch.type === "fill" ? one[0].stitch : { type: "fill" }) } as DesignObject["stitch"] } : null;
}

export interface ShapeOpPlan {
  /** New paths, by id. */
  paths: Map<string, SubPath[]>;
  /** Objects that go. */
  gone: Set<string>;
  /** The selection afterwards. */
  select: string[];
}

/** What the operation does, or a message when it can't. */
export async function planShapeOp(doc: StitchDocument, selection: readonly string[], op: ShapeOp, bool: Bool = engineBool): Promise<ShapeOpPlan | string> {
  const off = shapeOpOff(doc, selection, op);
  if (off) return off;
  const index = new Map(doc.objects.map((o, i) => [o.id, i]));
  const [aUnit, ...bUnits] = unitsOf(doc, selection);
  const plan: ShapeOpPlan = { paths: new Map(), gone: new Set(), select: [] };
  if (op === "unite" || op === "exclude") {
    const all: DesignObject[] = [];
    for (const [k, u] of [aUnit, ...bUnits].entries()) {
      const o = await shapeObject(doc, u, bool, `__forme${k}`);
      if (o) all.push(o);
    }
    const res = await bool(doc, all, op);
    if (!res.length) return t("m.forme.empty");
    const target = [...bUnits].sort((x, y) => index.get(x[0])! - index.get(y[0])!)[0];
    for (const id of target) plan.paths.set(id, res);
    for (const u of [aUnit, ...bUnits]) if (u !== target) for (const id of u) plan.gone.add(id);
    plan.select = [...target];
    return plan;
  }
  const a = await shapeObject(doc, aUnit, bool, "__formeA");
  if (!a) return t("m.forme.empty");
  for (const u of bUnits) {
    const b = await shapeObject(doc, u, bool, "__formeB");
    const res = b ? await bool(doc, [b, a], op) : [];
    if (res.length) {
      for (const id of u) plan.paths.set(id, res);
      plan.select.push(...u);
    } else for (const id of u) plan.gone.add(id);
  }
  if (!plan.select.length) return t("m.forme.empty");
  if (op === "intersect") for (const id of aUnit) plan.gone.add(id);
  return plan;
}

/** The plan on a document: B keep their place, the others go, Filum's lone groups dissolve. */
export function applyShapeOp(doc: StitchDocument, plan: ShapeOpPlan): StitchDocument {
  const objects = doc.objects.filter((o) => !plan.gone.has(o.id)).map((o) => (plan.paths.has(o.id) ? { ...o, paths: plan.paths.get(o.id)! } : o));
  return pruneGroups({ ...doc, objects });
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
  st.commit((d) => applyShapeOp(d, plan));
  st.select(plan.select);
  return true;
}
