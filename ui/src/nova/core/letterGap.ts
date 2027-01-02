// NOVAstitch (module 0, board B136–B143, human decision-maker, rev 2552–2559): «Distanza fra le lettere». By the font
// (default), or the same between every two letters: the shortest way from thread to thread, in mm, on a straight line.
//
// - Each letter goes nearer to or farther from the ones before it in its word until the nearest is at the distance asked;
//   all the ones before, not only the last («r» after a thin «i» under a «T»). It comes from outside: it never ends up over
//   one. The spacing by hand is added afterwards; so is the widening of a Block alignment.
// - Not beside a sign (apostrophe, comma, hyphen…), nor across a space: there the font's distance stays.
// - The outline sewn is meant: a column's sides, an area's edge, a line, wider by the pull compensation in mm (a satin's is for both sides together). The engine is not
//   asked: a lettering is laid out at every key.

import { satinRails } from "../../lib/multicolorSatin";
import { flattenSubPath } from "../../lib/bezier";
import type { DesignObject, SubPath, Vec2 } from "../../types";

/** A letter of a line as laid out, in the order it stands on the line. */
export interface GapLetter {
  letter: number;
  /** Not the first of its word: spaced from the letter before. */
  follows: boolean;
  /** A sign, neither a letter nor a digit: its distances stay the font's. */
  sign: boolean;
  outline: Outline[];
  /** Where the outline stands on the line (mm). */
  at: Vec2;
}
/** Lines of points, and how far past them the thread goes (mm). */
export interface Outline {
  pts: Vec2[];
  past: number;
}


const isSign = (c: string) => !/[\p{L}\p{N}\p{M}]/u.test(c);
/** By the glyph's name or the character. */
export const signName = (name: string) => isSign(name.split(".")[0] || name);

const lineOf = (sp: SubPath): Vec2[] => {
  const pts = flattenSubPath(sp, 0.3);
  return sp.closed && pts.length ? [...pts, pts[0]] : pts;
};

/** What an object sews, as lines. */
export function outlineOf(o: DesignObject): Outline[] {
  const st = o.stitch;
  if (o.visible === false) return [];
  if (st.type === "satin") {
    if (st.multi) return o.paths.map((sp) => ({ pts: lineOf(sp), past: (st.width + st.pullComp) / 2 }));
    const rails = satinRails(o);
    if (rails) return [{ pts: [...rails[0], ...[...rails[1]].reverse(), rails[0][0]], past: st.pullComp / 2 }];
  }
  const past = st.type === "fill" ? st.pullComp : st.type === "running" && st.zigzag ? st.zigzag.width / 2 + st.zigzag.pullComp : 0;
  return o.paths.map((sp) => ({ pts: lineOf(sp), past }));
}
/** An outline font's letter: its edges. */
export const outlineOfPaths = (paths: SubPath[]): Outline[] => paths.map((sp) => ({ pts: lineOf(sp), past: 0 }));

type Box = [number, number, number, number];
interface Part extends Outline {
  box: Box;
  /** The pieces of the line, the one that reaches farthest right (left) first: [its first point, how far]. */
  rightmost?: Side;
  leftmost?: Side;
}
type Side = { first: Int32Array; far: Float64Array };
/** Turned round (`turn`): the left is the right. */
function sideOf(p: Part, turn: boolean): Side {
  const known = turn ? p.leftmost : p.rightmost;
  if (known) return known;
  const s = turn ? -1 : 1;
  const n = Math.max(1, p.pts.length - 1);
  const far = (i: number) => Math.max(p.pts[i][0] * s, p.pts[Math.min(p.pts.length - 1, i + 1)][0] * s);
  const first = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => far(b) - far(a));
  const side = { first, far: Float64Array.from(first, far) };
  if (turn) p.leftmost = side;
  else p.rightmost = side;
  return side;
}
const parts = (l: GapLetter, dx: number): Part[] =>
  l.outline.flatMap(({ pts, past }) => {
    if (!pts.length) return [];
    const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
    const moved = pts.map(([x, y]): Vec2 => {
      const p: Vec2 = [x + l.at[0] + dx, y + l.at[1]];
      box[0] = Math.min(box[0], p[0]);
      box[1] = Math.min(box[1], p[1]);
      box[2] = Math.max(box[2], p[0]);
      box[3] = Math.max(box[3], p[1]);
      return p;
    });
    return [{ pts: moved, past, box }];
  });

/** From a point to a line of points, moved by dx, squared; `best`: only what is less is worth finding. */
function toLine([x, y]: Vec2, pts: Vec2[], best: number): number {
  if (pts.length === 1) return Math.min(best, (pts[0][0] - x) ** 2 + (pts[0][1] - y) ** 2);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const ex = pts[i][0] - ax;
    const ey = pts[i][1] - ay;
    const len = ex * ex + ey * ey;
    const t = len ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / len)) : 0;
    const qx = ax + ex * t - x;
    const qy = ay + ey * t - y;
    const q = qx * qx + qy * qy;
    if (q < best) best = q;
  }
  return best;
}

