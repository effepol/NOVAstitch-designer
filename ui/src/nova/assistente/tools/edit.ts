// Module p, the tools that change the design (phase 1, P5a): each one is one named command of module 0
// (nova/core/filumCommands.ts) through runCommand, so one undo step, the same change as the panel or the
// tool it stands for. The objects are those named in `ids`, else the selection. A request that cannot be
// done is refused with its reason (CommandError) and the design does not change.

import { useStore } from "../../../store";
import { objectBounds, uid } from "../../../lib/geometry";
import { hasClosedPath } from "../../../components/StitchPanel";
import { CommandError, runCommand } from "../../core/commands";
import { newDesignByCommand } from "../../core/newDesignCommand";
import { t } from "../../core/i18n";
import { stitchLimit, type StitchKind } from "../../core/stitchLimits";
import type { Vec2 } from "../../../types";
import { boxOf, insideHoop, offHoop } from "./design";
import { asFillDoc, planSplit } from "../../satin-tools/split";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

/** The objects named, else the selection; none at all is refused. */
function targets(a: Args): string[] {
  if (Array.isArray(a.ids) && a.ids.length) return a.ids as string[];
  const sel = useStore.getState().selection;
  if (!sel.length) refuse("no_objects", "p.tool.no_objects", {}, "ids");
  return sel;
}

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** Did the step change the design? (a command that changes nothing leaves no step) */
function run(id: string, params: unknown): boolean {
  const before = useStore.getState().doc;
  runCommand(id, params);
  return useStore.getState().doc !== before;
}

function described(ids: string[]) {
  const objs = useStore.getState().doc.objects.filter((o) => ids.includes(o.id));
  return objs.map((o) => ({ id: o.id, name: o.name, box: boxOf(o), inside_hoop: insideHoop(o) }));
}

// ---------------------------------------------------------------------------

export function addShape(a: Args): Record<string, unknown> {
  const p: Args = { ...a };
  if (p.center !== undefined) {
    if (p.x !== undefined || p.y !== undefined) refuse("bad_argument", "p.tool.center_or_corner", {}, "center");
    if (p.kind === "path") refuse("bad_argument", "p.tool.center_not_path", {}, "center");
    const [cx, cy] = p.center as Vec2;
    p.x = cx - (Number(p.w) || 0) / 2;
    p.y = cy - (Number(p.h) || 0) / 2;
    delete p.center;
  }
  const id = uid("o");
  run("0.shape.add", { ...p, id });
  useStore.setState({ selection: [id] });
  const s = useStore.getState();
  const o = s.doc.objects.find((x) => x.id === id)!;
  return { id, name: o.name, stitch: o.stitch.type, box: boxOf(o), inside_hoop: insideHoop(o, s.doc.hoop), ...state() };
}

export function transform(a: Args): Record<string, unknown> {
  const ids = targets(a);
  const p: Args = { ids };
  for (const k of ["move", "rotate", "mirror", "skew", "about"]) if (a[k] !== undefined) p[k] = a[k];
  if (a.scale_percent !== undefined) {
    const f = (a.scale_percent as number) / 100;
    const axis = a.scale_axis ?? "both";
    p.scale = [axis === "height" ? 1 : f, axis === "width" ? 1 : f];
  } else if (a.scale_axis !== undefined) refuse("bad_argument", "p.tool.axis_without_scale", {}, "scale_axis");
  run("0.transform", p);
  // off the hoop after it: said, so the model proposes to centre or reduce (battery of 07/12)
  return { objects: described(ids), design_inside_hoop: offHoop().length === 0, ...state() };
}

/** The narrowest a closed shape may be for a satin along its contour (the human decision-maker, 05/12): under it the
 *  shape becomes a satin column that fills it (phase 3), with module m's «Dividi e dirigi» and no cut. */
export const SATIN_CONTOUR_MIN_MM = 6;
/** Module m's command (satin-tools/commands.ts). */
const SPLIT_COMMAND = "m.split.apply";

const mm = (v: number) => String(Math.round(v * 10) / 10).replace(".", t("p.decimal"));
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The closed shapes among `ids` narrower than SATIN_CONTOUR_MIN_MM: they want a satin column. */
function narrowShapes(ids: string[]) {
  return useStore.getState().doc.objects.filter((o) => {
    if (!ids.includes(o.id) || !hasClosedPath(o)) return false;
    const b = objectBounds(o);
    return !!b && Math.min(b.w, b.h) < SATIN_CONTOUR_MIN_MM;
  });
}

/**
 * A narrow closed shape becomes a satin column that fills it: module m's «Dividi e dirigi» with no cut,
 * one Undo step. Tried first without sewing (planSplit): a piece that is no column (a «t») is refused with
 * the cut module m suggests, the design as it was. A shape with another stitch is split as if it had the
 * fill (module m's asFill, #302), still one Undo step (Architetto 07/12, way b).
 */
