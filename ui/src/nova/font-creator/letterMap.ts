// Module k (Font Creator): the map of a letter, for module r's path optimizer (contract rev 1888, agreed
// with r on 07/12). A pure function of the letter's objects as the layout makes them (text.letter set):
// its pieces (satin columns with their two heads, fills, runs of the letter's own line), where they touch
// (joints), the parts standing apart (the dot of an i), the font's start and end, and the font's own
// travel runs (left out of the pieces: r sews links of its own).
//
// The types are module m's graph of pieces (satin-tools/pieceGraph.ts, agreed with r and m), with the
// letter's own fields added. Until m's file is in, they are written here with the same names.

import type { DesignObject, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinRails } from "../../lib/multicolorSatin";
import { glyphEnds } from "./rtl";
import { lettersOf, travelRuns } from "./lettering";

export interface GraphPiece {
  /** The object's id. */
  id: string;
  kind: "satin" | "fill" | "running" | "other";
  /** satin: the two rails, node by node (each pair a rung), in the sewing direction (end 0 first). */
  rails?: [Vec2[], Vec2[]];
  /** satin: the middle line; running: the line; from end 0 to end 1. */
  middle?: Vec2[];
  /** mm along the middle line. */
  length?: number;
  /** fill (and other closed shapes): the outer ring. */
  outline?: Vec2[];
  /** fill: every ring, outer first, then the holes. */
  rings?: Vec2[][];
  /** satin: the first and the last rung, from rail to rail. */
  heads?: [[Vec2, Vec2], [Vec2, Vec2]];
}

export interface Joint {
  /** The pieces' ids. */
  a: string;
  b: string;
  /** Where they touch. */
  at: Vec2;
  /** mm along a's and b's middle line from its end 0 (0 for a fill). */
  atA: number;
  atB: number;
  /** "end-end": a head on a head; "end-side": a head on the side of the other (a T); "cross": the middles cross. */
  kind: "end-end" | "end-side" | "cross";
}

export interface PieceGraph {
  pieces: GraphPiece[];
  joints: Joint[];
  /** Parts standing apart: the ids of the pieces of each, in the order of the pieces. */
  parts: string[][];
  /** mm: how near two pieces count as touching. */
  tol: number;
}

export type LetterMap = PieceGraph & {
  /** text.letter (from 1) and text.glyph. */
  letter: number;
  glyph: string;
  /** The font's start and end of the letter (Font Creator); null: none. */
  fontEnds: { start: Vec2; end: Vec2 } | null;
  /** The font's own travel runs (not in pieces): their ids and the satins they lie in. */
  travel: { id: string; in: string[] }[];
};

/** How near two pieces count as touching (mm): k's snap. */
export const TOUCH = 0.1;

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const lengthOf = (pl: Vec2[]) => pl.slice(1).reduce((s, q, i) => s + len(sub(q, pl[i])), 0);

/** The nearest point of a polyline to q: the point, its distance and how far along (mm). */
function nearestOn(pl: Vec2[], q: Vec2): { p: Vec2; d: number; s: number } {
  let best = { p: pl[0], d: len(sub(q, pl[0])), s: 0 };
  let run = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], e = sub(pl[i], a);
    const l2 = e[0] * e[0] + e[1] * e[1];
    const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2)) : 0;
    const p: Vec2 = [a[0] + e[0] * t, a[1] + e[1] * t];
    const d = len(sub(q, p));
    if (d < best.d) best = { p, d, s: run + Math.sqrt(l2) * t };
    run += Math.sqrt(l2);
  }
  return best;
}

