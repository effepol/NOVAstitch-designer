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
import { boxOf } from "./design";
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
  return objs.map((o) => ({ id: o.id, name: o.name, box: boxOf(o) }));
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
  const b = objectBounds(o);
  const hoop = s.doc.hoop;
  const inside = !b || (b.x >= 0 && b.y >= 0 && b.x + b.w <= hoop.width && b.y + b.h <= hoop.height);
  return { id, name: o.name, stitch: o.stitch.type, box: boxOf(o), inside_hoop: inside, ...state() };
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
  return { objects: described(ids), ...state() };
}

/** The narrowest a closed shape may be for a satin along its contour (Signor Poletti, 05/12): under it the
 *  shape wants a satin column that fills it, which comes in phase 3 (module m). */
export const SATIN_CONTOUR_MIN_MM = 6;

export function setStitch(a: Args): Record<string, unknown> {
  const ids = targets(a);
  if ((a.style === undefined) === (a.values === undefined)) refuse("bad_argument", "p.tool.style_or_values", {}, "style");
  if (a.style !== undefined) {
    if (a.style === "satin") {
      for (const o of useStore.getState().doc.objects.filter((x) => ids.includes(x.id))) {
        const b = objectBounds(o);
        if (hasClosedPath(o) && b && Math.min(b.w, b.h) < SATIN_CONTOUR_MIN_MM)
          refuse("not_yet", "p.tool.satin_column_later", { name: o.name, mm: String(Math.round(Math.min(b.w, b.h) * 10) / 10).replace(".", t("p.decimal")), min: SATIN_CONTOUR_MIN_MM }, "style");
      }
    }
    run("0.stitch.style", { ids, style: a.style });
  } else {
    checkValueNames(ids, a.values as Args);
    run("0.stitch.set", { ids, patch: a.values });
  }
  const objs = useStore.getState().doc.objects.filter((o) => ids.includes(o.id));
  return { objects: objs.map((o) => ({ id: o.id, name: o.name, stitch: o.stitch.type, values: o.stitch })), ...state() };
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