function satinColumn(id: string): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const o = doc.objects.find((x) => x.id === id)!;
  const min = mm(Math.min(objectBounds(o)!.w, objectBounds(o)!.h));
  if (o.locked) refuse("locked", "p.tool.locked", { name: o.name }, "ids");
  if (o.text) refuse("not_yet", "p.tool.satin_column_text", { name: o.name }, "ids");
  const asFill = o.stitch.type !== "fill";
  if (asFill && !asFillDoc(doc, id)) refuse("no_column", "p.tool.satin_column_none", { name: o.name }, "ids");
  const p = { id, cuts: [], directions: [], start: null, end: null, ...(asFill ? { asFill: true } : {}) };
  const plan = planSplit(doc, p);
  if (!plan) refuse("no_column", "p.tool.satin_column_none", { name: o.name }, "ids");
  if (plan!.blocked.length) {
    const cuts = plan!.blocked.map((b) => b.cut).filter((c): c is NonNullable<typeof c> => !!c);
    const err = new CommandError(
      "not_a_column",
      t(cuts.length ? "p.tool.satin_column_blocked_cut" : "p.tool.satin_column_blocked", {
        name: o.name,
        cuts: cuts.map((c) => `[[${r2(c[0][0])}, ${r2(c[0][1])}], [${r2(c[1][0])}, ${r2(c[1][1])}]]`).join("; "),
      }),
      "style",
    );
    throw err;
  }
  if (!plan!.made.length) refuse("no_column", "p.tool.satin_column_none", { name: o.name }, "ids");
  const before = new Set(doc.objects.map((x) => x.id));
  runCommand(SPLIT_COMMAND, p);
  const now = useStore.getState().doc;
  if (now === doc) refuse("no_column", "p.tool.satin_column_none", { name: o.name }, "ids");
  const made = now.objects.filter((x) => !before.has(x.id));
  useStore.setState({ selection: made.map((x) => x.id), nodeSel: [] });
  return {
    made: "satin_column",
    from: { id: o.id, name: o.name, stitch: o.stitch.type, width_mm: Number(min.replace(t("p.decimal"), ".")) },
    objects: made.map((x) => ({ id: x.id, name: x.name, stitch: x.stitch.type, box: boxOf(x) })),
    overlap_mm: plan!.overlap,
    ...state(),
  };
}

export function setStitch(a: Args): Record<string, unknown> {
  const ids = targets(a);
  if ((a.style === undefined) === (a.values === undefined)) refuse("bad_argument", "p.tool.style_or_values", {}, "style");
  if (a.style !== undefined) {
    if (a.style === "satin") {
      const narrow = narrowShapes(ids);
      if (narrow.length) {
        // one column per call: each is its own Undo step
        if (ids.length > 1) refuse("one_at_a_time", "p.tool.satin_column_one", { name: narrow[0].name, min: SATIN_CONTOUR_MIN_MM }, "ids");
        return satinColumn(ids[0]);
      }
    }
    run("0.stitch.style", { ids, style: a.style });
  } else {
    checkValueNames(ids, a.values as Args);
    run("0.stitch.set", { ids, patch: a.values });
  }
  const objs = useStore.getState().doc.objects.filter((o) => ids.includes(o.id));
  const contour = a.style === "satin" && objs.some((o) => hasClosedPath(o));
  return { ...(contour ? { made: "satin_contour" } : {}), objects: objs.map((o) => ({ id: o.id, name: o.name, stitch: o.stitch.type, values: o.stitch })), ...state() };
}

/** A value the stitch does not have (a misspelt name) or of another kind is refused: the limits table
 *  checks only the values it has limits for, and would let an unknown name be written. */
function checkValueNames(ids: string[], values: Args): void {
  for (const o of useStore.getState().doc.objects.filter((x) => ids.includes(x.id))) {
    const st = o.stitch as unknown as Args;
    for (const [k, v] of Object.entries(values)) {
      const known = k in st || !!stitchLimit(o.stitch.type as StitchKind, k, o.stitch);
      if (!known) refuse("bad_argument", "p.tool.unknown_value", { field: k, name: o.name }, `values.${k}`);
      const cur = st[k];
      if (cur !== undefined && cur !== null && v !== null && typeof cur !== typeof v) refuse("bad_argument", "p.tool.value_kind", { field: k, kind: t(`p.type.${Array.isArray(cur) ? "array" : typeof cur}`) }, `values.${k}`);
    }
  }
}

export function undo(): Record<string, unknown> {
  const s = useStore.getState();
  if (!s.past.length) refuse("nothing_to_undo", "p.tool.nothing_to_undo");
  s.undo();
  return state();
}

export function redo(): Record<string, unknown> {
  const s = useStore.getState();
  if (!s.future.length) refuse("nothing_to_redo", "p.tool.nothing_to_redo");
  s.redo();
  return state();
}

/** confirm: the program's usual question when there are unsaved changes (the tests give their own). */
export function newDesign(confirm?: () => boolean): Record<string, unknown> {
  if (!newDesignByCommand(confirm)) refuse("kept", "p.tool.design_kept");
  return state();
}
