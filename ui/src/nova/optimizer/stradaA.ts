// Module r: «Ottimizza disegno» on strada A (contract rev 1919-1920, stage 1 of the porting): the study model of
// module b's bench (studi/percorsi-ottimizzati/r/strada-A/codice/ottimizza.mjs) in the program, on any design.
//
// The map: every satin column of the design is a road to sew, cut into pieces of ~1 mm along its centre line
// (the middle of its two rails, 24 points, as postman.ts draws it); its ends meet where they coincide (0.01 mm),
// and a column's end on another column's middle cuts that one there (0.9 mm). Between any two points up to 3 mm
// apart a straight move: covered when columns lie all along it (free if they are sewn after it), in sight
// otherwise; farther, only between column ends, with a trim. A column may be walked more than once: the walks
// before the last are hidden runs under it, the last sews it; so a column can be sewn in several visits.
//
// The calculation (the postman's, as in the study):
// 1. the pieces joined with the cheapest walks (a tree), then the odd nodes paired exactly (blossom.ts, the same
//    matching as NetworkX), two of them left open: the start and the end;
// 2. Euler walks from either end, the choices shuffled with a fixed seed; the walk with the fewest «late» moves
//    is kept: a covered move whose cover is sewn before it, or a line over columns already sewn longer than
//    OVER (the bench's metro: the stitches leaving a column, up to RUNLEN mm each, counted whole);
// 3. the late moves priced again as in sight, and solved again (rounds), the best by the criterion kept.
// The route comes out in the study's format (Route), and postman.ts makes it visits and passages.

import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { Graph, minWeightMatching } from "./blossom";
import { linksOf } from "./doc";
import { lettersMaps } from "../font-creator/letterMap";
import { asStretches, centre, rails, rowSnap, translate, type EngineCentre, type Route, type RouteItem } from "./postman";

export interface StradaAParams {
  /** Rounds of «solve, price the late moves again» (the study ran up to 200). */
  rounds?: number;
  /** Euler walks tried per round. */
  tries?: number;
  /** Straight stitch over columns already sewn allowed up to this, in one line (mm). */
  over?: number;
}

export interface StradaAResult {
  route: Route;
  /** The model's numbers of the route kept. */
  tot: Record<string, number>;
  /** Milliseconds per phase, and rounds run. */
  timing: Record<string, number>;
  /** Map size. */
  nodes: number;
  /** The moves between pieces with the model's own kind (trim, sight, covered, overOk, overNo), for the report. */
  moves: { kind: string; w: number; a: Vec2; b: Vec2 }[];
}

const STEP = 1; // mm between nodes along a column
const TRIM = 3; // mm: the machine's trim distance
const NODE_TOL = 0.01; // column ends this close are one node
const TOL = 0.9; // a column's end this close to another's middle cuts it there
const RUNLEN = 2; // mm: the longest stitch of a passage
const JOINT = 0.35; // at a joint the visit sewn first reaches one row past it
const W = { trim: 1e5, jump: 1e3, sight: 100 };

const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plen = (pl: Vec2[]) => pl.slice(1).reduce((s, p, i) => s + d2(p, pl[i]), 0);

interface Node { p: Vec2; junction?: boolean }
interface Seg { sid: number; u: number; v: number; w: number; pl: Vec2[]; col: string; kind: "satin" }
interface Conn {
  u: number; v: number; w: number; key: string; pl: Vec2[];
  kind: "trim" | "same" | "covered" | "sight" | "overNo";
  cost: number; cov: number[][] | null; gap?: boolean;
}
type Edge = Seg | Conn;
interface Item {
  e: Edge; from: number; to: number; line: Vec2[];
  kind: string; hidden?: boolean; exit?: Vec2; key?: string; w: number; sid?: number; col?: string; cov?: number[][] | null;
}
interface Sat { id: string; x: Vec2[]; y: Vec2[]; poly: Vec2[]; bb: [number, number, number, number]; segs: number[] }

