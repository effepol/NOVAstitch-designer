// Module r (optimizer): the order of the units, their starts and ends, and the connections between
// them, by the criterion (Signor Poletti, 07/12): fewer (1) trims, (2) jumps, (3) millimetres of straight
// stitch in sight, (4) millimetres of travel, in this order: never one more trim to save jumps, never
// one more jump to save stitches in sight.
//
// - Fixed pieces (satin over 3D foam, locked objects) keep their place: they split the order in blocks.
//   With «colour order: keep», a block is also a run of one spool; blocks keep their order.
// - Inside a block: every order and every walk of a unit is priced as a whole, because whether a run
//   is hidden depends on what is sewn after it (a run sewn after its cover shows). A local search
//   (move a unit, swap two, change a unit's walk) from the drawn order and from a greedy one, until
//   nothing improves. Pieces that lie on others (`after`) stay after them.
// - A connection (contract rev 1891 and 1896): sewn straight, always, up to «Sew straight up to»
//   (machine.sewThrough); longer, a run only if nothing of it shows (straight, or turning under what
//   is sewn later; no limit of length); otherwise a trim, or a jump without a trim when the object's
//   «Minimum jump» is set and the jump is not longer. A trim or stop the user set stays.
// - A fill's start and end move on its border, toward the piece before and the piece after.
// Deterministic: same pieces, same parameters, same route.

import type { Vec2 } from "../../types";
import {
  coverage,
  dist,
  pathLength,
  sample,
  sightOf,
  type Cover,
  type Coverage,
} from "./cover";
import { asDrawn, walksOf, type Walk } from "./euler";
import { coverOf, unitsOf, type Model, type Piece, type Unit } from "./graph";
import { BORDER_STEP, MAX_SEARCH_ROUNDS, SMALL_BLOCK } from "./internals";

export interface Cost {
  trims: number;
  jumps: number;
  /** mm of straight stitches made by the optimizer that show. */
  sight: number;
  /** mm of travel (runs and jumps). */
  travel: number;
}

export const ZERO: Readonly<Cost> = Object.freeze({
  trims: 0,
  jumps: 0,
  sight: 0,
  travel: 0,
});
const EPS = 1e-6;

export const add = (a: Cost, b: Cost): Cost => ({
  trims: a.trims + b.trims,
  jumps: a.jumps + b.jumps,
  sight: a.sight + b.sight,
  travel: a.travel + b.travel,
});

/** < 0 if a is better than b by the criterion. */
export function compare(a: Cost, b: Cost): number {
  if (a.trims !== b.trims) return a.trims - b.trims;
  if (a.jumps !== b.jumps) return a.jumps - b.jumps;
  if (Math.abs(a.sight - b.sight) > EPS) return a.sight - b.sight;
  if (Math.abs(a.travel - b.travel) > EPS) return a.travel - b.travel;
  return 0;
}

export type Step =
  /** A piece sewn whole: a satin or run from `start` to `end` (reverse: from its end 1), a fill from its S to its E. */
  | { kind: "sew"; piece: string; reverse: boolean; start: Vec2; end: Vec2 }
  /** Straight stitches made by the optimizer (a run under what is sewn later, or a connection). */
  | { kind: "run"; path: Vec2[]; sight: number }
  | { kind: "jump"; from: Vec2; to: Vec2; trim: boolean }
  /** A colour change. */
  | { kind: "color" };

export interface Route {
  steps: Step[];
  /** Each piece's start and end as sewn. */
  ends: Map<string, { start: Vec2; end: Vec2 }>;
  cost: Cost;
}

// --- the design's covers ---------------------------------------------------------------------------

interface Ctx {
  model: Model;
  covers: Cover[];
  coverOfPiece: Map<string, number>;
  coverages: Map<string, Coverage>;
  sights: Map<string, number>;
}

const key = (p: Vec2) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;

function coverageOf(ctx: Ctx, path: Vec2[]): Coverage {
  const k = path.map(key).join(";");
  let c = ctx.coverages.get(k);
  if (!c) {
    c = coverage(path, ctx.covers);
    ctx.coverages.set(k, c);
  }
  return c;
}

