// Module q, Varietà Creator: a variety's data seen as what a person edits, and
// back. What the engine does with it (crates/core/src/stitches/variety.rs):
// the lengths follow one another along every row and start again; what changes
// from a row to the next is the shift, a share of the whole sequence of
// lengths. Pure functions: no field is touched that the person did not change.

import { CARVE_SIZE, kindOf } from "../varieties/varieties";
import { VARIETY_FIELDS, VARIETY_LIMITS } from "../preset-files/check";
import type { Data, Preset } from "../preset-files/types";
import type { StitchParams } from "../../types";
import { GROOVE_NEAR, GROOVE_ROWS, LONG, NEW_LENGTH, NEW_LENGTH_RANGE, NEW_SHIFT_RANGE, NEW_SHIFTS, SHORT } from "./params";

export type Kind = "fill" | "satin";
/** Where the lengths, or the shifts, come from: the object as it is, a sequence, chance. */
export type Way = "object" | "sequence" | "random";
export type Range = [number, number];

export const kindOfData = (d: Data): Kind => (d.type === "satin" ? "satin" : "fill");
const G = (d: Data) => VARIETY_FIELDS[kindOfData(d)];
const without = (d: Data, ...keys: string[]): Data => Object.fromEntries(Object.entries(d).filter(([k]) => !keys.includes(k)));
/** No noise of the computations: 4 decimals. */
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

export const carveOf = (d: Data): string | null => (typeof d.carve === "string" ? d.carve : null);
/** The lengths in turn along a row; null: none here (the object's, or chance). One length of a tatami is its maxStitchLength. */
export function lengthsOf(d: Data): number[] | null {
  const v = d[G(d).lengths];
  if (Array.isArray(v)) return v as number[];
  return kindOfData(d) === "fill" && typeof d.maxStitchLength === "number" ? [d.maxStitchLength] : null;
}
export const shiftsOf = (d: Data): number[] | null => (d[G(d).offsets] as number[] | undefined) ?? null;
export const lengthRangeOf = (d: Data): Range | null => (d[G(d).lengthRange] as Range | undefined) ?? null;
export const shiftRangeOf = (d: Data): Range | null => (d[G(d).offsetRange] as Range | undefined) ?? null;
export const lengthWay = (d: Data): Way => (lengthRangeOf(d) ? "random" : lengthsOf(d) ? "sequence" : "object");
export const shiftWay = (d: Data): Way => (shiftRangeOf(d) ? "random" : shiftsOf(d) ? "sequence" : "object");

export function withLengths(d: Data, lengths: number[]): Data {
  const g = G(d);
  const rest = without(d, g.lengths, g.lengthRange, "maxStitchLength");
  const v = lengths.map(r4);
  return kindOfData(d) === "fill" && v.length === 1 ? { ...rest, maxStitchLength: v[0] } : { ...rest, [g.lengths]: v };
}
/** A shift is a share of the sequence: past the end it starts again. */
export const wrap = (s: number): number => {
  const w = r4(s - Math.floor(s));
  return w >= 1 ? 0 : w;
};
export function withShifts(d: Data, shifts: number[]): Data {
  const g = G(d);
  return { ...without(d, g.offsets, g.offsetRange), [g.offsets]: shifts.map(r4) };
}
export const withLengthRange = (d: Data, r: Range): Data => ({ ...without(d, G(d).lengths, G(d).lengthRange, "maxStitchLength"), [G(d).lengthRange]: r.map(r4) });
export const withShiftRange = (d: Data, r: Range): Data => ({ ...without(d, G(d).offsets, G(d).offsetRange), [G(d).offsetRange]: r.map(r4) });

export function withLengthWay(d: Data, way: Way): Data {
  if (way === lengthWay(d)) return d;
  const g = G(d);
  if (way === "sequence") return withLengths(d, [NEW_LENGTH]);
  if (way === "random") return withLengthRange(d, NEW_LENGTH_RANGE);
  return without(d, g.lengths, g.lengthRange, "maxStitchLength");
}
export function withShiftWay(d: Data, way: Way): Data {
  if (way === shiftWay(d)) return d;
  const g = G(d);
  if (way === "sequence") return withShifts(d, NEW_SHIFTS);
  if (way === "random") return withShiftRange(d, NEW_SHIFT_RANGE);
  return without(d, g.offsets, g.offsetRange);
}
/** A carving (tatami) takes the place of the rows; none: rows again. The stitch length it has stays. */
export function withCarve(d: Data, carve: string | null): Data {
  if (carve === carveOf(d)) return d;
  const length = typeof d.maxStitchLength === "number" ? { maxStitchLength: d.maxStitchLength } : {};
  if (carve === null) return withShifts({ type: "fill", ...length }, NEW_SHIFTS);
  return { type: "fill", ...length, carve, ...(typeof d.carveSize === "number" ? { carveSize: d.carveSize } : {}) };
}
/** null: the size the object has. */
export const withCarveSize = (d: Data, size: number | null): Data => (size === null ? without(d, "carveSize") : { ...d, carveSize: size });
export { CARVE_SIZE };

export const newData = (kind: Kind): Data => withShifts(withLengths({ type: kind }, [NEW_LENGTH]), NEW_SHIFTS);

// ---- the rows

