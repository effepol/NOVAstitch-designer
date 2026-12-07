// Module r (optimizer): the map of a design. The optimizer does not read the document directly: phase 2
// (apply.ts) turns the objects into pieces, with the satin pieces of module m and the letters of
// module k; the tests build pieces by hand.
//
// - A satin column or a run of straight stitches the user drew is a road that must be sewn exactly
//   once (a required edge between its two ends). Pieces that touch (ends at one junction, or an end on
//   the middle of another column) make one unit, sewn in one go with the postman's walk (euler.ts).
// - A fill is a unit of its own, sewn whole as drawn; only its start and end move, on its border.
// - A fixed piece (satin over 3D foam, locked object) is left as drawn, its place in the order too:
//   it splits the order in blocks that are optimized one by one.

import type { Vec2 } from "../../types";
import {
  dist,
  nearestOnSegment,
  pathLength,
  satinCover,
  fillCover,
  type Cover,
} from "./cover";
import { JUNCTION_TOLERANCE } from "./internals";
import type { OptimizerParams } from "./params";

export type PieceKind = "satin" | "run" | "fill";

export interface Piece {
  /** The object's id. */
  id: string;
  kind: PieceKind;
  /** Thread spool (colour + brand + code): pieces of one spool sew without a colour change. */
  spool: string;
  /** Satin: the two rails, node by node (each pair a rung), from end 0 to end 1. */
  rails?: [Vec2[], Vec2[]];
  /** Run: the line, from end 0 to end 1. */
  line?: Vec2[];
  /** Fill: the outline, outer ring first, then the holes. */
  rings?: Vec2[][];
  /** Start and end set by hand (the user's S/E). */
  start?: Vec2 | null;
  end?: Vec2 | null;
  /** Left exactly as drawn, its place in the order included (satin over 3D foam, locked object). */
  fixed?: boolean;
  /** Pieces that must be sewn before this one (it lies on top of them). */
  after?: string[];
  /** A trim or a stop set by the user after this piece. */
  trimAfter?: boolean;
  stopAfter?: boolean;
  /** The object's «Minimum jump» (mm); absent: the machine's trim distance. */
  minJump?: number;
}

/** The machine's two thresholds (mm), from the Machine section: «Sew straight up to» and «Trim jumps over». */
export interface Machine {
  sewThrough?: number;
  trimDistance?: number;
}
/** Their defaults (contract rev 1891): 3 mm and 10 mm. */
export const MACHINE = Object.freeze({ sewThrough: 3, trimDistance: 10 });
/** The thresholds, a missing one at its default. */
export const thresholdsOf = (m: Machine = {}) => ({
  sewThrough: m.sewThrough ?? MACHINE.sewThrough,
  trimDistance: m.trimDistance ?? MACHINE.trimDistance,
});

export interface Model {
  pieces: Piece[];
  /** mm: «Sew straight up to» (machine.sewThrough): a connection this short is sewn straight, always. */
  sewThrough: number;
  /** mm: «Trim jumps over» (machine.trimDistance): a jump left without a trim and longer than this counts as a trim. */
  trimDistance: number;
  params: OptimizerParams;
}

/** A satin's middle line, from end 0 to end 1. */
export function middleLine(p: Piece): Vec2[] {
  if (p.kind === "run") return (p.line ?? []).map((q) => [q[0], q[1]]);
  if (p.kind !== "satin" || !p.rails) return [];
  const [a, b] = p.rails;
  const n = Math.min(a.length, b.length);
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++)
    out.push([(a[i][0] + b[i][0]) / 2, (a[i][1] + b[i][1]) / 2]);
  return out;
}

/** The cover a piece makes for runs sewn before it (none for runs and fixed pieces). */
export function coverOf(p: Piece, params: OptimizerParams): Cover | null {
  if (p.fixed) return null;
  if (p.kind === "satin" && p.rails)
    return satinCover(p.id, p.rails, params.coverMinWidth);
  if (p.kind === "fill" && p.rings)
    return fillCover(p.id, p.rings, params.fillMargin);
  return null;
}

/** A road of a unit's map. */
export interface Road {
  /** Required: the piece sewn along it; optional: a run under the piece `under` (or under nothing). */
  piece?: string;
  under?: string;
  u: number;
  v: number;
  /** From node u to node v. */
  path: Vec2[];
  length: number;
}

/** Pieces sewn together in one go. */
export interface Unit {
  index: number;
  kind: "walk" | "fill" | "fixed";
  pieces: Piece[];
  spool: string;
  /** walk: the junctions and the roads (required ones first, in the order of the pieces). */
  nodes: Vec2[];
  roads: Road[];
}