/** mm of `c` in sight when the covers in `later` are sewn after it (cached on the covers that matter). */
function sightLater(ctx: Ctx, c: Coverage, later: ReadonlySet<number>): number {
  const rel = new Set<number>();
  for (const o of c.over) for (const i of o) rel.add(i);
  const bits = [...rel]
    .sort((a, b) => a - b)
    .map((i) => (later.has(i) ? `${i}+` : `${i}-`))
    .join("");
  const k = `${c.path.map(key).join(";")}|${bits}`;
  let s = ctx.sights.get(k);
  if (s === undefined) {
    s = sightOf(c, (i) => later.has(i));
    ctx.sights.set(k, s);
  }
  return s;
}

/** Paths from p to q worth trying: straight, and turning once under each cover nearby. */
function pathsBetween(ctx: Ctx, p: Vec2, q: Vec2): Vec2[][] {
  const straight: Vec2[] = [p, q];
  const out: Vec2[][] = [straight];
  if (!ctx.model.params.hiddenRuns || dist(p, q) < 1e-9) return out;
  const d = dist(p, q);
  const turns: { len: number; w: Vec2; c: number }[] = [];
  ctx.covers.forEach((c, i) => {
    let best: { len: number; w: Vec2 } | null = null;
    for (const w of c.inner) {
      const len = dist(p, w) + dist(w, q);
      if (!best || len < best.len - 1e-9) best = { len, w };
    }
    if (best && best.len > d + 1e-6 && best.len <= 3 * d + 10)
      turns.push({ ...best, c: i });
  });
  turns.sort((a, b) => a.len - b.len || a.c - b.c);
  for (const t of turns.slice(0, 4)) out.push([p, t.w, q]);
  return out;
}

/** The cheapest connection from p (end of `prev`) to q, with the covers in `later` sewn after it. */
function connect(
  ctx: Ctx,
  p: Vec2,
  q: Vec2,
  prev: Piece | undefined,
  later: ReadonlySet<number>,
): { cost: Cost; step: Step | null } {
  const { params, sewThrough } = ctx.model;
  const d = dist(p, q);
  if (prev && (prev.trimAfter || prev.stopAfter))
    return {
      cost: { trims: 1, jumps: 0, sight: 0, travel: d },
      step: { kind: "jump", from: p, to: q, trim: true },
    };
  if (d < 1e-9) return { cost: ZERO, step: null };
  const threshold = prev?.minJump ?? sewThrough;
  const trim = d > threshold + 1e-9;
  let best: { cost: Cost; step: Step | null } = {
    cost: { trims: trim ? 1 : 0, jumps: trim ? 0 : 1, sight: 0, travel: d },
    step: { kind: "jump", from: p, to: q, trim },
  };
  for (const path of pathsBetween(ctx, p, q)) {
    const c = coverageOf(ctx, path);
    const sight = params.hiddenRuns ? sightLater(ctx, c, later) : c.length;
    // up to sewThrough: straight, always (what shows counts); longer: only if nothing shows
    if (c.length > sewThrough + 1e-9 && (!params.hiddenRuns || sight > 1e-9))
      continue;
    const cost = { trims: 0, jumps: 0, sight, travel: c.length };
    if (compare(cost, best.cost) < 0)
      best = { cost, step: { kind: "run", path, sight } };
  }
  return best;
}

// --- blocks ------------------------------------------------------------------------------------------

type Block = { fixed: Piece } | { pieces: Piece[]; spool: string };

function blocksOf(model: Model): Block[] {
  const out: Block[] = [];
  for (const p of model.pieces) {
    if (p.fixed) {
      out.push({ fixed: p });
      continue;
    }
    const last = out[out.length - 1];
    if (
      last &&
      "pieces" in last &&
      (last.spool === p.spool || model.params.colorOrder === "may")
    )
      last.pieces.push(p);
    else out.push({ pieces: [p], spool: p.spool });
  }
  // «may»: a block may hold several spools only if that adds no colour change; for now the pieces of
  // each block are regrouped by spool in their first order (never more colour changes than drawn)
  if (model.params.colorOrder === "may") {
    for (const b of out) {
      if (!("pieces" in b)) continue;
      const spools: string[] = [];
      for (const p of b.pieces)
        if (!spools.includes(p.spool)) spools.push(p.spool);
      if (spools.length > 1)
        return blocksOf({
          ...model,
          params: { ...model.params, colorOrder: "keep" },
        });
    }
  }
  return out;
}

