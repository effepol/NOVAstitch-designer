// Module r: «mai peggio di oggi» for strada A (il decisore umano, rev 1970). The design as it is (before) and strada A's
// design (after) are planned by the engine and measured with b's metro; after is kept only if it is better:
// 0. a red of the sewing check (unsewn, rev 1966) in after: after never;
// 1. pieces over the sewing beyond the design's thresholds.overMax (1 mm when it has none, rev 1987, 1989): their number, then
//    their length; then (rev 2066 B) the pieces in sight over another colour's fill beyond «Cucitura dritta fino a»
//    (machine.sewThrough): their number, then their length;
// 2. trims; 3. jumps without a trim; 4. straight stitch in sight; 5. (rev 2093) sewn sparse over columns already sewn;
// 6. over the sewing allowed; 7. (rev 2198) the travel with the thread cut, from each trim or colour change to the
//    first point sewn after it: last, it decides only when all the others are equal.
// And before them (human decision-maker, rev 2893, boards B135, B193, B243): beyond «Cucitura dritta fino a» the thread is
// cut. A design with a stretch in sight longer than that, not there in the drawn one, is never kept, whatever else gets
// better (stretch by stretch, tratti.ts, board B244).
// The first measure that differs decides; lengths are equal within 0.1 mm (the step b's metro writes them with). All
// equal: before is kept (no change, no Undo step). Yellows are left out.

import type { PlanMeasure } from "./planMeasure";
import { newStretches } from "./tratti";
import { isOver } from "../core/trattoScoperto";

/** The measures the net compares, on the engine's plan with b's metro. */
export interface NetSide {
  /** Pieces over the sewing longer than the design's thresholds.overMax (1 mm when it has none). */
  pieces: number;
  /** Their length (mm): the over not allowed. */
  piecesLen: number;
  /** Rev 2066 B: pieces in sight over another colour's fill longer than machine.sewThrough (3 mm when it has none);
   *  absent: 0 (numbers written before rev 2066). */
  fillPieces?: number;
  /** Their length (mm); absent: 0. */
  fillPiecesLen?: number;
  trims: number;
  /** Pieces over the sewing across a divided group's stitches: after the trims, allowed only where the other way is a trim (rev 2226–2227); absent: 0. */
  acrossOk?: number;
  /** Jumps without a trim. */
  jumps: number;
  /** Straight stitch in sight (mm). */
  sight: number;
  /** Rev 2093: sewn sparse over columns already sewn (mm); absent: 0. */
  sparse?: number;
  /** Over the sewing allowed (mm). */
  overOk: number;
  /** Rev 2198: the travel with the thread cut (mm), from each trim or colour change to the first point sewn after it
   *  (the metro's afterTrim); absent: 0 (numbers written before rev 2198). */
  cutTravel?: number;
  /** The longest stretch in sight over the design's machine.sewThrough that the drawn design does not have (mm); absent: none, or not asked. */
  tooLong?: number;
}

/** The measures in the order of importance; `len`: compared within TOL, written in mm. */
export const NET_KEYS: readonly { key: keyof NetSide; len: boolean }[] = [
  { key: "pieces", len: false },
  { key: "piecesLen", len: true },
  { key: "fillPieces", len: false },
  { key: "fillPiecesLen", len: true },
  { key: "trims", len: false },
  { key: "acrossOk", len: false },
  { key: "jumps", len: false },
  { key: "sight", len: true },
  { key: "sparse", len: true },
  { key: "overOk", len: true },
  { key: "cutTravel", len: true },
];

/** Lengths equal within this (mm). */
export const NET_TOL = 0.1;
/** A piece over the sewing is not allowed beyond this (mm, rev 1928; planMeasure's OVER_PIECE), when the measure has no limit of its own. */
const PIECE = 1.0;

/** The net's numbers of a measure; the pieces judged with the limit the measure was made with (the design's, rev 1987). */
export function netSide(m: PlanMeasure): NetSide {
  const max = m.overMax ?? PIECE;
  // a piece allowed longer has its own limit (rev 2368: the join of two visits of a column; rev 2222, 2226–2227: within a divided group)
  const long = m.pieces.filter((p) => p.length > Math.max(max, p.max ?? 0) + 1e-9);
  const fillMax = m.fillMax ?? Infinity;
  const longFill = (m.fillPieces ?? []).filter((p) => isOver(p.length, fillMax));
  return {
    pieces: long.length,
    piecesLen: m.overNotAllowed,
    fillPieces: longFill.length,
    fillPiecesLen: m.fillNotAllowed ?? 0,
    trims: m.trims,
    acrossOk: m.pieces.filter((p) => p.across).length,
    jumps: m.jumps.length,
    sight: m.sight,
    sparse: m.sparse ?? 0,
    overOk: m.overAllowed,
    cutTravel: m.afterTrim,
  };
}

/** The net's numbers of a whole design, with the longest of its stretches over the limit that the drawn design (its own `longStretches`) does not have. */
export function wholeSide(m: PlanMeasure, drawn: PlanMeasure["longStretches"]): NetSide {
  const over = newStretches(m, drawn);
  return { ...netSide(m), ...(over.length ? { tooLong: Math.max(...over.map((s) => s.length)) } : {}) };
}

/** The value as compared and written: counts as they are, lengths to the tenth of a millimetre. */
export const netValue = (s: NetSide, key: keyof NetSide): number => {
  const v = s[key] ?? 0;
  return NET_KEYS.find((k) => k.key === key)!.len ? Math.round(v * 10) / 10 : v;
};

export interface NetVerdict {
  /** Which design stays. */
  keep: "after" | "before";
  /** Why before stays: a red in after, a measure worse in after, or nothing better. */
  why?: "red" | "worse" | "same";
  /** The measure that decided (when one did). */
  by?: keyof NetSide;
  /** The design as drawn broke the user's order rules (nova.order): after keeps them, better or not (board B81). */
  order?: true;
  /** Letters sewn by their font's recipe come out sewn without it (rev 2523): better so for the whole design (rev 2556). */
  letters?: true;
  /** The columns or objects red in after (names). */
  reds: string[];
}

const differs = (a: number, b: number, len: boolean) => (len ? Math.abs(a - b) > NET_TOL + 1e-9 : a !== b);

/** Before or after (see the head of this file). */
export function neverWorse(before: NetSide, after: NetSide, reds: readonly string[] = []): NetVerdict {
  if (reds.length) return { keep: "before", why: "red", reds: [...reds] };
  // first no stretch over the limit, then the trims (LEGGIMI, rev 2898)
  if (after.tooLong) return { keep: "before", why: "worse", by: "tooLong", reds: [] };
  if (before.tooLong) return { keep: "after", by: "tooLong", reds: [] };
  for (const { key, len } of NET_KEYS) {
    const b = before[key] ?? 0, a = after[key] ?? 0;
    if (!differs(b, a, len)) continue;
    return a < b ? { keep: "after", by: key, reds: [] } : { keep: "before", why: "worse", by: key, reds: [] };
  }
  return { keep: "before", why: "same", reds: [] };
}

/** The measures that change from before to after, in the order of importance (for the message). */
export function netChanges(before: NetSide, after: NetSide): { key: keyof NetSide; before: number; after: number }[] {
  return NET_KEYS.filter(({ key, len }) => differs(before[key] ?? 0, after[key] ?? 0, len)).map(({ key }) => ({ key, before: netValue(before, key), after: netValue(after, key) }));
}