/** The sequence of lengths the rows are drawn with: chance by its middle, the object's by `own`. */
export function drawnLengths(d: Data, own: number): number[] {
  const r = lengthRangeOf(d);
  return r ? [(r[0] + r[1]) / 2] : (lengthsOf(d) ?? [own]);
}
export const periodOf = (lengths: number[]): number => lengths.reduce((a, b) => a + b, 0);

/** The needle points of a row from 0 to `width` (mm), as the engine places them. */
export function rowPoints(lengths: number[], shift: number, width: number): number[] {
  const period = periodOf(lengths);
  if (!(period > 0)) return [];
  const out: number[] = [];
  let x = shift * period;
  x -= Math.ceil(x / period) * period;
  for (let i = 0; x <= width + 1e-9; i++) {
    if (x >= -1e-9) out.push(r4(x));
    x += lengths[i % lengths.length];
  }
  return out;
}

export type RowEdit = "add" | "duplicate" | "delete" | "up" | "down" | "mirror";
/** The rows after a button, and the row to be on. */
export function editRows(rows: number[], at: number, what: RowEdit): { rows: number[]; at: number } {
  const n = [...rows];
  const full = rows.length >= VARIETY_LIMITS.rows;
  switch (what) {
    case "add":
    case "duplicate":
      if (full) return { rows, at };
      n.splice(at + 1, 0, what === "add" ? wrap(rows[at] + 0.5) : rows[at]);
      return { rows: n, at: at + 1 };
    case "delete":
      if (rows.length < 2) return { rows, at };
      n.splice(at, 1);
      return { rows: n, at: Math.min(at, n.length - 1) };
    case "up":
    case "down": {
      const to = at + (what === "up" ? -1 : 1);
      if (to < 0 || to >= rows.length) return { rows, at };
      [n[at], n[to]] = [n[to], n[at]];
      return { rows: n, at: to };
    }
    case "mirror": {
      // there and back, without sewing the two ends twice
      const back = rows.slice(1, -1).reverse();
      return !back.length || rows.length + back.length > VARIETY_LIMITS.rows ? { rows, at } : { rows: [...rows, ...back], at };
    }
  }
}

// ---- what to say before saving

export type Warning = { code: "short" | "long"; mm: number } | { code: "groove"; rows: number };

/** The longest run of neighbouring rows (the sequence goes round) whose needle points are one under the other. */
export function grooveRows(lengths: number[], shifts: number[]): number {
  const period = periodOf(lengths);
  const n = shifts.length;
  const rows = shifts.map((s) => rowPoints(lengths, wrap(s), period - 1e-6));
  const near = (a: number, b: number) => {
    const x = Math.abs(a - b) % period;
    return Math.min(x, period - x) <= GROOVE_NEAR;
  };
  const lined = (a: number[], b: number[]) => a.every((x) => b.some((y) => near(x, y)));
  const next = shifts.map((_, i) => lined(rows[i], rows[(i + 1) % n]) && lined(rows[(i + 1) % n], rows[i]));
  if (next.every(Boolean)) return Infinity;
  let best = 1;
  for (let i = 0; i < n; i++) {
    let run = 1;
    while (run <= n && next[(i + run - 1) % n]) run++;
    best = Math.max(best, run);
  }
  return best;
}

export function warningsOf(d: Data): Warning[] {
  if (carveOf(d)) return [];
  const out: Warning[] = [];
  const lengths = lengthsOf(d);
  const all = lengthRangeOf(d) ?? lengths ?? [];
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  if (all.length && lo < SHORT) out.push({ code: "short", mm: lo });
  if (all.length && hi > LONG) out.push({ code: "long", mm: hi });
  const shifts = shiftsOf(d);
  if (shifts?.length && !lengthRangeOf(d)) {
    const rows = grooveRows(lengths ?? [NEW_LENGTH], shifts);
    if (rows >= GROOVE_ROWS) out.push({ code: "groove", rows });
  }
  return out;
}

// ---- objects

/** The kind of variety a stitch takes, in the file's words. */
export const kindOfStitch = (st: StitchParams): Kind | null => {
  const k = kindOf(st);
  return k === "tatami" ? "fill" : k;
};

/** The variety an object has now, as a preset's data; null: none. Where the engine lets one field win, only that one. */
export function dataOfStitch(st: StitchParams): Data | null {
  const kind = kindOfStitch(st);
  if (!kind) return null;
  const s = st as unknown as Data;
  const g = VARIETY_FIELDS[kind];
  const list = (k: string) => (Array.isArray(s[k]) && (s[k] as unknown[]).length ? { [k]: [...(s[k] as number[])] } : null);
  const length = kind === "fill" && typeof s.maxStitchLength === "number" ? { maxStitchLength: s.maxStitchLength } : {};
  if (kind === "fill" && typeof s.carve === "string" && s.carve !== "none") return { type: kind, ...length, carve: s.carve, ...(typeof s.carveSize === "number" ? { carveSize: s.carveSize } : {}) };
  const lengths = list(g.lengthRange) ?? list(g.lengths);
  const shifts = list(g.offsetRange) ?? list(g.offsets);
  if (!lengths && !shifts) return null;
  return { type: kind, ...(lengths ?? length), ...shifts };
}

export const isVariety = (p: Preset): boolean => p.type === "variety";