/** A fixed piece sewn as drawn: from its start (or end 0) to its end (or end 1). */
function fixedEnds(p: Piece): { start: Vec2; end: Vec2; reverse: boolean } {
  const line =
    p.kind === "fill"
      ? (p.rings?.[0] ?? [])
      : p.kind === "run"
        ? (p.line ?? [])
        : p.rails
          ? p.rails[0].map(
              (a, i): Vec2 => [
                (a[0] + p.rails![1][i][0]) / 2,
                (a[1] + p.rails![1][i][1]) / 2,
              ],
            )
          : [];
  const first = line[0] ?? [0, 0];
  const last = line[line.length - 1] ?? first;
  return {
    start: p.start ?? first,
    end: p.end ?? (p.kind === "fill" ? first : last),
    reverse: false,
  };
}

// --- one block ---------------------------------------------------------------------------------------

interface UnitInfo {
  unit: Unit;
  walks: Walk[];
  /** Fill: points on its border, and the start and end set by hand (if kept). */
  border: Vec2[];
  manualStart: Vec2 | null;
  manualEnd: Vec2 | null;
  /** Cover indices of its pieces. */
  covers: number[];
  pieceIds: Set<string>;
}

interface State {
  order: number[];
  walk: number[];
}

function nearest(points: Vec2[], q: Vec2): Vec2 {
  let best = points[0];
  let bd = Infinity;
  for (const p of points) {
    const d = dist(p, q);
    if (d < bd - 1e-12) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function closestPair(a: Vec2[], b: Vec2[]): [Vec2, Vec2] {
  let best: [Vec2, Vec2] = [a[0], b[0]];
  let bd = Infinity;
  for (const p of a)
    for (const q of b) {
      const d = dist(p, q);
      if (d < bd - 1e-12) {
        bd = d;
        best = [p, q];
      }
    }
  return best;
}

interface Anchors {
  /** Where the thread is when the block starts (same spool before it), and the piece it comes from. */
  from: Vec2 | null;
  fromPiece?: Piece;
  /** Where the block must lead to, if anywhere. */
  to: Vec2 | null;
  /** Covers sewn after the block. */
  laterAfter: ReadonlySet<number>;
}

interface Priced {
  cost: Cost;
  steps: Step[];
  ends: Map<string, { start: Vec2; end: Vec2 }>;
  last: Vec2 | null;
  lastPiece?: Piece;
}

function evaluate(
  ctx: Ctx,
  infos: UnitInfo[],
  st: State,
  anchors: Anchors,
  withSteps: boolean,
): Priced {
  const n = st.order.length;
  // the covers sewn from position k on
  const suffix: Set<number>[] = new Array(n + 1);
  suffix[n] = new Set(anchors.laterAfter);
  for (let k = n - 1; k >= 0; k--) {
    suffix[k] = new Set(suffix[k + 1]);
    for (const c of infos[st.order[k]].covers) suffix[k].add(c);
  }
  // starts and ends
  const S: (Vec2 | null)[] = new Array(n).fill(null);
  const E: (Vec2 | null)[] = new Array(n).fill(null);
  for (let k = 0; k < n; k++) {
    const u = infos[st.order[k]];
    if (u.unit.kind === "walk") {
      const w = u.walks[st.walk[st.order[k]]];
      S[k] = w.start;
      E[k] = w.end;
    } else {
      if (u.manualStart) S[k] = u.manualStart;
      if (u.manualEnd) E[k] = u.manualEnd;
    }
  }
  let prevEnd: Vec2 | null = anchors.from;
  for (let k = 0; k < n; k++) {
    const u = infos[st.order[k]];
    if (u.unit.kind !== "fill") {
      prevEnd = E[k];
      continue;
    }
    if (!S[k]) S[k] = prevEnd ? nearest(u.border, prevEnd) : u.border[0];
    if (!E[k]) {
      if (k + 1 < n) {
        const v = infos[st.order[k + 1]];
        if (v.unit.kind === "fill" && !S[k + 1]) {
          const [a, b] = closestPair(u.border, v.border);
          E[k] = a;
          S[k + 1] = b;
        } else E[k] = nearest(u.border, S[k + 1]!);
      } else E[k] = anchors.to ? nearest(u.border, anchors.to) : S[k];
    }
    prevEnd = E[k];
  }
  // price
  let cost: Cost = { ...ZERO };
  const steps: Step[] = [];
  const ends = new Map<string, { start: Vec2; end: Vec2 }>();
  let at: Vec2 | null = anchors.from;
  let atPiece: Piece | undefined = anchors.fromPiece;
  for (let k = 0; k < n; k++) {
    const u = infos[st.order[k]];
    if (at) {
      const c = connect(ctx, at, S[k]!, atPiece, suffix[k]);
      cost = add(cost, c.cost);
      if (withSteps && c.step) steps.push(c.step);
    }
    if (u.unit.kind === "fill") {
      const p = u.unit.pieces[0];
      if (withSteps)
        steps.push({
          kind: "sew",
          piece: p.id,
          reverse: false,
          start: S[k]!,
          end: E[k]!,
        });
      ends.set(p.id, { start: S[k]!, end: E[k]! });
      atPiece = p;
    } else {
      const w = u.walks[st.walk[st.order[k]]];
      // covers of the unit's pieces still to be sewn, step by step
      const sewnAfter: number[][] = new Array(w.steps.length);
      let acc: number[] = [];
      for (let s = w.steps.length - 1; s >= 0; s--) {
        sewnAfter[s] = acc;
        const x = w.steps[s];
        if (x.kind === "sew") {
          const ci = ctx.coverOfPiece.get(x.piece);
          if (ci !== undefined) acc = [...acc, ci];
        }
      }
      for (let s = 0; s < w.steps.length; s++) {
        const x = w.steps[s];
        if (x.kind === "sew") {
          const path = x.path;
          if (withSteps)
            steps.push({
              kind: "sew",
              piece: x.piece,
              reverse: x.reverse,
              start: path[0],
              end: path[path.length - 1],
            });
          ends.set(x.piece, { start: path[0], end: path[path.length - 1] });
          atPiece = u.unit.pieces.find((p) => p.id === x.piece);
        } else {
          const later = new Set(suffix[k + 1]);
          for (const ci of sewnAfter[s]) later.add(ci);
          const c = coverageOf(ctx, x.path);
          const sight = sightLater(ctx, c, later);
          cost = add(cost, { trims: 0, jumps: 0, sight, travel: c.length });
          if (withSteps) steps.push({ kind: "run", path: x.path, sight });
        }
      }
    }
    at = E[k];
  }
  if (at && anchors.to) {
    const c = connect(ctx, at, anchors.to, atPiece, anchors.laterAfter);
    cost = add(cost, c.cost);
    if (withSteps && c.step) steps.push(c.step);
  }
  return { cost, steps, ends, last: at, lastPiece: atPiece };
}

/** The order respects the stacking: every piece after the pieces it lies on. */
function valid(infos: UnitInfo[], order: number[]): boolean {
  const pos = new Map<string, number>();
  order.forEach((ui, k) => infos[ui].pieceIds.forEach((id) => pos.set(id, k)));
  for (let k = 0; k < order.length; k++)
    for (const p of infos[order[k]].unit.pieces)
      for (const a of p.after ?? []) {
        const j = pos.get(a);
        if (j !== undefined && j > k) return false;
      }
  return true;
}

/** The walk of unit i that goes the other way (start and end swapped), if there is one. */
function reversedWalk(u: UnitInfo, v: number): number {
  if (u.unit.kind !== "walk") return v;
  const w = u.walks[v];
  const i = u.walks.findIndex(
    (x) => dist(x.start, w.end) < 1e-9 && dist(x.end, w.start) < 1e-9,
  );
  return i >= 0 ? i : v;
}

/** Greedy order from `first` (its walk `v`): each time, the cheapest next unit, stacking kept. */
function greedy(
  ctx: Ctx,
  infos: UnitInfo[],
  anchors: Anchors,
  first: number | null,
  firstWalk: number,
): State | null {
  const n = infos.length;
  const order: number[] = [];
  const left = new Set(infos.map((_, i) => i));
  const w = infos.map(() => 0);
  let at = anchors.from;
  let atPiece = anchors.fromPiece;
  const place = (i: number, v: number) => {
    order.push(i);
    left.delete(i);
    w[i] = v;
    const u = infos[i];
    if (u.unit.kind === "walk") {
      at = u.walks[v].end;
      const lastSew = [...u.walks[v].steps]
        .reverse()
        .find((s) => s.kind === "sew");
      atPiece = u.unit.pieces.find(
        (p) => lastSew && lastSew.kind === "sew" && p.id === lastSew.piece,
      );
    } else {
      at = u.manualEnd ?? (at ? nearest(u.border, at) : u.border[0]);
      atPiece = u.unit.pieces[0];
    }
  };
  if (first !== null) {
    if (!valid(infos, [first, ...[...left].filter((x) => x !== first)]))
      return null;
    place(first, firstWalk);
  }
  while (left.size) {
    let best: { i: number; v: number; cost: Cost } | null = null;
    const laterAll = new Set(anchors.laterAfter);
    for (const i of left) for (const c of infos[i].covers) laterAll.add(c);
    for (const i of [...left].sort((a, b) => a - b)) {
      if (!valid(infos, [...order, i, ...[...left].filter((x) => x !== i)]))
        continue;
      const u = infos[i];
      const options =
        u.unit.kind === "walk"
          ? u.walks.map((x, v) => ({ v, s: x.start }))
          : [
              {
                v: 0,
                s: u.manualStart ?? (at ? nearest(u.border, at) : u.border[0]),
              },
            ];
      for (const o of options) {
        const c = at ? connect(ctx, at, o.s, atPiece, laterAll).cost : ZERO;
        if (!best || compare(c, best.cost) < 0) best = { i, v: o.v, cost: c };
      }
    }
    if (!best) return null;
    place(best.i, best.v);
  }
  return order.length === n ? { order, walk: w } : null;
}

function searchBlock(ctx: Ctx, infos: UnitInfo[], anchors: Anchors): Priced {
  const n = infos.length;
  const starts: State[] = [
    { order: infos.map((_, i) => i), walk: infos.map(() => 0) },
  ];
  const g = greedy(ctx, infos, anchors, null, 0);
  if (g) starts.push(g);
  // small blocks: a greedy order from every unit first, in both directions
  if (n <= SMALL_BLOCK)
    for (let i = 0; i < n; i++)
      for (const v of new Set([0, reversedWalk(infos[i], 0)])) {
        const s = greedy(ctx, infos, anchors, i, v);
        if (s) starts.push(s);
      }

  let bestAll: { st: State; p: Priced } | null = null;
  const seen = new Set<string>();
  for (const s0 of starts) {
    const k0 = JSON.stringify(s0);
    if (seen.has(k0) || !valid(infos, s0.order)) continue;
    seen.add(k0);
    let st = { order: [...s0.order], walk: [...s0.walk] };
    let cur = evaluate(ctx, infos, st, anchors, false);
    const tryState = (cand: State): boolean => {
      if (!valid(infos, cand.order)) return false;
      const p = evaluate(ctx, infos, cand, anchors, false);
      if (compare(p.cost, cur.cost) < 0) {
        st = cand;
        cur = p;
        return true;
      }
      return false;
    };
    for (let round = 0; round < MAX_SEARCH_ROUNDS; round++) {
      let improved = false;
      // a unit's walk
      for (let i = 0; i < n; i++)
        for (let v = 0; v < infos[i].walks.length; v++)
          if (v !== st.walk[i])
            improved =
              tryState({
                order: st.order,
                walk: st.walk.map((x, j) => (j === i ? v : x)),
              }) || improved;
      // move a unit, in its walk or the other way round
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          if (a === b) continue;
          const o = [...st.order];
          const [x] = o.splice(a, 1);
          o.splice(b, 0, x);
          for (const v of new Set([
            st.walk[x],
            reversedWalk(infos[x], st.walk[x]),
          ]))
            improved =
              tryState({
                order: o,
                walk: st.walk.map((y, j) => (j === x ? v : y)),
              }) || improved;
        }
      // swap two units
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
          const o = [...st.order];
          [o[a], o[b]] = [o[b], o[a]];
          improved = tryState({ order: o, walk: st.walk }) || improved;
        }
      // sew a stretch backwards (2-opt): its units in reverse order, each the other way round
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
          const o = [
            ...st.order.slice(0, a),
            ...st.order.slice(a, b + 1).reverse(),
            ...st.order.slice(b + 1),
          ];
          const w = [...st.walk];
          for (const x of st.order.slice(a, b + 1))
            w[x] = reversedWalk(infos[x], st.walk[x]);
          improved = tryState({ order: o, walk: w }) || improved;
        }
      if (!improved) break;
    }
    if (!bestAll || compare(cur.cost, bestAll.p.cost) < 0)
      bestAll = { st, p: cur };
  }
  return evaluate(ctx, infos, bestAll!.st, anchors, true);
}

