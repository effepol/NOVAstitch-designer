// The limits of the stitch values (module 0, the human decision-maker, 05/12): one table, read by Filum's stitch
// panel (components/Dock.tsx, StitchOptions) and by module p's assistant bridge. Values are in the
// design's own units (mm, degrees, a 0–1 ratio, a percent, a count); where the panel shows a ratio as a
// percent, `panel` is the factor (100). A field the panel leaves without a maximum (or minimum) has
// none here either. Changing a number here changes the panel: the test stitchLimits.test.ts holds the
// table to the panel's values of 05/12.

import type { StitchParams } from "../../types";
import { t } from "./i18n";

export type StitchKind = StitchParams["type"];
export type LimitUnit = "mm" | "deg" | "ratio" | "percent" | "count";

export interface StitchLimit {
  min?: number;
  max?: number;
  /** The panel's step, in the panel's own numbers. */
  step: number;
  unit: LimitUnit;
  /** The panel shows value × panel (a ratio as a percent). */
  panel?: number;
  /** Whole numbers only; "even"/"odd": every other one. */
  whole?: "int" | "even" | "odd";
}

type Entry = StitchLimit | ((st: Record<string, unknown>) => StitchLimit);

const mm = (min: number | undefined, max: number | undefined, step: number): StitchLimit => ({ ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}), step, unit: "mm" });
const pct = (min: number, max: number, step: number): StitchLimit => ({ min: min / 100, max: max / 100, step, unit: "ratio", panel: 100 });
const count = (min: number, max: number, step: number, whole: StitchLimit["whole"] = "int"): StitchLimit => ({ min, max, step, unit: "count", whole });

const TABLE: Partial<Record<StitchKind, Record<string, Entry>>> = {
  fill: {
    // a tile is scaled in percent of its 2.5 mm (25–400 %), a pattern in mm (1–10)
    meanderScale: (st) => (st.meanderTile ? { min: 0.625, max: 10, step: 5, unit: "mm", panel: 40 } : mm(1, 10, 0.1)),
    meanderAspect: pct(25, 400, 5),
    smoothness: { min: 0, max: 1, step: 0.05, unit: "ratio" },
    meanderZigzag: mm(0.2, 6, 0.1),
    meanderZigzagWidth: mm(0.3, 10, 0.25),
    angle: { min: -90, max: 90, step: 1, unit: "deg" },
    curve: pct(0, 100, 5),
    rowSpacing: (st) => mm(0.15, st.method === "hilbert" || st.method === "stipple" ? 4 : 1.2, 0.01),
    maxStitchLength: mm(1, 7, 0.1),
    randomLength: { min: 1, max: 90, step: 5, unit: "percent" },
    travelLength: mm(1, 6, 0.5),
    gapFillRows: count(0, 10, 2, "even"),
    crossThreads: count(1, 5, 2, "odd"),
    repeats: count(1, 5, 1),
    beanRepeats: count(0, 6, 2),
    carveSize: mm(1, 40, 0.5),
    crossSize: mm(1, 8, 0.1),
    crossSizeY: mm(0.8, 12, 0.1),
    crossCoverage: pct(10, 100, 5),
    crossMaxLength: mm(0, 20, 0.5),
    staggers: count(1, 12, 1),
    endRowSpacing: mm(0, undefined, 0.05),
    pullComp: mm(undefined, undefined, 0.05),
    pullCompPct: pct(0, 30, 1),
    "center.0": { min: 0, max: 1, step: 0.05, unit: "ratio" },
    "center.1": { min: 0, max: 1, step: 0.05, unit: "ratio" },
    underlayStitchLength: mm(1, 6, 0.5),
    underlayAngle: { step: 15, unit: "deg" },
    underlaySpacing: mm(0.3, undefined, 0.1),
    underlayInset: mm(0, undefined, 0.1),
  },
  satin: {
    width: mm(0.5, 12, 0.1),
    spacing: mm(0.2, 2, 0.01),
    pullComp: mm(undefined, undefined, 0.05),
    pullCompPct: { step: 5, unit: "percent" },
    maxStitchLength: mm(0, undefined, 0.5),
    shortStitchInset: pct(0, 90, 5),
    shortStitchDistance: mm(0, 2, 0.05),
    pushComp: mm(0, 3, 0.1),
    splitJitter: pct(0, 100, 5),
    // up to the longest stitch: that one (or more) means «no split minimum» (0)
    splitMinLength: (st) => mm(0.5, typeof st.maxStitchLength === "number" ? st.maxStitchLength : undefined, 0.5),
    randomWider: pct(0, 50, 5),
    randomNarrower: pct(0, 50, 5),
    randomSpacing: pct(0, 100, 5),
    centerWalkRepeats: count(2, 8, 2, "even"),
    centerWalkPosition: pct(0, 100, 5),
    underlayStitchLength: mm(1, 6, 0.5),
    contourInset: mm(0, undefined, 0.1),
    contourInsetPct: pct(0, 45, 5),
    zigzagUnderlaySpacing: mm(0.5, undefined, 0.25),
    zigzagUnderlayInset: mm(0, undefined, 0.1),
    zigzagInsetPct: pct(0, 45, 5),
    zigzagUnderlayMaxStitch: mm(0, 10, 0.5),
  },
  running: {
    "zigzag.width": mm(0.5, 8, 0.1),
    "zigzag.spacing": mm(0.2, 4, 0.05),
    "zigzag.angle": { min: -89, max: 89, step: 1, unit: "deg" },
    "zigzag.pullComp": mm(-1, 2, 0.05),
    repeats: count(1, 9, 1),
    length: mm(0.5, 6, 0.1),
    tolerance: mm(0.01, undefined, 0.05),
    beanRepeats: count(0, 8, 2),
    randomLength: { min: 1, max: 90, step: 5, unit: "percent" },
    "stem.width": mm(0.2, 3, 0.1),
    "motif.size": mm(1.5, 15, 0.5),
  },
  applique: {
    placementLength: mm(1, 4, 0.1),
    tackdownInset: mm(0, 3, 0.05),
    tackdownWidth: mm(0.5, 4, 0.1),
    tackdownSpacing: mm(0.4, 4, 0.1),
    coverWidth: mm(1, 8, 0.1),
    coverSpacing: mm(0.2, 2.5, 0.05),
    coverOffset: mm(-2, 2, 0.05),
    pullComp: mm(undefined, undefined, 0.05),
  },
  manual: {
    maxLength: mm(0, 12, 0.5),
  },
};

