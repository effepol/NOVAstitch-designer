// Module r: the optimizer with the engine in the loop (contract rev 1902). Every choice is tried on
// the engine's real plan and measured with the bench's measure (planMeasure.ts); it is kept only if
// the real plan gets better by the criterion (trims, jumps, straight stitch in sight) and never puts
// more stitch over columns already sewn.
//
// First move: a trim of the real plan replaced by a passage under what is sewn after it (a running
// object -rpN routed on a grid through the shapes still to be sewn, the way module m's routeTo goes
// through a group's pieces): its stitches are covered where it runs inside them, in sight only across
// the fabric between them, never over what is already sewn.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { better, measurePlan, type PlanMeasure } from "./planMeasure";
import { machineOf, passage } from "./doc";
import { MACHINE } from "./graph";

/** Rev 2305 (human decision-maker): thread in sight costs 100 per mm of travel, for every move (strada A's judge, W.sight,
 *  and the way under the shapes here, `fabric`): one definition. */
export const SIGHT_PER_MM = 100;
/** Rev 2309: the way under the shapes keeps its runs across the fabric this much under «Cucitura dritta fino a» (mm): the
 *  grid's cells (R = 0.25 mm, a diagonal 0.35 mm) make the stitched stretch a little longer than the run counted on
 *  them. The plan is measured after all the same (better(), the threshold): the margin only spares trials. */
export const FABRIC_MARGIN = 0.4;

export type Planner = (doc: StitchDocument) => PlanData;

export interface EngineStep {
  what: string;
  before: PlanMeasure;
  after: PlanMeasure;
}

export interface EngineOutcome {
  doc: StitchDocument;
  before: PlanMeasure;
  after: PlanMeasure;
  steps: EngineStep[];
  /** Plans the engine made. */
  tries: number;
}

/** Stitch length of a passage between separate shapes (contract rev 1900; inside one, 2 mm, was never used: rev 2191). */
export const STITCH_BETWEEN = 2.5;

const TOL = 0.05;

interface Shape {
  k: number;
  box: [number, number, number, number];
  test: (q: Vec2) => boolean;
}

function inPoly(q: Vec2, poly: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (
      yi > q[1] !== yj > q[1] &&
      q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi
    )
      c = !c;
  }
  return c;
}

function segDist(q: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L
    ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L))
    : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}
/** On the edge of a ring (within TOL): inside, for the bench's measure. */
const onEdge = (q: Vec2, ring: Vec2[]) =>
  ring.some((a, i) => segDist(q, a, ring[(i + 1) % ring.length]) <= TOL);

/** The covering shapes of the design (as the bench sees them, edge included), with their boxes. */
function shapes(objects: readonly DesignObject[]): Shape[] {
  const out: Shape[] = [];
  const boxOf = (pts: Vec2[]): [number, number, number, number] => {
    let b: [number, number, number, number] = [
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
    ];
    for (const p of pts)
      b = [
        Math.min(b[0], p[0]),
        Math.min(b[1], p[1]),
        Math.max(b[2], p[0]),
        Math.max(b[3], p[1]),
      ];
    return [b[0] - TOL, b[1] - TOL, b[2] + TOL, b[3] + TOL];
  };
  const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  objects.forEach((o, k) => {
    const type = o.stitch.type as string;
    if (type === "satin" || type === "layered3d") {
      const r = [...o.paths]
        .sort((a, b) => b.nodes.length - a.nodes.length)
        .slice(0, 2)
        .map((p) => p.nodes.map((n) => n.p));
      if (r.length < 2) return;
      let [a, b] = r;
      if (
        d2(a[0], b[0]) + d2(a[a.length - 1], b[b.length - 1]) >
        d2(a[0], b[b.length - 1]) + d2(a[a.length - 1], b[0])
      )
        b = [...b].reverse();
      const poly = [...a, ...[...b].reverse()];
      out.push({
        k,
        box: boxOf(poly),
        test: (q) => inPoly(q, poly) || onEdge(q, poly),
      });
    } else if (type === "fill") {
      const rings = o.paths.map((sp) => sp.nodes.map((n) => n.p));
      out.push({
        k,
        box: boxOf(rings.flat()),
        test: (q) =>
          rings.reduce((c, ring) => c !== inPoly(q, ring), false) ||
          rings.some((ring) => onEdge(q, ring)),
      });
    }
  });
  return out;
}

/**
 * A way from a to b on a grid of `R` mm: inside shapes sewn after `after` (object index) at cost 1,
 * across the fabric at cost `fabric` and never more than `maxFabric` mm of it in one go (rev 1891: a
 * stretch in sight longer than «Cucitura dritta fino a» is a trim), never inside a shape sewn up to
 * `after` (save within `free` mm of the two ends, which lie on the shapes they leave and reach).
 * Null: none.
 */