// --- the design ----------------------------------------------------------------------------------------

/** Every piece's start and end as drawn, and the end of a block sewn as drawn (fallback). */
function blockInfos(ctx: Ctx, pieces: Piece[]): UnitInfo[] {
  const keep = ctx.model.params.manualSE !== "override";
  return unitsOf(pieces).map((unit) => {
    const covers = unit.pieces.flatMap((p) =>
      ctx.coverOfPiece.has(p.id) ? [ctx.coverOfPiece.get(p.id)!] : [],
    );
    const pieceIds = new Set(unit.pieces.map((p) => p.id));
    if (unit.kind === "fill") {
      const p = unit.pieces[0];
      const ring = p.rings![0];
      const border = sample([...ring, ring[0]], BORDER_STEP).slice(0, -1);
      return {
        unit,
        walks: [],
        border,
        manualStart: keep ? (p.start ?? null) : null,
        manualEnd: keep ? (p.end ?? null) : null,
        covers,
        pieceIds,
      };
    }
    // a start set by hand on a column: that end sews first
    const forced = new Map<string, boolean>();
    if (keep)
      for (const p of unit.pieces) {
        const r = unit.roads.find((x) => x.piece === p.id);
        if (!r || !(p.start || p.end)) continue;
        const e0 = r.path[0];
        const e1 = r.path[r.path.length - 1];
        const reverse = p.start
          ? dist(p.start, e1) < dist(p.start, e0)
          : dist(p.end!, e0) < dist(p.end!, e1);
        forced.set(p.id, reverse);
      }
    let walks = walksOf(unit, forced);
    if (!walks.length) walks = [asDrawn(unit, (id) => forced.get(id) ?? false)];
    return {
      unit,
      walks,
      border: [],
      manualStart: null,
      manualEnd: null,
      covers,
      pieceIds,
    };
  });
}

