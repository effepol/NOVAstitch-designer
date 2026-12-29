// Module m, B39–B40 (rev 2461–2462): the work of «Dividi e dirigi»'s Enter, as the worker does it. The worker has its
// own copy of the program's modules, without what the app sets at start: the fabric presets, the new objects' values
// (the fabric's, the modules'), the calibration (in the app's storage), the language. They come in the message
// (splitContext, taken on the main thread at Enter) and the worker puts them in place before the plan
// (applySplitContext): the plan is the same, byte for byte, as on the main thread.

import type { DesignObject, FillParams, SatinParams, SplitGroup, StitchDocument } from "../../types";
import type { FabricPreset } from "../presets/preset";
import { presetList, setPresetList } from "../presets/registry";
import { defaultFill, defaultRunning, defaultSatin, setFabricDefaults } from "../../lib/geometry";
import { calibratedDefaults } from "../../lib/calibration";
import { getLanguage, setLanguage, type Language } from "../core/i18n";
import { changeOver, groupPlan, splitGroupState, type GroupChange } from "./group";
import { noteSplitMemory, planSplit, setSplitCalibration, type SplitMemory, type SplitParams, type SplitPlan } from "./split";

export interface SplitContext {
  lang: Language;
  presets: FabricPreset[];
  /** The new objects' values as the app gives them now (Filum's, the fabric's, the modules'). */
  defaults: { satin: SatinParams; fill: FillParams; running: ReturnType<typeof defaultRunning> };
  /** The calibration of the design's fabric. */
  calibrated: { satin?: Partial<SatinParams>; fill?: Partial<FillParams> };
}

/** What the worker gets: the design at Enter, the lines, the context. */
export interface SplitJob {
  doc: StitchDocument;
  params: SplitParams;
  ctx: SplitContext;
  /** NOVAstitch (module m, B64): a made group's lines changed (m.split.edit): the group made again with `params`' lines.
   *  B83: with `change`, its start and end or its overlap (m.split.setEnds, m.split.setOverlap), its own lines kept. */
  edit?: { group: string; change?: GroupChange };
}

/**
 * What the plan changed in the design at Enter, found in the worker by reference (what it did not touch is the same
 * object there): only that travels back, and the main thread puts it on the design as it is then (splitRun.ts).
 */
export interface SplitPatch {
  /** The plan's objects in order: the id of one kept as it was, the object itself when new or changed. */
  objects: (string | DesignObject)[];
  /** The design's other fields the plan changed (not objects, not nova). */
  fields: Record<string, unknown>;
  /** nova's fields the plan changed, splitGroups apart. */
  nova: Record<string, unknown>;
  /** The plan's split groups in order, as objects; null: the list not changed. */
  groups: (string | SplitGroup)[] | null;
}

/** What it gives back: nothing to split, a piece that is no column (nothing made), or the plan (its design as a patch). */
export type SplitAnswer = ({ kind: "nothing" } | { kind: "blocked"; allCut?: boolean } | { kind: "made"; patch: SplitPatch; info: Omit<SplitPlan, "doc"> }) & {
  /** The parts the plan used, for the main thread's memory (what comes after Enter there finds them). */
  memory?: SplitMemory;
};

/** `after`'s changes from `before`. */
export function patchOf(before: StitchDocument, after: StitchDocument): SplitPatch {
  const was = new Map(before.objects.map((o) => [o.id, o]));
  const objects = after.objects.map((o) => (was.get(o.id) === o ? o.id : o));
  const fields: Record<string, unknown> = {};
  const b = before as unknown as Record<string, unknown>, a = after as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) if (k !== "objects" && k !== "nova" && a[k] !== b[k]) fields[k] = a[k];
  const nova: Record<string, unknown> = {};
  let groups: SplitPatch["groups"] = null;
  if (after.nova !== before.nova) {
    const bn = (before.nova ?? {}) as Record<string, unknown>, an = (after.nova ?? {}) as Record<string, unknown>;
    for (const k of new Set([...Object.keys(bn), ...Object.keys(an)])) if (k !== "splitGroups" && an[k] !== bn[k]) nova[k] = an[k];
    if (an.splitGroups !== bn.splitGroups) {
      const old = new Map((before.nova?.splitGroups ?? []).map((g) => [g.id, g]));
      groups = (after.nova?.splitGroups ?? []).map((g) => (old.get(g.id) === g ? g.id : g));
    }
  }
  return { objects, fields, nova, groups };
}

/** On the main thread, at Enter. */
export function splitContext(doc: StitchDocument): SplitContext {
  return {
    lang: getLanguage(),
    presets: presetList(),
    defaults: { satin: defaultSatin(), fill: defaultFill(), running: defaultRunning() },
    calibrated: calibratedDefaults(doc.fabric),
  };
}

/** In the worker, before the plan (never on the main thread: it would freeze the app's own values). */
export function applySplitContext(ctx: SplitContext): void {
  setLanguage(ctx.lang);
  setPresetList(ctx.presets);
  setFabricDefaults(() => ctx.defaults);
  setSplitCalibration(ctx.calibrated);
}

/** m.split.edit's plan, as editGroup makes it (null: the group gone, or changed by hand: the main thread unlinks it).
 *  B83: of a start and end, or an overlap, as setGroupEnds and setGroupOverlap make it. */
/** B127: the letter cell's «keep the jumps», told by the main thread (the worker has no Font Creator). */
const keep = (p: SplitParams) => (p.keepJumps !== undefined ? { keepJumps: p.keepJumps } : {});

function editPlan(doc: StitchDocument, edit: NonNullable<SplitJob["edit"]>, p: SplitParams): SplitPlan | null {
  const g = doc.nova?.splitGroups?.find((x) => x.id === edit.group);
  if (!g || splitGroupState(doc, g).state !== "ok") return null;
  if (edit.change) {
    const over = changeOver(edit.change);
    return over ? groupPlan(doc, g, { ...over, ...keep(p) }) : null;
  }
  return groupPlan(doc, g, { cuts: p.cuts, rungs: p.directions, ...(p.laps ? { laps: p.laps } : {}), ...keep(p) });
}

/** The plan of Enter, as today's (planSplit on the design at Enter); of a group's new lines, as m.split.edit's. */
export function answerOf(job: SplitJob): SplitAnswer {
  const stop = noteSplitMemory();
  const plan = job.edit ? editPlan(job.doc, job.edit, job.params) : planSplit(job.doc, job.params);
  const memory = stop();
  if (!plan) return { kind: "nothing" };
  // a piece that is no column: the lines come back and the preview works out the red pieces again, from the memory
  // (B126: whether every red piece has a cut offered, for the message)
  if (plan.blocked.length) return { kind: "blocked", allCut: plan.blocked.every((b) => !!b.cut), memory };
  const { doc, ...info } = plan;
  return { kind: "made", patch: patchOf(job.doc, doc), info, memory };
}