export function routeUnder(
  objects: readonly DesignObject[],
  after: number,
  a: Vec2,
  b: Vec2,
  opts: { fabric?: number; maxFabric?: number; R?: number; free?: number } = {},
): Vec2[] | null {
  const fabric = opts.fabric ?? SIGHT_PER_MM;
  const R = opts.R ?? 0.25;
  const U = R / 2; // the unit of a run across the fabric: a straight step is 2, a diagonal one 3
  // no cap (Infinity): one state per cell, the run across the fabric is not followed
  const maxFabric = opts.maxFabric ?? MACHINE.sewThrough - FABRIC_MARGIN;
  const capped = Number.isFinite(maxFabric);
  const limit = capped ? Math.floor(maxFabric / U) : Infinity;
  const K = capped ? limit + 1 : 1;
  const all = shapes(objects);
  const free = opts.free ?? 0.3;
  // the cover is looked for on the whole design (rev 1904): near the two ends first, then everywhere
  const whole = all.reduce(
    (w, s) => [
      Math.min(w[0], s.box[0]),
      Math.min(w[1], s.box[1]),
      Math.max(w[2], s.box[2]),
      Math.max(w[3], s.box[3]),
    ],
    [
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
    ],
  );
  for (const margin of [4, 12, Infinity]) {
    const x0 =
      margin === Infinity ? whole[0] - 1 : Math.min(a[0], b[0]) - margin;
    const y0 =
      margin === Infinity ? whole[1] - 1 : Math.min(a[1], b[1]) - margin;
    const x1 =
      margin === Infinity ? whole[2] + 1 : Math.max(a[0], b[0]) + margin;
    const y1 =
      margin === Infinity ? whole[3] + 1 : Math.max(a[1], b[1]) + margin;
    const W = Math.ceil((x1 - x0) / R) + 1;
    const H = Math.ceil((y1 - y0) / R) + 1;
    const box: [number, number, number, number] = [
      x0,
      y0,
      x0 + W * R,
      y0 + H * R,
    ];
    const near = all.filter(
      (s) =>
        !(
          s.box[0] > box[2] ||
          s.box[2] < box[0] ||
          s.box[1] > box[3] ||
          s.box[3] < box[1]
        ),
    );
    const centre = (k: number): Vec2 => [
      x0 + (k % W) * R,
      y0 + Math.floor(k / W) * R,
    ];
    const costs = new Float64Array(W * H).fill(-1);
    const costAt = (x: Vec2): number => {
      let later = false;
      for (const s of near) {
        if (
          x[0] < s.box[0] ||
          x[0] > s.box[2] ||
          x[1] < s.box[1] ||
          x[1] > s.box[3] ||
          !s.test(x)
        )
          continue;
        if (s.k <= after) {
          if (
            Math.hypot(x[0] - a[0], x[1] - a[1]) > free &&
            Math.hypot(x[0] - b[0], x[1] - b[1]) > free
          )
            return Infinity;
        } else later = true;
      }
      return later ? 1 : fabric;
    };
    const cost = (k: number) =>
      costs[k] < 0 ? (costs[k] = costAt(centre(k))) : costs[k];
    const cellOf = (x: Vec2) =>
      Math.round((x[1] - y0) / R) * W + Math.round((x[0] - x0) / R);
    const s0 = cellOf(a);
    const goal = cellOf(b);
    // states: cell × the run across the fabric that leads to it
    const dist = new Float64Array(W * H * K).fill(Infinity);
    const from = new Int32Array(W * H * K).fill(-1);
    dist[s0 * K] = 0;
    const heap: [number, number][] = [[0, s0 * K]];
    const push = (e: [number, number]) => {
      heap.push(e);
      for (let i = heap.length - 1; i > 0; ) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = (): [number, number] => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ; ) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    let end = -1;
    while (heap.length) {
      const [d, st] = pop();
      if (d > dist[st]) continue;
      const k = Math.floor(st / K);
      const run = st % K;
      if (k === goal) {
        end = st;
        break;
      }
      const cx = k % W;
      const cy = Math.floor(k / W);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (
            (!dx && !dy) ||
            cx + dx < 0 ||
            cx + dx >= W ||
            cy + dy < 0 ||
            cy + dy >= H
          )
            continue;
          const m = k + dy * W + dx;
          const c = cost(m);
          if (c === Infinity) continue;
          const nrun = !capped
            ? 0
            : c === fabric
              ? run + (dx && dy ? 3 : 2)
              : 0;
          if (nrun > limit) continue;
          const ns = m * K + nrun;
          const nd = d + c * Math.hypot(dx, dy);
          if (nd < dist[ns]) {
            dist[ns] = nd;
            from[ns] = st;
            push([nd, ns]);
          }
        }
    }
    if (end < 0) continue;
    const cells: number[] = [];
    for (let st = end; st >= 0; st = from[st])
      cells.unshift(Math.floor(st / K));
    const pts: Vec2[] = [a, ...cells.slice(1, -1).map(centre), b];
    // the cost of the way so far, point by point
    const acc: number[] = [0];
    for (let i = 1; i < pts.length; i++) {
      const c = cost(cells[i]);
      acc.push(
        acc[i - 1] +
          (c === Infinity ? 1 : c) *
            Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]),
      );
    }
    // a straight stretch costing no more than the way it replaces, with no longer run across the fabric
    const line = (p: Vec2, q: Vec2): number => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.max(1, Math.ceil(L / 0.1));
      let sum = 0;
      let run = 0;
      for (let k = 0; k < n; k++) {
        const c = costAt([
          p[0] + ((q[0] - p[0]) * (k + 0.5)) / n,
          p[1] + ((q[1] - p[1]) * (k + 0.5)) / n,
        ]);
        if (c === Infinity) return Infinity;
        run = c === fabric ? run + L / n : 0;
        if (run > limit * U) return Infinity;
        sum += (c * L) / n;
      }
      return sum;
    };
    const out: Vec2[] = [a];
    for (let i = 0; i < pts.length - 1; ) {
      let k = pts.length - 1;
      while (k > i + 1 && line(pts[i], pts[k]) > acc[k] - acc[i] + 1e-6) k--;
      out.push(pts[k]);
      i = k;
    }
    return out;
  }
  return null;
}