/** The optimized route of a design model. */
export function optimizeModel(model: Model): Route {
  const covers: Cover[] = [];
  const coverOfPiece = new Map<string, number>();
  for (const p of model.pieces) {
    const c = coverOf(p, model.params);
    if (c) {
      coverOfPiece.set(p.id, covers.length);
      covers.push(c);
    }
  }
  const ctx: Ctx = {
    model,
    covers,
    coverOfPiece,
    coverages: new Map(),
    sights: new Map(),
  };
  const blocks = blocksOf(model);
  const steps: Step[] = [];
  const ends = new Map<string, { start: Vec2; end: Vec2 }>();
  let cost: Cost = { ...ZERO };
  let at: Vec2 | null = null;
  let atPiece: Piece | undefined;
  let spool: string | null = null;
  for (let b = 0; b < blocks.length; b++) {
    const blk = blocks[b];
    const laterAfter = new Set<number>();
    for (const x of blocks.slice(b + 1))
      if ("pieces" in x)
        for (const p of x.pieces)
          if (coverOfPiece.has(p.id)) laterAfter.add(coverOfPiece.get(p.id)!);
    const blkSpool = "fixed" in blk ? blk.fixed.spool : blk.spool;
    if (spool !== null && blkSpool !== spool) {
      steps.push({ kind: "color" });
      at = null;
      atPiece = undefined;
    }
    spool = blkSpool;
    if ("fixed" in blk) {
      const f = fixedEnds(blk.fixed);
      if (at) {
        const c = connect(ctx, at, f.start, atPiece, laterAfter);
        cost = add(cost, c.cost);
        if (c.step) steps.push(c.step);
      }
      steps.push({
        kind: "sew",
        piece: blk.fixed.id,
        reverse: false,
        start: f.start,
        end: f.end,
      });
      ends.set(blk.fixed.id, { start: f.start, end: f.end });
      at = f.end;
      atPiece = blk.fixed;
      continue;
    }
    const infos = blockInfos(ctx, blk.pieces);
    if (!infos.length) continue;
    const priced = searchBlock(ctx, infos, {
      from: at,
      fromPiece: atPiece,
      to: null,
      laterAfter,
    });
    cost = add(cost, priced.cost);
    steps.push(...priced.steps);
    for (const [k, v] of priced.ends) ends.set(k, v);
    at = priced.last;
    atPiece = priced.lastPiece;
  }
  return { steps, ends, cost };
}

/** mm of a step list's runs and jumps (for reports). */
export const travelOf = (steps: Step[]) =>
  steps.reduce(
    (s, x) =>
      s +
      (x.kind === "run"
        ? pathLength(x.path)
        : x.kind === "jump"
          ? dist(x.from, x.to)
          : 0),
    0,
  );
