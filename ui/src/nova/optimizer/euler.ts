// Module r (optimizer): the postman's walk of a unit (touching satins and runs), from a start S to an
// end E. Every piece is sewn exactly once; where the walk has to go over a road again it runs straight
// stitches along it, before the piece is sewn there, so the satin covers them (module b study,
// L-RPP-TC, and Ink/Stitch's «Auto-route satin columns», which goes down side branches with running
// stitches and sews them on the way back).
//
// 1. Parts of the unit joined only through the middle of a column: the cheapest joins (a minimum
//    spanning tree over the parts), walked as extra roads.
// 2. The nodes with an odd number of roads, with S and E: paired with the exact minimum-weight
//    matching (blossom.ts), each pair joined by its shortest path, walked again.
// 3. Hierholzer's walk from S; at each node the extra roads first, so that a run lies under the piece
//    sewn after it; on a road walked more than once, the passes before the last are runs, the last
//    sews the piece.
// Deterministic: fixed orders and tie-breaks everywhere.

import type { Vec2 } from "../../types";
import { Graph, minWeightMatching } from "./blossom";
import type { Road, Unit } from "./graph";
import { pathLength } from "./cover";

export type WalkStep =
  | { kind: "sew"; piece: string; reverse: boolean; path: Vec2[] }
  | { kind: "run"; under: string[]; path: Vec2[] };

export interface Walk {
  start: Vec2;
  end: Vec2;
  steps: WalkStep[];
  /** mm of runs inside the unit. */
  travel: number;
}

/** Above this many junctions, only the starts and ends among the odd nodes are tried. */
const ALL_PAIRS_UP_TO = 12;
/** At most this many walks per unit (the cheapest). */
const MAX_WALKS = 64;
/** Walks tried for each start and end (hierholzer's variants). */
const HIERHOLZER_VARIANTS = 4;

const um = (mm: number) => Math.round(mm * 1000);

/** Shortest roads between every two nodes (Floyd), with the roads to walk. */
function shortest(n: number, roads: Road[]) {
  const D = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  );
  const via: ({ road: number; from: number } | { mid: number } | null)[][] =
    Array.from({ length: n }, () => Array(n).fill(null));
  roads.forEach((r, k) => {
    const w = um(r.length);
    if (w < D[r.u][r.v]) {
      D[r.u][r.v] = D[r.v][r.u] = w;
      via[r.u][r.v] = { road: k, from: r.u };
      via[r.v][r.u] = { road: k, from: r.u };
    }
  });
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (D[i][k] + D[k][j] < D[i][j]) {
          D[i][j] = D[i][k] + D[k][j];
          via[i][j] = { mid: k };
        }
  const roadsOn = (i: number, j: number): number[] => {
    if (i === j) return [];
    const x = via[i][j]!;
    return "road" in x
      ? [x.road]
      : [...roadsOn(i, x.mid), ...roadsOn(x.mid, j)];
  };
  return { D, roadsOn };
}

interface Trail {
  road: number;
  from: number;
  to: number;
  extra: boolean;
}

/**
 * Hierholzer's walk over the multigraph of `edges` (road indices, extra copies marked) from S. The same
 * roads give different walks, which differ in what is sewn when (and so in what ends up in sight):
 * `variant` picks one (bit 0: extra copies last instead of first; bit 1: the roads at a node in the
 * other order).
 */