/** Splits a polyline at the point nearest to q (returns the part before and after it, q included). */
function splitAt(
  pl: Vec2[],
  q: Vec2,
): { before: Vec2[]; after: Vec2[]; t: number } {
  let best = { d: Infinity, i: 1, p: pl[0] };
  for (let i = 1; i < pl.length; i++) {
    const p = nearestOnSegment(pl[i - 1], pl[i], q);
    const d = dist(p, q);
    if (d < best.d) best = { d, i, p };
  }
  const before = [...pl.slice(0, best.i), best.p];
  const after = [best.p, ...pl.slice(best.i)];
  return {
    before,
    after,
    t: pathLength(before) / Math.max(1e-12, pathLength(pl)),
  };
}

/**
 * The units of a list of movable pieces (no fixed ones): touching satins and runs make one walk unit;
 * each fill is a unit. Units are numbered in the order of their first piece.
 */
export function unitsOf(pieces: Piece[]): Unit[] {
  const lines = pieces
    .filter((p) => p.kind !== "fill")
    .map((p) => ({ p, ml: middleLine(p) }))
    .filter((x) => x.ml.length >= 2);
  // union of touching pieces
  const parent = new Map<string, string>(lines.map((x) => [x.p.id, x.p.id]));
  const find = (a: string): string =>
    parent.get(a) === a
      ? a
      : (parent.set(a, find(parent.get(a)!)), parent.get(a)!);
  const join = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) parent.set(y, x);
  };
  // attachments: an end of one line on the middle of another
  const attach: { at: Vec2; piece: string; on: string }[] = [];
  for (const a of lines) {
    for (const end of [a.ml[0], a.ml[a.ml.length - 1]]) {
      for (const b of lines) {
        if (b === a) continue;
        const e0 = b.ml[0];
        const e1 = b.ml[b.ml.length - 1];
        if (
          dist(end, e0) < JUNCTION_TOLERANCE ||
          dist(end, e1) < JUNCTION_TOLERANCE
        ) {
          join(a.p.id, b.p.id);
          continue;
        }
        const s = splitAt(b.ml, end);
        const p = s.before[s.before.length - 1];
        if (dist(p, end) < JUNCTION_TOLERANCE) {
          join(a.p.id, b.p.id);
          attach.push({ at: end, piece: a.p.id, on: b.p.id });
        }
      }
    }
  }
  const units: Unit[] = [];
  const unitOfRoot = new Map<string, Unit>();
  for (const p of pieces) {
    if (p.kind === "fill") {
      units.push({
        index: units.length,
        kind: "fill",
        pieces: [p],
        spool: p.spool,
        nodes: [],
        roads: [],
      });
      continue;
    }
    if (!parent.has(p.id)) continue; // a line too short to sew
    const root = find(p.id);
    let u = unitOfRoot.get(root);
    if (!u) {
      u = {
        index: units.length,
        kind: "walk",
        pieces: [],
        spool: p.spool,
        nodes: [],
        roads: [],
      };
      unitOfRoot.set(root, u);
      units.push(u);
    }
    u.pieces.push(p);
  }
  // the map of each walk unit: junctions (ends within JUNCTION_TOLERANCE are one) and roads
  for (const u of units) {
    if (u.kind !== "walk") continue;
    const nodeOf = (q: Vec2): number => {
      const i = u.nodes.findIndex((n) => dist(n, q) < JUNCTION_TOLERANCE);
      if (i >= 0) return i;
      u.nodes.push([q[0], q[1]]);
      return u.nodes.length - 1;
    };
    const mls = new Map(u.pieces.map((p) => [p.id, middleLine(p)]));
    for (const p of u.pieces) {
      const ml = mls.get(p.id)!;
      const a = nodeOf(ml[0]);
      const b = nodeOf(ml[ml.length - 1]);
      u.roads.push({
        piece: p.id,
        u: a,
        v: b,
        path: ml,
        length: pathLength(ml),
      });
    }
    // an end on the middle of a column: optional roads from there to the column's two ends, under it
    for (const at of attach) {
      if (!mls.has(at.on)) continue;
      const ml = mls.get(at.on)!;
      const s = splitAt(ml, at.at);
      const n = nodeOf(at.at);
      const host = u.pieces.find((p) => p.id === at.on)!;
      const under = host.kind === "satin" ? host.id : undefined;
      const e0 = nodeOf(ml[0]);
      const e1 = nodeOf(ml[ml.length - 1]);
      const back = [...s.before].reverse();
      u.roads.push({
        under,
        u: n,
        v: e0,
        path: back,
        length: pathLength(back),
      });
      u.roads.push({
        under,
        u: n,
        v: e1,
        path: s.after,
        length: pathLength(s.after),
      });
    }
  }
  return units;
}