/** The limit of a stitch value ("zigzag.width" for a nested one, "center.0" for an array's), or undefined. */
export function stitchLimit(type: StitchKind, field: string, stitch: object = {}): StitchLimit | undefined {
  const e = TABLE[type]?.[field];
  return typeof e === "function" ? e(stitch as Record<string, unknown>) : e;
}

/** The fields of a stitch type that have a limit. */
export const stitchLimitFields = (type: StitchKind): string[] => Object.keys(TABLE[type] ?? {});

/** The panel's range for a field, in the panel's own numbers (a ratio as a percent): spread on Num and Slider. */
export function panelRange(type: StitchKind, field: string, stitch: object = {}): { min: number; max: number; step: number } {
  const l = stitchLimit(type, field, stitch);
  if (!l) throw new Error(`No limit for ${type}.${field}`);
  const k = l.panel ?? 1;
  // a missing bound stays missing on the field (Num leaves it open)
  return { min: l.min === undefined ? (undefined as unknown as number) : round(l.min * k), max: l.max === undefined ? (undefined as unknown as number) : round(l.max * k), step: l.step };
}

const round = (v: number) => Math.round(v * 1e9) / 1e9;

export type LimitErrorCode = "not_a_number" | "out_of_range" | "not_whole";
export type LimitCheck = { ok: true } | { ok: false; code: LimitErrorCode; field: string; reason: string };

const UNIT: Record<LimitUnit, string> = { mm: " mm", deg: "°", ratio: "", percent: " %", count: "" };
const show = (v: number, u: LimitUnit) => `${round(v)}${UNIT[u]}`;

/** One value against its limit; a field without a limit passes. */
export function checkStitchValue(type: StitchKind, field: string, value: unknown, stitch: object = {}): LimitCheck {
  const l = stitchLimit(type, field, stitch);
  if (!l) return { ok: true };
  const fail = (code: LimitErrorCode, key: string, vars: Record<string, string>): LimitCheck => ({ ok: false, code, field, reason: t(key, { field, ...vars }) });
  if (typeof value !== "number" || !Number.isFinite(value)) return fail("not_a_number", "core.limits.not_a_number", { value: String(value) });
  if (l.min !== undefined && value < l.min - 1e-9) return fail("out_of_range", "core.limits.too_small", { value: show(value, l.unit), min: show(l.min, l.unit) });
  if (l.max !== undefined && value > l.max + 1e-9) return fail("out_of_range", "core.limits.too_big", { value: show(value, l.unit), max: show(l.max, l.unit) });
  if (l.whole && !Number.isInteger(value)) return fail("not_whole", "core.limits.whole", { value: show(value, l.unit) });
  if (l.whole === "even" && value % 2 !== 0) return fail("not_whole", "core.limits.even", { value: show(value, l.unit) });
  if (l.whole === "odd" && value % 2 !== 1) return fail("not_whole", "core.limits.odd", { value: show(value, l.unit) });
  return { ok: true };
}

/**
 * A stitch change (as updateStitch takes it) against the limits of the stitch it applies to; the first
 * value out of its limits is the answer. A change of type is checked against the new type. Nested values
 * (zigzag, stem, motif) and the fill's centre are checked field by field; values without a limit pass.
 */
export function checkStitchPatch(stitch: StitchParams, patch: Record<string, unknown>): LimitCheck {
  const type = (typeof patch.type === "string" ? patch.type : stitch.type) as StitchKind;
  const next = { ...(stitch as object), ...patch } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (k === "type") continue;
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) {
        const r = checkStitchValue(type, `${k}.${i}`, v[i], next);
        if (!r.ok) return r;
      }
    } else if (v && typeof v === "object") {
      for (const [kk, vv] of Object.entries(v)) {
        const r = checkStitchValue(type, `${k}.${kk}`, vv, next);
        if (!r.ok) return r;
      }
    } else {
      const r = checkStitchValue(type, k, v, next);
      if (!r.ok) return r;
    }
  }
  return { ok: true };
}