const inside = (q: Vec2, poly: Vec2[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > q[1] !== yj > q[1] && q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
function nearEdge(q: Vec2, poly: Vec2[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i], p1 = poly[(i + 1) % poly.length], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l)) : 0;
    if (Math.hypot(q[0] - p0[0] - u * dx, q[1] - p0[1] - u * dy) <= 0.05) return true;
  }
  return false;
}
function proj(q: Vec2, pl: Vec2[]): Vec2 {
  let best = pl[0], bd = Infinity;
  for (let i = 1; i < pl.length; i++) {
    const p0 = pl[i - 1], p1 = pl[i], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l)) : 0;
    const r: Vec2 = [p0[0] + u * dx, p0[1] + u * dy], dd = d2(q, r);
    if (dd < bd) (bd = dd), (best = r);
  }
  return best;
}

/** A small binary heap of (cost, node). */
/** A binary min-heap of (cost, node) in typed arrays: the shortest paths are most of a round's time. */
class Heap {
  private c = new Float64Array(1024);
  private n = new Int32Array(1024);
  size = 0;
  push(c: number, n: number) {
    if (this.size === this.c.length) {
      const c2 = new Float64Array(this.size * 2), n2 = new Int32Array(this.size * 2);
      c2.set(this.c); n2.set(this.n); this.c = c2; this.n = n2;
    }
    const C = this.c, M = this.n;
    let i = this.size++;
    while (i > 0) { const p = (i - 1) >> 1; if (C[p] <= c) break; C[i] = C[p]; M[i] = M[p]; i = p; }
    C[i] = c; M[i] = n;
  }
  /** Pops the top; its cost and node are then in topCost and topNode. */
  topCost = 0;
  topNode = 0;
  pop() {
    const C = this.c, M = this.n;
    this.topCost = C[0]; this.topNode = M[0];
    const k = --this.size;
    if (k > 0) {
      const c = C[k], n = M[k];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mc = c;
        if (l < k && C[l] < mc) { m = l; mc = C[l]; }
        if (r < k && C[r] < mc) { m = r; mc = C[r]; }
        if (m === i) break;
        C[i] = C[m]; M[i] = M[m]; i = m;
      }
      C[i] = c; M[i] = n;
    }
  }
}