function inside(q: Vec2, ring: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < a[0] + ((q[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) c = !c;
  }
  return c;
}
const closedRing = (ring: Vec2[]): Vec2[] => (ring.length && len(sub(ring[0], ring[ring.length - 1])) > 1e-9 ? [...ring, ring[0]] : ring);
/** Within tol of a ring, or inside it. */
const onOrIn = (q: Vec2, ring: Vec2[], tol: number) => inside(q, ring) || nearestOn(closedRing(ring), q).d <= tol;

function pieceOf(o: DesignObject): GraphPiece {
  const rails = satinRails(o);
  if (rails) {
    const rev = !!(o.stitch as { reverse?: boolean }).reverse;
    const n = Math.min(rails[0].length, rails[1].length);
    let r: [Vec2[], Vec2[]] = [rails[0].slice(0, n), rails[1].slice(0, n)];
    if (rev) r = [[...r[0]].reverse(), [...r[1]].reverse()];
    const middle = r[0].map((p, i) => mid(p, r[1][i]));
    return { id: o.id, kind: "satin", rails: r, middle, length: lengthOf(middle), heads: [[r[0][0], r[1][0]], [r[0][n - 1], r[1][n - 1]]] };
  }
  const paths = o.paths.filter((sp) => sp.nodes.length >= 1);
  if (o.stitch.type === "running" && paths.length) {
    const middle = flattenSubPath(paths[0], 0.1);
    return { id: o.id, kind: "running", middle, length: lengthOf(middle) };
  }
  const rings = paths.filter((sp) => sp.closed).map((sp) => flattenSubPath(sp, 0.1));
  if (o.stitch.type === "fill" && rings.length) return { id: o.id, kind: "fill", outline: rings[0], rings };
  return { id: o.id, kind: "other", ...(rings.length ? { outline: rings[0], rings } : {}) };
}

/** The region a piece covers, for an end of another piece landing on it: a satin's outline, a fill's outer ring. */
const regionOf = (p: GraphPiece): Vec2[] | null => (p.rails ? [...p.rails[0], ...[...p.rails[1]].reverse()] : p.outline ?? null);

/** Where two segments cross (strictly inside both); null: they do not. */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { p: Vec2; t: number; u: number } | null {
  const r = sub(b, a), s = sub(d, c);
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const w = sub(c, a);
  const t = (w[0] * s[1] - w[1] * s[0]) / den;
  const u = (w[0] * r[1] - w[1] * r[0]) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? { p: [a[0] + r[0] * t, a[1] + r[1] * t], t, u } : null;
}

// NOVAstitch (module r, board B151): a filling's grid crosses itself thousands of times; the same joints, found without
// looking again at all of them for each crossing, nor at segments that are apart (letterMapTempi.test.ts)
const FAR = 1e-6; // mm: boxes nearer than this are not told apart
function jointsOf(pieces: GraphPiece[], tol: number): Joint[] {
  const out: Joint[] = [];
  const seen = new Set<string>();
  const add = (j: Joint) => {
    // an end-end is found from both pieces: the same two ends
    const key = j.kind === "end-end" ? [`${j.a}@${j.atA.toFixed(3)}`, `${j.b}@${j.atB.toFixed(3)}`].sort().join("|") : `${j.a}|${j.b}|${j.kind}|${j.atA.toFixed(3)}`;
    if (!seen.has(key)) (seen.add(key), out.push(j));
  };
  // each piece's box (its region and middle), to skip pieces far away
  const boxes = new Map<string, [number, number, number, number]>();
  for (const p of pieces) {
    const pts = [...(regionOf(p) ?? []), ...(p.middle ?? [])];
    if (!pts.length) continue;
    // a plain loop: a line of a font can have hundreds of thousands of points, too many for one call's arguments
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of pts) (box[0] = Math.min(box[0], x)), (box[1] = Math.min(box[1], y)), (box[2] = Math.max(box[2], x)), (box[3] = Math.max(box[3], y));
    boxes.set(p.id, box);
  }
  // a piece's ends: each end of a line (middle) landing on another piece
  for (const a of pieces) {
    if (!a.middle || a.middle.length < 2) continue;
    const ends: [Vec2, number][] = [[a.middle[0], 0], [a.middle[a.middle.length - 1], a.length ?? lengthOf(a.middle)]];
    for (const b of pieces) {
      if (b === a) continue;
      const region = regionOf(b);
      const box = boxes.get(b.id);
      for (const [q, atA] of ends) {
        if (!box || q[0] < box[0] - tol || q[0] > box[2] + tol || q[1] < box[1] - tol || q[1] > box[3] + tol) continue;
        const near = b.middle && b.middle.length >= 2 ? nearestOn(b.middle, q) : null;
        const touches = region ? onOrIn(q, region, tol) : !!near && near.d <= tol;
        if (!touches) continue;
        if (!near) {
          add({ a: a.id, b: b.id, at: q, atA, atB: 0, kind: "end-side" });
          continue;
        }
        // on b's head: within half b's width of one of its ends (or b is a line and q is at its end)
        const L = b.length ?? lengthOf(b.middle!);
        const half = b.heads ? Math.max(len(sub(b.heads[0][0], b.heads[0][1])), len(sub(b.heads[1][0], b.heads[1][1]))) / 2 : 0;
        const atEnd = near.s <= half + tol || near.s >= L - half - tol;
        add({ a: a.id, b: b.id, at: q, atA, atB: atEnd ? (near.s <= L / 2 ? 0 : L) : near.s, kind: atEnd ? "end-end" : "end-side" });
      }
    }
  }
  // middles crossing away from the ends
  for (let i = 0; i < pieces.length; i++) {
    for (let k = i + 1; k < pieces.length; k++) {
      const a = pieces[i], b = pieces[k];
      if (!a.middle || !b.middle || a.middle.length < 2 || b.middle.length < 2) continue;
      const [ba, bb] = [boxes.get(a.id)!, boxes.get(b.id)!];
      if (ba[0] > bb[2] || bb[0] > ba[2] || ba[1] > bb[3] || bb[1] > ba[3]) continue;
      // the joints of this pair, looked at for every crossing: not those of the whole letter (a filling's grid has thousands)
      const pair = out.filter((j) => (j.a === a.id && j.b === b.id) || (j.a === b.id && j.b === a.id));
      const nearEnd = (s: number, p: GraphPiece) => s <= tol || s >= (p.length ?? 0) - tol;
      const lbs = b.middle.map((q, y) => (y ? len(sub(q, b.middle![y - 1])) : 0));
      let sa = 0;
      for (let x = 1; x < a.middle.length; x++) {
        const [p, q] = [a.middle[x - 1], a.middle[x]], x0 = Math.min(p[0], q[0]) - FAR, x1 = Math.max(p[0], q[0]) + FAR, y0 = Math.min(p[1], q[1]) - FAR, y1 = Math.max(p[1], q[1]) + FAR;
        const la = len(sub(a.middle[x], a.middle[x - 1]));
        let sb = 0;
        for (let y = 1; y < b.middle.length; y++) {
          const lb = lbs[y], [c0, c1] = [b.middle[y - 1], b.middle[y]];
          // segments whose boxes are apart do not cross
          const apart = (c0[0] < x0 && c1[0] < x0) || (c0[0] > x1 && c1[0] > x1) || (c0[1] < y0 && c1[1] < y0) || (c0[1] > y1 && c1[1] > y1);
          const c = apart ? null : crossing(p, q, c0, c1);
          if (c) {
            const atA = sa + la * c.t, atB = sb + lb * c.u;
            if (!nearEnd(atA, a) && !nearEnd(atB, b) && !pair.some((j) => len(sub(j.at, c.p)) <= 1)) {
              const had = out.length;
              add({ a: a.id, b: b.id, at: c.p, atA, atB, kind: "cross" });
              if (out.length > had) pair.push(out[had]);
            }
          }
          sb += lb;
        }
        sa += la;
      }
    }
  }
  return out;
}

