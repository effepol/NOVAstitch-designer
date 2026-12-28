// Module r with 0 (board B246, human decision-maker, rev 2465, 2893, 2896): «Cucitura dritta fino a», in this file only.
// A stretch in sight is thread lying on the cloth in one go. Up to the design's «Cucitura dritta fino a» it is sewn, beyond
// it the thread is cut. No exception: nothing outside this file compares a length with that number (trattoScoperto.test.ts).
// - from border to border (rev 2465): what lies on a piece already sewn is not on the cloth, and does not end the stretch;
// - two passages in a row with nothing sewn between them are one stretch;
// - something sewn later over a point of it ends it there (rev 2465), and so does the line it runs exactly along (rev 2588).
// The engine asks the same (assemble.rs: `gap > sew_through`), of one connection at a time: whole stretches are asked here.
// The lengths a person writes for one object («Salto minimo») or one lettering («Taglia oltre») are theirs: not asked here.
//
// Who has the sewn plan: optimizer/tratti.ts, stretchesOf(doc, plan). Who only has two points: tooFar(a, b, limitOf(doc)).

import type { Vec2 } from "../../types";

/** The machine's default (mm, contract rev 1891), for a design that has none. */
export const SEW_STRAIGHT = 3;

/** The design's «Cucitura dritta fino a» (mm). */
export const limitOf = (doc: { machine?: unknown } | null | undefined): number => {
  const v = (doc?.machine as { sewThrough?: number } | undefined)?.sewThrough;
  return typeof v === "number" && Number.isFinite(v) ? v : SEW_STRAIGHT;
};

/** Whether a stretch this long is cut. The millionth of a millimetre is the computer's rounding, not a tolerance. */
export const isOver = (mm: number, limit: number): boolean => mm > limit + 1e-6;

/** Whether the thread from a to b, in one go, is cut. */
export const tooFar = (a: readonly number[], b: readonly number[], limit: number): boolean => isOver(Math.hypot(b[0] - a[0], b[1] - a[1]), limit);

/** A stretch in sight: its length on the cloth (mm), the points it passes by, the plan's points it goes from and to, and whether it is cut. */
export interface Stretch { length: number; points: Vec2[]; from: number; to: number; over: boolean }

/** Adds up the stretches in sight, piece by piece in sewing order. `read`: how finely the pieces are read (mm): a stretch is
 *  over the limit when it still is without one reading, the border it leaves from being known no better than that. */
export function stretchCounter(limit: number, read = 0) {
  const list: Stretch[] = [];
  let now: Stretch | null = null, longest = 0;
  return {
    /** The thread goes from a to b in sight, on the way from the plan's point `from` to `to`; `onCloth` mm of it lie on no piece. */
    add(a: Vec2, b: Vec2, onCloth: number, from: number, to: number) {
      now ??= { length: 0, points: [a], from, to, over: false };
      now.length += onCloth;
      if (now.to === to && now.points.length > 1) now.points[now.points.length - 1] = b;
      else now.points.push(b);
      now.to = to;
      longest = Math.max(longest, now.length);
    },
    /** The stretch ends here: covered, on its line, a piece sewn, a trim. */
    end() {
      if (now) list.push({ ...now, over: isOver(now.length - read, limit) });
      now = null;
    },
    list,
    longest: () => longest,
  };
}