/** The shortest way from the threads of `a` to those of `b` moved by dx (mm; below 0 only by the compensation). */
function between(a: Part[], b: Part[], dx: number): number {
  let best = Infinity;
  for (const p of a)
    for (const q of b) {
      const past = p.past + q.past;
      const far = (box: Box, [x, y]: Vec2) => Math.hypot(Math.max(0, box[0] - x, x - box[2]), Math.max(0, box[1] - y, y - box[3])) - past;
      const boxes = Math.hypot(Math.max(0, q.box[0] + dx - p.box[2], p.box[0] - q.box[2] - dx), Math.max(0, q.box[1] - p.box[3], p.box[1] - q.box[3]));
      if (boxes - past >= best) continue;
      const side = (from: Part, to: Part, d: number) => {
        for (const [x, y] of from.pts) {
          const at: Vec2 = [x + d, y];
          if (far(to.box, at) >= best) continue;
          const lim = best + past;
          const got = toLine(at, to.pts, lim * lim);
          best = Math.min(best, Math.sqrt(got) - past);
        }
      };
      side(q, p, dx);
      side(p, q, -dx);
    }
  return best;
}

/** The rightmost place, on the row y, no farther than r from the piece of line from a to b; -Infinity: the row is past it. */
function reach(y: number, [ax, ay]: Vec2, [bx, by]: Vec2, r: number): number {
  let best = -Infinity;
  if (Math.abs(y - ay) <= r) best = ax + Math.sqrt(r * r - (y - ay) ** 2);
  if (Math.abs(y - by) <= r) best = Math.max(best, bx + Math.sqrt(r * r - (y - by) ** 2));
  const len = Math.hypot(bx - ax, by - ay);
  if (len && by !== ay) {
    // the side of the band that looks right
    const s = by > ay ? 1 : -1;
    const nx = ((by - ay) / len) * s * r;
    const ny = (-(bx - ax) / len) * s * r;
    const t = (y - ay - ny) / (by - ay);
    if (t >= 0 && t <= 1) best = Math.max(best, ax + nx + (bx - ax) * t);
  }
  return best;
}

/** How far right `b` must go to stand at `gap` from `a`, coming from the right: where the first of its points meets what is
 *  within that of a line of `a`, or the other way round. */
function place(a: Part[], b: Part[], gap: number): number {
  // never to the left of where the ones before begin
  let dx = Math.min(...a.map((p) => p.box[0])) - Math.min(...b.map((p) => p.box[0]));
  // the points of `from` against the pieces of `to`; `turn`: both turned round, the same for the other way
  const side = (from: Part, to: Part, r: number, turn: boolean) => {
    const s = turn ? -1 : 1;
    const { first, far } = sideOf(to, turn);
    for (const p of from.pts) {
      const x = p[0] * s;
      const y = p[1];
      if (y < to.box[1] - r || y > to.box[3] + r) continue;
      // what reaches less far than what is known already ends the search
      for (let k = 0; k < first.length && far[k] + r - x > dx; k++) {
        const c = to.pts[first[k]];
        const d = to.pts[Math.min(to.pts.length - 1, first[k] + 1)];
        if ((c[1] > y + r && d[1] > y + r) || (c[1] < y - r && d[1] < y - r)) continue;
        dx = Math.max(dx, reach(y, turn ? [-c[0], c[1]] : c, turn ? [-d[0], d[1]] : d, r) - x);
      }
    }
  };
  for (const p of a)
    for (const q of b) {
      const r = Math.max(0, gap + p.past + q.past);
      side(q, p, r, false);
      side(p, q, r, true);
    }
  return dx;
}

/** The words of a line, each letter without the spacing by hand (`spacing`, mm a letter); letters with nothing sewn left out. */
function words(line: GapLetter[], spacing: number): { l: GapLetter; back: number; alone: boolean }[][] {
  const out: { l: GapLetter; back: number; alone: boolean }[][] = [];
  let n = 0;
  let sign = false;
  for (const l of line) {
    if (!l.follows || !out.length) {
      out.push([]);
      n = 0;
      sign = false;
    } else n++;
    if (l.outline.some((x) => x.pts.length)) {
      const word = out[out.length - 1];
      word.push({ l, back: -n * spacing, alone: !word.length || sign || l.sign });
    }
    sign = l.sign;
  }
  return out;
}

/** How far each letter of a line moves (mm, to the right), by its number, for `gap` between any two. */
export function evenLetters(line: GapLetter[], gap: number, spacing = 0): Map<number, number> {
  const out = new Map<number, number>();
  let moved = 0;
  for (const word of words(line, spacing)) {
    const before: Part[] = [];
    for (const { l, back, alone } of word) {
      if (!alone) moved = place(before, parts(l, back), gap);
      before.push(...parts(l, back + moved));
      out.set(l.letter, moved);
    }
    // a letter with nothing to sew, or a space, after the word: as far as the last one
  }
  return out;
}

/** The distances the font gives, between two letters of a word (mm; one over the other: 0), without the spacing by hand. */
export function gapsOf(line: GapLetter[], spacing = 0): number[] {
  const out: number[] = [];
  for (const word of words(line, spacing))
    word.forEach(({ l, back, alone }, i) => {
      if (alone) return;
      const last = word[i - 1];
      const [a, b] = [parts(last.l, last.back), parts(l, back)];
      out.push(place(a, b, 0) >= 0 ? 0 : Math.max(0, between(a, b, 0)));
    });
  return out;
}

/** «Uguale» as it is when chosen: the mean of the font's distances, to 0.1 mm; null: no two letters side by side. */
export const meanGap = (gaps: number[]): number | null => (gaps.length ? Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10 : null);

/** The distance asked of a lettering, on a straight line only; undefined: the font's. */
export function letterGapOf(spec: { arc: number; path?: Vec2[]; nova?: { letterGap?: number } }): number | undefined {
  const g = spec.nova?.letterGap;
  return typeof g === "number" && Number.isFinite(g) && g >= 0 && Math.abs(spec.arc) < 0.5 && !(spec.path && spec.path.length > 1) ? g : undefined;
}