/** The strada A route of a design's satin columns (one thread; the columns in the order given). */
export function stradaA(satins: readonly DesignObject[], p: StradaAParams = {}): StradaAResult | null {
  const t0 = Date.now();
  const OVER = p.over ?? 0.8;
  const timing: Record<string, number> = {};
  // --- 1. the map ---------------------------------------------------------------------------------
  type Col = { pl: Vec2[]; id: string; u?: number; v?: number; w?: number };
  let edges: Col[] = [];
  for (const o of satins) { const c = centre(o); if (c) edges.push({ pl: c, id: o.id }); }
  if (!edges.length) return null;
  // T junctions: a column's end on another column's middle splits that one there
  for (let pass = 0; pass < 3; pass++) {
    const next: Col[] = [];
    for (const e of edges) {
      let cut: number | null = null;
      for (const f of edges) {
        if (f === e) continue;
        for (const q of [f.pl[0], f.pl[f.pl.length - 1]])
          for (let i = 2; i < e.pl.length - 2; i++) if (d2(q, e.pl[i]) < TOL && cut === null) cut = i;
      }
      if (cut !== null) next.push({ ...e, pl: e.pl.slice(0, cut + 1) }, { ...e, pl: e.pl.slice(cut) });
      else next.push(e);
    }
    if (next.length === edges.length) break;
    edges = next;
  }
  const nodes: Node[] = [];
  const nodeOf = (q: Vec2) => {
    for (let i = 0; i < nodes.length; i++) if (d2(nodes[i].p, q) < NODE_TOL) return i;
    nodes.push({ p: q, junction: true });
    return nodes.length - 1;
  };
  for (const e of edges) (e.u = nodeOf(e.pl[0])), (e.v = nodeOf(e.pl[e.pl.length - 1])), (e.w = plen(e.pl));
  const segs: Seg[] = [];
  for (const e of edges) {
    let prev = e.u!, acc: Vec2[] = [e.pl[0]], len = 0;
    for (let q = 1; q < e.pl.length; q++) {
      len += d2(e.pl[q], e.pl[q - 1]); acc.push(e.pl[q]);
      const last = q === e.pl.length - 1;
      if (last || len >= STEP) {
        const v = last ? e.v! : nodes.push({ p: e.pl[q] }) - 1;
        segs.push({ sid: segs.length, u: prev, v, w: len, pl: acc, col: e.id, kind: "satin" });
        prev = v; acc = [e.pl[q]]; len = 0;
      }
    }
  }
  const N = nodes.length;
  // satin outlines, for «is it covered?»
  const sat: Sat[] = [];
  for (const o of satins) {
    const r = rails(o);
    if (!r) continue;
    const [x, y] = r;
    const poly = [...x, ...[...y].reverse()];
    const bb = poly.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    sat.push({ id: o.id, x, y, poly, bb, segs: segs.filter((s) => s.col === o.id).map((s) => s.sid) });
  }
  const segNear = (q: Vec2, ids: number[]) => { let b = -1, bd = Infinity; for (const k of ids) for (const c of segs[k].pl) { const dd = d2(c, q); if (dd < bd) (bd = dd), (b = k); } return b; };
  /** For each sample along a→b, the column pieces that would cover it (null if one is not covered). */
  const covers = (a: Vec2, b: Vec2): number[][] | null => {
    const out: number[][] = [];
    for (let t = 0.1; t < 0.95; t += 0.2) {
      const q: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const c: number[] = [];
      for (const s of sat) if (q[0] >= s.bb[0] && q[0] <= s.bb[2] && q[1] >= s.bb[1] && q[1] <= s.bb[3] && inside(q, s.poly)) c.push(segNear(q, s.segs));
      if (!c.length) return null;
      out.push(c);
    }
    return out;
  };
  /** Whether q, at step t, lies on a column sewn before (the one just finished: «jf», another: «other»). */
  const overKind = (q: Vec2, t: number, sewnAt: Map<number, number>, jfCol: string | null): "jf" | "other" | null => {
    let jf = false, other = false;
    for (const s of sat) {
      if (!(q[0] >= s.bb[0] - 0.05 && q[0] <= s.bb[2] + 0.05 && q[1] >= s.bb[1] - 0.05 && q[1] <= s.bb[3] + 0.05)) continue;
      if (!(inside(q, s.poly) || nearEdge(q, s.poly))) continue;
      let st = sewnAt.get(segNear(q, s.segs)) ?? Infinity;
      if (st > t && JOINT > 0) for (const k of s.segs) { const sk = sewnAt.get(k); if (sk !== undefined && sk < t && segs[k].pl.some((c) => d2(c, q) <= JOINT)) { st = sk; break; } }
      if (st > t) return null;
      if (st < t) { if (s.id === jfCol) jf = true; else other = true; }
    }
    return other ? "other" : jf ? "jf" : null;
  };
  timing.map = Date.now() - t0;

  // --- 2. the straight moves (any two nodes up to 3 mm; farther: column end to column end, with a trim) ----
  const t1 = Date.now();
  // a grid, so that only nearby nodes are paired
  const G = new Map<string, number[]>();
  const cell = (q: Vec2) => `${Math.floor(q[0] / TRIM)},${Math.floor(q[1] / TRIM)}`;
  nodes.forEach((n, i) => { const k = cell(n.p); (G.get(k) ?? G.set(k, []).get(k)!).push(i); });
  const near = (i: number) => {
    const [cx, cy] = [Math.floor(nodes[i].p[0] / TRIM), Math.floor(nodes[i].p[1] / TRIM)];
    const out: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of G.get(`${cx + dx},${cy + dy}`) ?? []) if (j > i) out.push(j);
    return out;
  };
  const baseConns: { u: number; v: number; w: number; key: string; pl: Vec2[]; cov: number[][] | null; trim?: boolean }[] = [];
  for (let i = 0; i < N; i++) for (const j of near(i)) {
    const a = nodes[i].p, b = nodes[j].p, dd = d2(a, b);
    if (dd > TRIM) continue;
    baseConns.push({ u: i, v: j, w: dd, key: `${i}-${j}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b) });
  }
  const junctions = nodes.flatMap((n, i) => (n.junction ? [i] : []));
  for (let x = 0; x < junctions.length; x++) for (let y = x + 1; y < junctions.length; y++) {
    const i = junctions[x], j = junctions[y], dd = d2(nodes[i].p, nodes[j].p);
    if (dd > TRIM) baseConns.push({ u: Math.min(i, j), v: Math.max(i, j), w: dd, key: `${Math.min(i, j)}-${Math.max(i, j)}`, pl: [nodes[i].p, nodes[j].p], cov: null, trim: true });
  }
  timing.moves = Date.now() - t1;

  const priced = (LATE: Set<string>): Conn[] => baseConns.map((c) => {
    if (c.trim) return { ...c, kind: "trim", cost: W.trim + c.w };
    if (c.w < 1e-6) return { ...c, kind: "same", cost: 0 };
    const over = LATE.has(c.key);
    if (over && c.w > OVER) return { ...c, kind: "overNo", cost: W.trim + c.w };
    const ok = !!c.cov && !over;
    return { ...c, kind: ok ? "covered" : "sight", cost: ok ? c.w : W.sight + c.w };
  });

  // --- judging a walk: which pass sews each piece; the late moves --------------------------------------
  const judge = (route: Item[]): string[] => {
    for (const e of route) if (e.kind !== "satin") delete e.exit;
    const left = new Map<number, number>();
    for (const e of route) if (e.kind === "satin") left.set(e.sid!, (left.get(e.sid!) ?? 0) + 1);
    const sewnAt = new Map<number, number>();
    route.forEach((e, t) => { if (e.kind === "satin") { const n = left.get(e.sid!)!; left.set(e.sid!, n - 1); e.hidden = n > 1; if (!e.hidden) sewnAt.set(e.sid!, t); } });
    const late: string[] = [];
    route.forEach((e, t) => { if (e.kind === "covered" && !e.cov!.every((c) => c.some((sid) => (sewnAt.get(sid) ?? -1) > t))) late.push(e.key!); });
    // a line over columns already sewn longer than OVER: every move in it is late
    let pts: Vec2[] = [], keys = new Set<string>(), gap = 0, jfCol: string | null = null, exitPt: [Vec2, Vec2] | null = null;
    const close = () => { if (pts.length) { let L = 0; for (const a of pts) for (const b of pts) L = Math.max(L, d2(a, b)); if (L > OVER + 1e-9) late.push(...keys); } pts = []; keys = new Set(); gap = 0; };
    route.forEach((e, t) => {
      if (e.kind === "satin" && !e.hidden) { close(); jfCol = e.col!; const s = sat.find((x) => x.id === e.col); const end = e.line[e.line.length - 1]; exitPt = s ? [proj(end, s.x), proj(end, s.y)] : null; return; }
      let l = e.line;
      if (exitPt) { const nx = l.find((q) => d2(q, l[0]) > 0.05) ?? l[l.length - 1]; const r = d2(exitPt[0], nx) <= d2(exitPt[1], nx) ? exitPt[0] : exitPt[1]; l = [r, ...l.slice(1)]; if (l.length === 1) l.push(nx); e.exit = r; }
      exitPt = null;
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i], L = d2(a, b), ns = Math.max(1, Math.ceil(L / RUNLEN - 1e-9));
        for (let k = 0; k < ns; k++) {
          const sa: Vec2 = [a[0] + ((b[0] - a[0]) * k) / ns, a[1] + ((b[1] - a[1]) * k) / ns], sb: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / ns, a[1] + ((b[1] - a[1]) * (k + 1)) / ns], Ls = L / ns;
          const m = Math.max(1, Math.ceil(Ls / 0.05));
          let other = 0, jf = 0;
          for (let j = 0; j < m; j++) { const u = (j + 0.5) / m; const o = overKind([sa[0] + (sb[0] - sa[0]) * u, sa[1] + (sb[1] - sa[1]) * u], t, sewnAt, jfCol); if (o === "other") other++; else if (o === "jf") jf++; }
          if (other > 0 || (jf * Ls) / m >= 0.1) { if (gap > 0.3) close(); gap = 0; pts.push(sa, sb); if (e.key) keys.add(e.key); } else if (pts.length) gap += Ls;
        }
      }
    });
    close();
    return late;
  };

  // --- one round: the postman's walk with the moves priced, the best Euler walk -----------------------
  let rs = 7;
  const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648;
  const solve = (LATE: Set<string>) => {
    const tS = Date.now();
    const conns = priced(LATE);
    const E: Edge[] = [...segs, ...conns];
    // the adjacency in flat arrays (each node's edges in the order of E, as lists would hold them)
    const off = new Int32Array(N + 1);
    for (const e of E) { off[e.u + 1]++; off[e.v + 1]++; }
    for (let i = 0; i < N; i++) off[i + 1] += off[i];
    const fill = off.slice(0, N), to = new Int32Array(off[N]), eid = new Int32Array(off[N]), cst = new Float64Array(off[N]);
    E.forEach((e, k) => {
      const c = e.kind === "satin" ? e.w : (e as Conn).cost;
      let q = fill[e.u]++; to[q] = e.v; eid[q] = k; cst[q] = c;
      q = fill[e.v]++; to[q] = e.u; eid[q] = k; cst[q] = c;
    });
    /** Cheapest walks from a set of sources: distance and the edge each node is reached by. */
    const dijkstra = (src: number[]) => {
      const dist = new Float64Array(N).fill(Infinity), by = new Int32Array(N).fill(-1), h = new Heap();
      for (const s of src) { dist[s] = 0; h.push(0, s); }
      while (h.size) {
        h.pop();
        const c = h.topCost, x = h.topNode;
        if (c > dist[x]) continue;
        for (let q = off[x], qe = off[x + 1]; q < qe; q++) { const y = to[q], cc = c + cst[q]; if (cc < dist[y] - 1e-12) { dist[y] = cc; by[y] = eid[q]; h.push(cc, y); } }
      }
      return { dist, by };
    };
    const back = (by: Int32Array, to: number) => { const out: Edge[] = []; for (let y = to, n = 0; by[y] >= 0 && n < N; n++) { const e = E[by[y]]; out.push(e); y = e.u === y ? e.v : e.u; } return out; };
    const used: Edge[] = [...segs];
    // join the pieces: the cheapest walk from the first piece's component to another, until one
    for (;;) {
      const c = nodes.map((_, i) => i);
      const f = (x: number): number => (c[x] === x ? x : (c[x] = f(c[x])));
      for (const e of used) c[f(e.u)] = f(e.v);
      const roots = new Set(segs.map((s) => f(s.u)));
      if (roots.size <= 1) break;
      const r0 = f(segs[0].u);
      const { dist, by } = dijkstra(nodes.flatMap((_, i) => (f(i) === r0 ? [i] : [])));
      let best = -1;
      for (let j = 0; j < N; j++) if (f(j) !== r0 && roots.has(f(j)) && (best < 0 || dist[j] < dist[best])) best = j;
      used.push(...back(by, best));
    }
    timing.join = (timing.join ?? 0) + Date.now() - tS;
    const tP = Date.now();
    const deg = new Array(N).fill(0);
    for (const e of used) deg[e.u]++, deg[e.v]++;
    const odd = deg.flatMap((x, i) => (x % 2 ? [i] : []));
    const D: Float64Array[] = [];
    const BY: Int32Array[] = [];
    for (const a of odd) { const r = dijkstra([a]); D.push(r.dist); BY.push(r.by); }
    // exact pairing, two nodes left open (start and end), as the study's match.py
    const n = odd.length, g = new Graph();
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) g.addEdge(i, j, D[i][odd[j]]);
      g.addEdge(i, n, 0); g.addEdge(i, n + 1, 0);
    }
    g.addEdge(n, n + 1, 1e9);
    const tM = Date.now();
    timing.paths = (timing.paths ?? 0) + tM - tP;
    const M = minWeightMatching(g).map(([a, b]) => (a < b ? [a, b] : [b, a])).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const ends: number[] = [];
    for (const [a, b] of M) { if (b >= n) ends.push(a); else used.push(...back(BY[a], odd[b])); }
    timing.match = (timing.match ?? 0) + Date.now() - tM;
    let S = odd.length ? odd[ends[0]] : segs[0].u, Eend = odd.length ? odd[ends[1]] : segs[0].u;
    // Euler walks
    const euler = (start: number, shuffle: boolean) => {
      const ad: number[][] = nodes.map(() => []);
      used.forEach((e, i) => { ad[e.u].push(i); ad[e.v].push(i); });
      if (shuffle) for (const a of ad) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      const gone = new Array(used.length).fill(false);
      const stack: { node: number; e: Item | null }[] = [{ node: start, e: null }];
      const route: Item[] = [];
      while (stack.length) {
        const top = stack[stack.length - 1];
        const k = ad[top.node].find((i) => !gone[i]);
        if (k === undefined) { stack.pop(); if (top.e) route.push(top.e); continue; }
        gone[k] = true;
        const e = used[k], to = e.u === top.node ? e.v : e.u;
        const fwd = e.u === top.node;
        stack.push({ node: to, e: { e, from: top.node, to, line: fwd ? e.pl : [...e.pl].reverse(), kind: e.kind, key: e.kind === "satin" ? undefined : (e as Conn).key, w: e.w, sid: e.kind === "satin" ? e.sid : undefined, col: e.kind === "satin" ? e.col : undefined, cov: e.kind === "satin" ? undefined : (e as Conn).cov } });
      }
      route.reverse();
      const tJ = Date.now();
      const late = judge(route);
      timing.judge = (timing.judge ?? 0) + Date.now() - tJ;
      return { route, late, start };
    };
    let best: ReturnType<typeof euler> | null = null;
    for (let k = 0; k < (p.tries ?? 40); k++) {
      const r = euler(k % 2 ? Eend : S, k > 1);
      if (!best || r.late.length < best.late.length) best = r;
      if (!best.late.length) break;
    }
    if (best!.start === Eend) [S, Eend] = [Eend, S];
    const route = best!.route, late = best!.late;
    for (const e of route) if (e.kind === "covered" && late.includes(e.key!)) e.kind = e.w > OVER ? "overNo" : "overOk";
    // the model's numbers, in the criterion's order
    const sum = (a: Item[]) => a.reduce((s, e) => s + e.w, 0), by = (k: string) => route.filter((e) => e.kind === k);
    const tot = {
      late: late.length, trims: by("trim").length + 1, jumps: 0, overNo: by("overNo").length,
      sightLen: sum(by("sight")), overOkLen: sum(by("overOk")), coveredLen: sum(by("covered")),
      hidden: sum(route.filter((e) => e.kind === "satin" && e.hidden)), sewn: sum(route.filter((e) => e.kind === "satin" && !e.hidden)),
    };
    const empty = tot.sightLen + tot.overOkLen + tot.coveredLen + tot.hidden + sum(by("trim"));
    return { route, late, tot: { ...tot, empty }, S, E: Eend };
  };

  // --- rounds: the late moves priced again as in sight, solved again; the best by the criterion kept ----
  const t2 = Date.now();
  const LATE = new Set<string>();
  type Round = ReturnType<typeof solve>;
  let best: Round | null = null;
  const key = (r: Round) => [r.tot.trims + r.tot.overNo, r.tot.jumps, r.tot.sightLen, r.tot.empty];
  const better = (a: Round, b: Round) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1e-9) return x[i] < y[i]; return false; };
  let rounds = 0;
  for (let r = 0; r < (p.rounds ?? 30); r++) {
    const s = solve(LATE);
    rounds++;
    if (!best || better(s, best)) best = s;
    if (!s.late.length) break;
    const before = LATE.size;
    for (const k of s.late) LATE.add(k);
    if (LATE.size === before) break; // nothing new to price again: the rounds would repeat
  }
  timing.rounds = rounds;
  timing.solve = Date.now() - t2;
  timing.total = Date.now() - t0;
  const out: RouteItem[] = best!.route.map((e) => ({
    kind: (e.kind === "satin" ? "satin" : e.kind === "covered" ? "covered" : e.kind === "trim" ? "trim" : "sight") as RouteItem["kind"],
    hidden: !!e.hidden, line: e.line, w: e.w, exit: e.exit,
  }));
  // the moves between pieces with the model's own kind (trim, sight, covered, overOk, overNo, same), for the report
  const moves = best!.route.filter((e) => e.kind !== "satin" && e.w > 1e-6).map((e) => ({ kind: e.kind, w: e.w, a: e.line[0], b: e.line[e.line.length - 1] }));
  return { route: { S: nodes[best!.S].p, E: nodes[best!.E].p, route: out, tot: best!.tot }, tot: best!.tot, timing, nodes: N, moves };
}

// --- the design: one route per thread, made visits and passages (stage 1: enough to try it from the command) ----


export interface DesignA {
  doc: StitchDocument;
  /** Per thread: the model's numbers, the phases' times (ms) and the map's size. */
  threads: { thread: string; columns: number; nodes: number; tot: Record<string, number>; timing: Record<string, number>; moves: { kind: string; w: number; a: Vec2; b: Vec2 }[] }[];
  /** Calls to the engine (satinCentre, one per column cut into visits). */
  engineCalls: number;
  /** The whole calculation, ms. */
  ms: number;
}

/**
 * The whole design on strada A. `centreOf`: the engine's centre of a column (module 0's satinCentre), so the visits
 * end between two rows; without it, where the route says. Kept as they are: the groups' contour underlays (first),
 * and objects that are neither satin columns nor connections the optimizer makes again (after the underlays).
 */
export function optimizeDesignA(
  doc: StitchDocument,
  opts: StradaAParams & { centreOf?: (docJson: string, id: string) => EngineCentre | null } = {},
): DesignA {
  const t0 = Date.now();
  const { links, underlays } = linksOf(doc);
  const threads: string[] = [];
  for (const o of doc.objects) if (o.visible !== false && !threads.includes(o.thread)) threads.push(o.thread);
  let engineCalls = 0;
  const docJson = opts.centreOf ? JSON.stringify(doc) : "";
  const snap = opts.centreOf ? rowSnap((id) => { engineCalls++; return opts.centreOf!(docJson, id); }) : undefined;
  const out: DesignObject[] = [];
  const report: DesignA["threads"] = [];
  for (const th of threads) {
    const mine = doc.objects.filter((o) => o.thread === th && o.visible !== false);
    const satins = mine.filter((o) => o.stitch.type === "satin" && !links.has(o.id));
    out.push(...mine.filter((o) => underlays.has(o.id)));
    // the font's travel runs (k's map) go: the route makes its own passages (-rpN)
    const lettered = mine.filter((o) => o.text?.letter !== undefined);
    const travel = new Set((lettered.length ? lettersMaps(lettered) ?? [] : []).flatMap((m) => m.travel.map((t) => t.id)));
    out.push(...mine.filter((o) => !underlays.has(o.id) && !links.has(o.id) && !travel.has(o.id) && o.stitch.type !== "satin"));
    const r = satins.length ? stradaA(satins, opts) : null;
    if (!r) { out.push(...satins); continue; }
    const t = translate(doc, r.route);
    out.push(...(asStretches(doc, t, snap) as DesignObject[]));
    report.push({ thread: th, columns: satins.length, nodes: r.nodes, tot: r.tot, timing: r.timing, moves: r.moves });
  }
  return { doc: { ...doc, objects: out }, threads: report, engineCalls, ms: Date.now() - t0 };
}