function hierholzer(
  n: number,
  roads: Road[],
  edges: { road: number; extra: boolean }[],
  S: number,
  variant = 0,
): Trail[] {
  const extrasLast = (variant & 1) !== 0;
  const adj: number[][] = Array.from({ length: n }, () => []);
  edges.forEach((e, i) => {
    const r = roads[e.road];
    adj[r.u].push(i);
    if (r.v !== r.u) adj[r.v].push(i);
  });
  if (variant & 2) for (const a of adj) a.reverse();
  const used = new Array(edges.length).fill(false);
  const stack: { node: number; t: Trail | null }[] = [{ node: S, t: null }];
  const out: Trail[] = [];
  while (stack.length) {
    const top = stack[stack.length - 1];
    let pick = -1;
    for (const i of adj[top.node]) {
      if (used[i]) continue;
      if (
        pick < 0 ||
        (edges[i].extra !== edges[pick].extra && edges[i].extra !== extrasLast)
      )
        pick = i;
    }
    if (pick >= 0) {
      used[pick] = true;
      const r = roads[edges[pick].road];
      const to = r.u === top.node ? r.v : r.u;
      stack.push({
        node: to,
        t: {
          road: edges[pick].road,
          from: top.node,
          to,
          extra: edges[pick].extra,
        },
      });
    } else {
      stack.pop();
      if (top.t) out.push(top.t);
    }
  }
  return out.reverse();
}

/**
 * The walks of a unit, one per start and end tried, cheapest first. `forced`: pieces whose direction
 * is set (true = sewn from end 1 to end 0); walks that sew one the other way are left out.
 */
