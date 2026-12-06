// Module p, phase 2, underlay: the «Sottopunti» switches of the Stitch panel through module 0's named
// command 0.stitch.set (limits of stitchLimits.ts), one Undo step. auto: chosen by the shape's size and the
// fabric; off: none; on: fills get their underlay rows, with the edge run and the cross as given (the
// engine, stitches/underlay.rs: without the rows there is no edge nor cross); satin the kinds given
// (centre walk, contour, zig-zag). Only fills and satin, all of one kind; a running stitch has none.

import { useStore } from "../../../store";
import type { DesignObject, Fabric, StitchParams } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import "../texts";

type Args = Record<string, unknown>;
type Kind = "fill" | "satin";

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

const kindOf = (st: StitchParams): Kind | null => (st.type === "fill" || st.type === "satin" ? st.type : null);

/**
 * The fabrics that add a fill's underlay even when it is off, on purpose (the engine's FabricProfile
 * force_underlay, crates/core/src/model.rs; stitches/underlay.rs). Satin is not touched by it.
 * underlay.test.ts checks this list against model.rs.
 */
export const FABRICS_ADDING_UNDERLAY: readonly Fabric[] = ["knit", "towel", "cap", "fleece", "pique"];
const fabricAdds = () => FABRICS_ADDING_UNDERLAY.includes(useStore.getState().doc.fabric);

/** What read_design says of an object's underlay; null when its stitch has none. */
export function underlayOf(st: StitchParams): Record<string, unknown> | null {
  if (st.type === "fill") {
    const mode = st.underlayAuto ? "auto" : st.underlay ? "on" : "off";
    const out: Record<string, unknown> = { mode, edge: !!st.underlayEdge, cross: !!st.underlayCross, angle: st.underlayAngle, spacing: st.underlaySpacing, inset: st.underlayInset, stitch_length: st.underlayStitchLength };
    return mode === "off" && fabricAdds() ? { ...out, fabric_adds: true, note: t("p.tool.underlay_fabric_adds") } : out;
  }
  if (st.type === "satin") {
    const any = st.centerWalk || st.contourUnderlay || st.zigzagUnderlay;
    return { mode: st.underlayAuto ? "auto" : any ? "on" : "off", center_walk: !!st.centerWalk, contour: !!st.contourUnderlay, zigzag: !!st.zigzagUnderlay };
  }
  return null;
}

/** The switches of each kind: the tool's name → the stitch's field. */
const SWITCHES: Record<Kind, Record<string, string>> = {
  fill: { edge: "underlayEdge", cross: "underlayCross" },
  satin: { center_walk: "centerWalk", contour: "contourUnderlay", zigzag: "zigzagUnderlay" },
};
/** Tatami's numbers: the tool's name → the stitch's field (mm, degrees). */
const NUMBERS: Record<string, string> = { angle: "underlayAngle", spacing: "underlaySpacing", inset: "underlayInset", stitch_length: "underlayStitchLength" };

function targets(a: Args): DesignObject[] {
  const doc = useStore.getState().doc;
  let ids: string[];
  if (Array.isArray(a.ids) && a.ids.length) ids = a.ids as string[];
  else {
    ids = useStore.getState().selection;
    if (!ids.length) refuse("no_objects", "p.tool.no_objects", {}, "ids");
  }
  return ids.map((id) => {
    const o = doc.objects.find((x) => x.id === id);
    if (!o) refuse("not_found", "p.tool.not_found", { id }, "ids");
    if (o!.locked) refuse("locked", "p.tool.locked", { name: o!.name }, "ids");
    return o!;
  });
}

export function setUnderlay(a: Args): Record<string, unknown> {
  const objs = targets(a);
  const none = objs.find((o) => !kindOf(o.stitch));
  if (none) refuse("no_underlay", "p.tool.underlay_none", { name: none.name }, "ids");
  const kind = kindOf(objs[0].stitch)!;
  if (objs.some((o) => o.stitch.type !== kind)) refuse("mixed_kinds", "p.tool.underlay_mixed", {}, "ids");
  const other = kind === "fill" ? "satin" : "fill";
  for (const name of [...Object.keys(SWITCHES[other]), ...(kind === "satin" ? Object.keys(NUMBERS) : [])])
    if (a[name] !== undefined) refuse("wrong_kind", kind === "fill" ? "p.tool.underlay_satin_only" : "p.tool.underlay_fill_only", { field: name }, name);

  const mode = a.mode as "auto" | "off" | "on";
  const patch: Record<string, unknown> = { underlayAuto: mode === "auto" };
  const given = Object.keys(SWITCHES[kind]).filter((k) => a[k] !== undefined);
  const extra = [...given, ...Object.keys(NUMBERS).filter((k) => a[k] !== undefined)];
  if (mode !== "on" && extra.length) refuse("bad_argument", "p.tool.underlay_only_on", { field: extra[0] }, extra[0]);
  if (mode === "off") {
    if (kind === "fill") patch.underlay = false;
    else for (const f of Object.values(SWITCHES.satin)) patch[f] = false;
  }
  if (mode === "on") {
    for (const k of given) patch[SWITCHES[kind][k]] = a[k] === true;
    for (const [k, f] of Object.entries(NUMBERS)) if (a[k] !== undefined) patch[f] = a[k];
    if (kind === "fill") patch.underlay = true;
    else {
      // satin «on» with nothing on: the panel's own (centre walk)
      const on = (o: DesignObject) => Object.values(SWITCHES.satin).some((f) => (f in patch ? patch[f] : (o.stitch as unknown as Args)[f]) === true);
      if (!objs.every(on)) {
        if (given.length && !given.some((k) => a[k] === true)) refuse("bad_argument", "p.tool.underlay_on_nothing", {}, "mode");
        patch.centerWalk = true;
      }
    }
  }
  const before = useStore.getState().doc;
  // 0.stitch.set always makes a new design: nothing to change, no step
  const differs = objs.some((o) => Object.entries(patch).some(([k, v]) => ((o.stitch as unknown as Args)[k] ?? false) !== v));
  if (differs) runCommand("0.stitch.set", { ids: objs.map((o) => o.id), patch });
  const doc = useStore.getState().doc;
  return {
    changed: doc !== before,
    objects: objs.map((o) => {
      const now = doc.objects.find((x) => x.id === o.id)!;
      return { id: now.id, name: now.name, underlay: underlayOf(now.stitch) };
    }),
    ...state(),
  };
}