function partsOf(pieces: GraphPiece[], joints: Joint[]): string[][] {
  const parent = new Map(pieces.map((p) => [p.id, p.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  for (const j of joints) {
    const [x, y] = [find(j.a), find(j.b)];
    if (x !== y) parent.set(y, x);
  }
  const groups = new Map<string, string[]>();
  for (const p of pieces) {
    const r = find(p.id);
    groups.set(r, [...(groups.get(r) ?? []), p.id]);
  }
  return [...groups.values()];
}

/** The map of one letter: its objects as the layout makes them (one text.letter), in the font's order. */
export function letterMap(objs: DesignObject[], tol = TOUCH): LetterMap {
  const sewn = objs.filter((o) => o.visible !== false && o.paths.some((sp) => sp.nodes.length));
  const travel = travelRuns(sewn);
  const skip = new Set(travel.map((t) => t.id));
  const pieces = sewn.filter((o) => !skip.has(o.id)).map(pieceOf);
  const joints = jointsOf(pieces, tol);
  const text = objs[0]?.text;
  return { letter: text?.letter ?? 0, glyph: text?.glyph ?? "", pieces, joints, parts: partsOf(pieces, joints), tol, fontEnds: glyphEnds(sewn), travel };
}

/** The maps of a lettering's letters (embroidery fonts: text.letter on every object), in order; null: not a lettering. */
export function lettersMaps(objs: DesignObject[], tol = TOUCH): LetterMap[] | null {
  const letters = lettersOf(objs);
  return letters ? letters.map((l) => letterMap(l.objs, tol)) : null;
}