export function walksOf(
  unit: Unit,
  forced: ReadonlyMap<string, boolean> = new Map(),
): Walk[] {
  const n = unit.nodes.length;
  const roads = unit.roads;
  const required = roads
    .map((r, k) => ({ r, k }))
    .filter((x) => x.r.piece !== undefined);
  if (!required.length) return [];
  const { D, roadsOn } = shortest(n, roads);

  // 1. join the parts that only touch through the middle of a column (minimum spanning tree)
  const comp = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number =>
    comp[x] === x ? x : (comp[x] = find(comp[x]));
  for (const { r } of required) comp[find(r.u)] = find(r.v);
  const used = new Set(required.flatMap(({ r }) => [r.u, r.v]));
  const extras: number[] = [];
  for (;;) {
    let best: { i: number; j: number; d: number } | null = null;
    for (const i of used)
      for (const j of used)
        if (
          find(i) !== find(j) &&
          D[i][j] < Infinity &&
          (!best ||
            D[i][j] < best.d ||
            (D[i][j] === best.d &&
              (i < best.i || (i === best.i && j < best.j))))
        )
          best = { i, j, d: D[i][j] };
    if (!best) break;
    for (const k of roadsOn(best.i, best.j)) {
      extras.push(k);
      comp[find(roads[k].u)] = find(roads[k].v);
    }
    comp[find(best.i)] = find(best.j);
  }
  const roots = new Set([...used].map(find));
  if (roots.size > 1) return []; // parts that cannot be reached inside the unit: not one walk

  // 2. odd nodes
  const deg = new Array(n).fill(0);
  for (const { r } of required) (deg[r.u]++, deg[r.v]++);
  for (const k of extras) (deg[roads[k].u]++, deg[roads[k].v]++);
  const odd = [...used].filter((i) => deg[i] % 2 === 1).sort((a, b) => a - b);
  const nodes = [...used].sort((a, b) => a - b);
  const pairs: [number, number][] = [];
  if (nodes.length <= ALL_PAIRS_UP_TO) {
    for (const s of nodes) for (const e of nodes) pairs.push([s, e]);
  } else if (odd.length) {
    for (const s of odd) for (const e of odd) if (s !== e) pairs.push([s, e]);
  } else for (const s of nodes) pairs.push([s, s]);

  const matchCache = new Map<
    string,
    { cost: number; pairs: [number, number][] }
  >();
  const matchOf = (set: number[]) => {
    const key = set.join(",");
    let m = matchCache.get(key);
    if (!m) {
      const G = new Graph();
      for (let a = 0; a < set.length; a++)
        for (let b = a + 1; b < set.length; b++)
          G.addEdge(a, b, D[set[a]][set[b]]);
      for (let a = 0; a < set.length; a++) G.addNode(a);
      const mm = set.length
        ? minWeightMatching(G).map(([a, b]): [number, number] => [
            set[Math.min(a, b)],
            set[Math.max(a, b)],
          ])
        : [];
      m = {
        cost: mm.reduce((s, [a, b]) => s + D[a][b], 0),
        pairs: mm.sort((x, y) => x[0] - y[0] || x[1] - y[1]),
      };
      matchCache.set(key, m);
    }
    return m;
  };

  const walks: { w: Walk; cost: number }[] = [];
  for (const [S, E] of pairs) {
    const set = new Set(odd);
    if (S !== E)
      for (const x of [S, E]) set.has(x) ? set.delete(x) : set.add(x);
    const odds = [...set].sort((a, b) => a - b);
    const m = matchOf(odds);
    if (!Number.isFinite(m.cost)) continue;
    const edges = [
      ...required.map(({ k }) => ({ road: k, extra: false })),
      ...extras.map((k) => ({ road: k, extra: true })),
    ];
    for (const [a, b] of m.pairs)
      for (const k of roadsOn(a, b)) edges.push({ road: k, extra: true });
    const seen = new Set<string>();
    for (let variant = 0; variant < HIERHOLZER_VARIANTS; variant++) {
      const trail = hierholzer(n, roads, edges, S, variant);
      if (trail.length !== edges.length || trail[trail.length - 1].to !== E)
        continue;
      const key = trail.map((t) => `${t.road}:${t.from}`).join(" ");
      if (seen.has(key)) continue;
      seen.add(key);
      // the last pass over a required road sews it; the passes before are runs under it
      const left = new Map<number, number>();
      for (const t of trail) left.set(t.road, (left.get(t.road) ?? 0) + 1);
      const steps: WalkStep[] = [];
      let ok = true;
      for (const t of trail) {
        const r = roads[t.road];
        const k = left.get(t.road)! - 1;
        left.set(t.road, k);
        const path =
          t.from === r.u && (r.u !== r.v || true)
            ? r.path
            : [...r.path].reverse();
        const sews = r.piece !== undefined && k === 0;
        if (sews) {
          const reverse = t.from !== r.u;
          if (forced.has(r.piece!) && forced.get(r.piece!) !== reverse)
            ok = false;
          steps.push({ kind: "sew", piece: r.piece!, reverse, path });
        } else {
          const under =
            r.piece !== undefined ? [r.piece] : r.under ? [r.under] : [];
          const last = steps[steps.length - 1];
          if (last && last.kind === "run") {
            last.path = [...last.path, ...path.slice(1)];
            for (const id of under)
              if (!last.under.includes(id)) last.under.push(id);
          } else steps.push({ kind: "run", under, path });
        }
      }
      if (!ok) continue;
      const travel = steps.reduce(
        (s, x) => s + (x.kind === "run" ? pathLength(x.path) : 0),
        0,
      );
      walks.push({
        w: { start: unit.nodes[S], end: unit.nodes[E], steps, travel },
        cost: m.cost + extras.reduce((s, k) => s + um(roads[k].length), 0),
      });
    }
  }
  walks.sort((a, b) => a.cost - b.cost);
  return walks.slice(0, MAX_WALKS).map((x) => x.w);
}

/** The unit sewn as drawn: its pieces in their order and direction, joined by straight runs. */
export function asDrawn(
  unit: Unit,
  reverseOf: (id: string) => boolean = () => false,
): Walk {
  const steps: WalkStep[] = [];
  for (const p of unit.pieces) {
    const r = unit.roads.find((x) => x.piece === p.id);
    if (!r) continue;
    const reverse = reverseOf(p.id);
    const path = reverse ? [...r.path].reverse() : r.path;
    const prev = steps[steps.length - 1];
    if (prev)
      steps.push({
        kind: "run",
        under: [],
        path: [prev.path[prev.path.length - 1], path[0]],
      });
    steps.push({ kind: "sew", piece: p.id, reverse, path });
  }
  const first = steps[0]?.path[0] ?? [0, 0];
  const lastPath = steps[steps.length - 1]?.path ?? [first];
  const travel = steps.reduce(
    (s, x) => s + (x.kind === "run" ? pathLength(x.path) : 0),
    0,
  );
  return { start: first, end: lastPath[lastPath.length - 1], steps, travel };
}