/** The first and last stitch (any but commands) of each object in the plan. */
export function ends(plan: PlanData): {
  first: Map<number, Vec2>;
  last: Map<number, Vec2>;
} {
  const first = new Map<number, Vec2>();
  const last = new Map<number, Vec2>();
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & 31) continue;
    const k = plan.objects[i];
    const p: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
    if (!first.has(k)) first.set(k, p);
    last.set(k, p);
  }
  return { first, last };
}

/** The design improved with the engine in the loop. */
export function optimizeOnEngine(
  doc: StitchDocument,
  plan: Planner,
  opts: {
    maxRounds?: number;
    log?: (s: string) => void;
    /** The longest run across the fabric in one go (mm); Infinity: no cap. */
    maxFabric?: number;
    /** How near its two ends a passage may cross what is already sewn (mm). */
    free?: number;
    /** Whether the plan a is kept over b; default: better() with «Cucitura dritta fino a». */
    accept?: (a: PlanMeasure, b: PlanMeasure) => boolean;
  } = {},
): EngineOutcome {
  let tries = 0;
  const judge = (d: StitchDocument) => {
    tries++;
    const p = plan(d);
    return { plan: p, m: measurePlan(d.objects, p) };
  };
  const sewThrough = machineOf(doc).sewThrough;
  const start = judge(doc);
  let cur = { doc, ...start };
  const steps: EngineStep[] = [];
  const counts = new Map<string, number>();
  for (let round = 0; round < (opts.maxRounds ?? 4); round++) {
    let moved = false;
    const links = (cur.plan.links ?? []).filter(
      (l) => l.kind === "trim" && !l.manual,
    );
    // the longest first: the ones a passage saves the most on
    links.sort(
      (x, y) =>
        Math.hypot(y.end[0] - y.start[0], y.end[1] - y.start[1]) -
        Math.hypot(x.end[0] - x.start[0], x.end[1] - x.start[1]),
    );
    for (const l of links) {
      const objs = cur.doc.objects;
      const fromId = objs[l.from]?.id;
      const toId = objs[l.to]?.id;
      // the plan has moved on since the links were read: find them again
      const fi = cur.doc.objects.findIndex((o) => o.id === fromId);
      const ti = cur.doc.objects.findIndex((o) => o.id === toId);
      if (fi < 0 || ti !== fi + 1) continue;
      const e = ends(cur.plan);
      const a = e.last.get(fi);
      const b = e.first.get(ti);
      if (!a || !b) continue;
      const way = routeUnder(cur.doc.objects, fi, a, b, {
        // rev 2309: «Cucitura dritta fino a» of the design less the grid's margin (before: also never over 2.6 mm, the
        // default 3 written as a number)
        maxFabric: opts.maxFabric ?? sewThrough - FABRIC_MARGIN,
        free: opts.free,
      });
      if (!way) {
        opts.log?.(`${fromId} → ${toId}: no way`);
        continue;
      }
      const from = cur.doc.objects[fi];
      const n = (counts.get(from.id) ?? 0) + 1;
      const rp = passage(
        from,
        n,
        way,
        cur.doc.objects[ti].thread,
        STITCH_BETWEEN,
      );
      const next: StitchDocument = {
        ...cur.doc,
        objects: [
          ...cur.doc.objects.slice(0, fi + 1),
          rp,
          ...cur.doc.objects.slice(fi + 1),
        ],
      };
      const j = judge(next);
      if (opts.log)
        opts.log(
          `${from.id} → ${cur.doc.objects[ti].id}: ${Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1)} mm, way ${way.length} pts; trims ${cur.m.trims} → ${j.m.trims}, jumps ${cur.m.jumps.length} → ${j.m.jumps.length}, sight ${cur.m.sight.toFixed(1)} → ${j.m.sight.toFixed(1)}, over ${cur.m.over.toFixed(1)} → ${j.m.over.toFixed(1)}, longest in sight ${j.m.longestSight.toFixed(1)}`,
        );
      if (
        opts.accept ? opts.accept(j.m, cur.m) : better(j.m, cur.m, sewThrough)
      ) {
        counts.set(from.id, n);
        steps.push({ what: `passage ${rp.id}`, before: cur.m, after: j.m });
        cur = { doc: next, ...j };
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { doc: cur.doc, before: start.m, after: cur.m, steps, tries };
}
