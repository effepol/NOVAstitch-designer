// NOVAstitch (module p, board P21, P29, P30): «Inclina il font». A new font with the letters slanted and the columns as
// thick as they were: module u's inclina.py (font/aperti/nova-base-inclinato, ATTREZZO.md) written again.
//
// 1. The middle line of each satin column is slanted (x − K·y, y down), not the finished letter.
// 2. Around it the column gets back the thickness it had, measured across the line, before and after.
// 3. At the ends the two sides close on the cut: there the nearest good part rules. A standing stem widens sideways
//    only, so the cut stays at its height; a lying bar is just slanted.
// 4. A closed ring («O») is one continuous round.
// 5. The rungs are made again between the same two points of the sides; two that cross make the engine skip the column
//    without a word: the second is shortened, and if that is not enough, taken away.
// 6. Columns that came apart (they touched, or covered each other) are pulled together again: the nearest end goes under
//    the other one, 0.9 mm at most, fading out in 3 mm.
// 7. The start and end points go with the letter, each to the same place inside its own column; the route of the letter
//    is computed again by the program (its recipes follow the letter's shape).
// Fills, outlines and running stitch are only slanted. The widths of the letters do not change: the distances are made
// again afterwards with «Avvicina» (spacing.ts).
//
// Two things are measured differently from shapely, both on the side of caution: the shape of a column is the set of
// its quads (their overlap inside one column is counted twice), and a distance between shapes is the least between
// their quads.

import type { DesignObject, PathNode, SatinParams, Vec2 } from "../../types";
import { glyphOf, type FontProject, type GlyphEntry } from "./model";

/** mm: distance that counts as touching; part covered to find again; step and longest pull; fade; thickness changed. */
export const TOCCA = 0.05, TIENE = 0.5, PASSO = 0.1, MASSIMO = 0.9, SFUMA = 3.0, SPESSORE = 0.25;

type P = Vec2;
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const mul = (a: P, k: number): P => [a[0] * k, a[1] * k];
const norm = (a: P) => Math.hypot(a[0], a[1]);
const uni = (a: P): P => mul(a, 1 / (norm(a) + 1e-9));
const cross = (a: P, b: P) => a[0] * b[1] - a[1] * b[0];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1];
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** numpy's gradient along the points (one-sided at the ends). */
function gradient(c: P[]): P[] {
  const n = c.length;
  if (n < 2) return c.map(() => [0, 0]);
  return c.map((_, i) => (i === 0 ? sub(c[1], c[0]) : i === n - 1 ? sub(c[n - 1], c[n - 2]) : mul(sub(c[i + 1], c[i - 1]), 0.5)));
}

/** scipy's gaussian_filter1d, sigma 1.5, truncate 4 (radius 6), mode «nearest» or «wrap». */
const WEIGHTS = (() => {
  const w = Array.from({ length: 13 }, (_, i) => Math.exp(-0.5 * ((i - 6) / 1.5) ** 2));
  const s = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / s);
})();
function gauss(v: number[], wrap: boolean): number[] {
  const n = v.length;
  const at = (i: number) => (wrap ? v[((i % n) + n) % n] : v[Math.min(n - 1, Math.max(0, i))]);
  return v.map((_, i) => WEIGHTS.reduce((s, w, k) => s + w * at(i + k - 6), 0));
}
const gaussP = (v: P[], wrap: boolean): P[] => {
  const x = gauss(v.map((p) => p[0]), wrap), y = gauss(v.map((p) => p[1]), wrap);
  return x.map((a, i) => [a, y[i]]);
};

/** numpy's interp: x increasing; outside, the end values. */
function interp(x: number, xp: number[], fp: number[]): number {
  if (x <= xp[0]) return fp[0];
  if (x >= xp[xp.length - 1]) return fp[fp.length - 1];
  let i = 1;
  while (xp[i] < x) i++;
  const t = (x - xp[i - 1]) / (xp[i] - xp[i - 1] || 1);
  return fp[i - 1] + (fp[i] - fp[i - 1]) * t;
}
function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

/** The two sides slanted, thickness kept; and which points are the good part. */
export function colonna(A: P[], B: P[], K: number): { A2: P[]; B2: P[]; buono: boolean[] } {
  const su = (p: P): P => [p[0] - K * p[1], p[1]];
  const n = A.length;
  const c = A.map((a, i) => mul(add(a, B[i]), 0.5)), d = A.map((a, i) => sub(B[i], a));
  const lung = d.map(norm);
  const chiuso = norm(sub(c[0], c[n - 1])) < 0.6 && n > 40;
  let T = gradient(c).map(uni);
  const sp = d.map((x, i) => Math.abs(cross(x, T[i])));
  const q = Math.floor(n / 4);
  const med = median(sp.slice(q, q ? n - q : n));
  const buono = sp.map((s, i) => chiuso || (s > 0.85 * med && Math.abs(s) > 0.8 * lung[i]));
  const ix = buono.flatMap((b, i) => (b ? [i] : []));
  if (ix.length < 3) return { A2: A.map(su), B2: B.map(su), buono };
  const a = ix[0], z = ix[ix.length - 1];
  T = gaussP(T, chiuso).map(uni);
  const T2 = T.map((t) => uni(su(t))), e = d.map((x) => uni(su(x)));
  const vero = sp.map((s, i) => s / Math.max(Math.abs(cross(e[i], T2[i])), 0.4));
  const r0 = vero.map((v, i) => (lung[i] > 0.05 ? v / Math.max(norm(su(d[i])), 0.05) : 1));
  const rix = ix.map((i) => r0[i]);
  const r = gauss(r0.map((_, i) => interp(i, ix, rix)), chiuso);
  const c2 = c.map(su), m = d.map((x, i) => mul(su(x), r[i] / 2));
  const A2 = c2.map((p, i) => sub(p, m[i])), B2 = c2.map((p, i) => add(p, m[i]));
  for (const [lato, vicini] of [
    [(i: number) => i < a, ix.slice(0, 6)],
    [(i: number) => i > z, ix.slice(-6)],
  ] as [(i: number) => boolean, number[]][]) {
    const idx = A.map((_, i) => i).filter(lato);
    if (!idx.length) continue;
    const t = uni(sub(c[vicini[vicini.length - 1]], c[vicini[0]]));
    const t2 = uni([t[0] - K * t[1], t[1]]);
    const o = mul(vicini.reduce((s, i) => add(s, c[i]), [0, 0] as P), 1 / vicini.length);
    for (const [Pp, Q] of [
      [A, A2],
      [B, B2],
    ] as [P[], P[]][])
      for (const i of idx) {
        const p = Pp[i];
        if (Math.abs(t[1]) > 0.35) {
          // standing: it widens sideways, the height is not touched
          const rr = Math.abs(t[1]) / Math.abs(t2[1]);
          const xc = o[0] + ((p[1] - o[1]) * t[0]) / t[1];
          Q[i] = [xc + rr * (p[0] - xc) - K * p[1], p[1]];
        } else Q[i] = su(p); // lying: slanting does not change its thickness
      }
  }
  return { A2, B2, buono };
}

/** Where the rung a–b cuts the side P (indices with a fraction); if it does not, the point nearest one of its ends. */
function posti(Pp: P[], a: P, b: P): number[] {
  const d = sub(b, a), z: number[] = [];
  for (let i = 0; i < Pp.length - 1; i++) {
    const p = Pp[i], s = sub(Pp[i + 1], p), den = cross(d, s);
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(p, a), t = cross(w, s) / den, u = cross(w, d) / den;
    if (u >= -0.02 && u <= 1.02 && t >= -0.05 && t <= 1.05) z.push(i + Math.min(Math.max(u, 0), 1));
  }
  if (z.length) return z;
  let best = 0, bd = Infinity;
  Pp.forEach((p, i) => {
    const v = Math.min(norm(sub(p, a)), norm(sub(p, b)));
    if (v < bd) (bd = v), (best = i);
  });
  return [best];
}
function traverso(A: P[], B: P[], a: P, b: P): [number, number] {
  let best: [number, number] = [0, 0], bd = Infinity;
  for (const i of posti(A, a, b)) for (const j of posti(B, a, b)) if (Math.abs(i - j) < bd) (bd = Math.abs(i - j)), (best = [i, j]);
  return best;
}
function suSponda(Pp: P[], i: number): P {
  const j = Math.min(Math.trunc(i), Pp.length - 2);
  return add(Pp[j], mul(sub(Pp[j + 1], Pp[j]), i - j));
}

// --- polylines --------------------------------------------------------------------------------------------------------
const cum = (l: P[]) => l.reduce<number[]>((s, p, i) => (i ? [...s, s[i - 1] + norm(sub(p, l[i - 1]))] : [0]), []);
/** shapely's project, normalized: where along the line the point nearest p is. */
function project(l: P[], p: P): number {
  const c = cum(l), L = c[c.length - 1] || 1;
  let best = 0, bd = Infinity;
  for (let i = 0; i < l.length - 1; i++) {
    const s = sub(l[i + 1], l[i]), ss = dot(s, s);
    const t = ss ? Math.min(1, Math.max(0, dot(sub(p, l[i]), s) / ss)) : 0;
    const dd = norm(sub(p, add(l[i], mul(s, t))));
    if (dd < bd) (bd = dd), (best = c[i] + t * Math.sqrt(ss));
  }
  return best / L;
}
function nearestOn(l: P[], p: P): P {
  let best = l[0], bd = Infinity;
  for (let i = 0; i < l.length - 1; i++) {
    const s = sub(l[i + 1], l[i]), ss = dot(s, s);
    const t = ss ? Math.min(1, Math.max(0, dot(sub(p, l[i]), s) / ss)) : 0;
    const q = add(l[i], mul(s, t)), dd = norm(sub(p, q));
    if (dd < bd) (bd = dd), (best = q);
  }
  return best;
}
const lineDist = (l: P[], p: P) => norm(sub(nearestOn(l, p), p));

/** (v's strada.py.) Sides with a different number of points: the same drawing, points added until they go two by two. */
export function appaia(o: DesignObject): DesignObject {
  if (o.stitch.type !== "satin" || o.paths.length < 2) return o;
  const a = o.paths[0].nodes.map((n) => n.p), b = o.paths[1].nodes.map((n) => n.p);
  if (a.length === b.length || a.length < 2 || b.length < 2) return o;
  const pairs: [number, number][] = [];
  const rungs: [P, P][] = [...(((o.stitch as SatinParams).guides ?? []) as [P, P][]), ...o.paths.slice(2).filter((s) => s.nodes.length === 2).map((s) => [s.nodes[0].p, s.nodes[1].p] as [P, P])];
  for (let [p, q] of rungs) {
    if (lineDist(a, p) + lineDist(b, q) > lineDist(a, q) + lineDist(b, p)) [p, q] = [q, p];
    pairs.push([project(a, p), project(b, q)]);
  }
  const N: [number, number][] = [[0, 0]];
  for (const [u, v] of [...pairs].sort((x, y) => x[0] - y[0] || x[1] - y[1])) {
    const l = N[N.length - 1];
    if (l[0] + 0.003 < u && u < 0.997 && l[1] + 0.003 < v && v < 0.997) N.push([u, v]);
  }
  N.push([1, 1]);
  const U = N.map((x) => x[0]), V = N.map((x) => x[1]);
  const tt = (l: P[]) => {
    const c = cum(l), L = c[c.length - 1] || 1;
    return c.map((x) => x / L);
  };
  const ta = tt(a), tb = tt(b);
  let z = [...ta, ...tb.map((x) => interp(x, V, U))].map((x) => Math.round(x * 1e7) / 1e7);
  z = [...new Set(z)].sort((x, y) => x - y);
  z = z.filter((x, i) => i === 0 || x - z[i - 1] > 1e-5);
  z[z.length - 1] = 1;
  const at = (l: P[], t: number[], x: number): PathNode => ({ p: [interp(x, t, l.map((p) => p[0])), interp(x, t, l.map((p) => p[1]))].map((v) => Math.round(v * 1e6) / 1e6) as P });
  const paths = o.paths.map((s) => ({ ...s, nodes: s.nodes.map((n) => ({ ...n })) }));
  paths[0] = { ...paths[0], nodes: z.map((x) => at(a, ta, x)) };
  paths[1] = { ...paths[1], nodes: z.map((x) => at(b, tb, interp(x, U, V))) };
  return { ...o, paths };
}

export function spessore(A: P[], B: P[]): number[] {
  const T = gradient(A.map((a, i) => mul(add(a, B[i]), 0.5))).map(uni);
  return A.map((a, i) => Math.abs(cross(sub(B[i], a), T[i])));
}

// --- the shape of a column: its quads, each convex ---------------------------------------------------------------------
type Poly = P[];
const area = (p: Poly) => Math.abs(p.reduce((s, q, i) => s + cross(q, p[(i + 1) % p.length]), 0)) / 2;
function hull(pts: P[]): Poly {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P[]) => {
    const h: P[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(sub(h[h.length - 1], h[h.length - 2]), sub(p, h[h.length - 2])) <= 0) h.pop();
      h.push(p);
    }
    return h;
  };
  const lo = half(s), hi = half([...s].reverse());
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}
interface Shape {
  polys: Poly[];
  box: [number, number, number, number];
}
export function sagoma(A: P[], B: P[]): Shape {
  const polys: Poly[] = [];
  for (let i = 0; i < A.length - 1; i++) {
    const h = hull([A[i], A[i + 1], B[i + 1], B[i]]);
    if (h.length >= 3 && area(h) > 1e-6) polys.push(h);
  }
  const xs = polys.flat().map((p) => p[0]), ys = polys.flat().map((p) => p[1]);
  return { polys, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
/** Convex p clipped by convex q (Sutherland–Hodgman). */
function clip(p: Poly, q: Poly): Poly {
  let out = p;
  const ccw = cross(sub(q[1], q[0]), sub(q[2], q[0])) > 0 ? 1 : -1;
  for (let i = 0; i < q.length && out.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length];
    const inside = (x: P) => ccw * cross(sub(b, a), sub(x, a)) >= 0;
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const cur = input[j], prev = input[(j + input.length - 1) % input.length];
      const hit = (): P => {
        const d1 = sub(cur, prev), d2 = sub(b, a), den = cross(d1, d2);
        const t = den ? cross(sub(a, prev), d2) / den : 0;
        return add(prev, mul(d1, t));
      };
      if (inside(cur)) {
        if (!inside(prev)) out.push(hit());
        out.push(cur);
      } else if (inside(prev)) out.push(hit());
    }
  }
  return out;
}
const boxApart = (a: Shape["box"], b: Shape["box"], g: number) => a[0] > b[2] + g || b[0] > a[2] + g || a[1] > b[3] + g || b[1] > a[3] + g;
export function interArea(f: Shape, g: Shape): number {
  if (boxApart(f.box, g.box, 0)) return 0;
  let s = 0;
  for (const p of f.polys) for (const q of g.polys) {
    const c = clip(p, q);
    if (c.length >= 3) s += area(c);
  }
  return s;
}
function inConvex(p: P, q: Poly): boolean {
  let sgn = 0;
  for (let i = 0; i < q.length; i++) {
    const c = cross(sub(q[(i + 1) % q.length], q[i]), sub(p, q[i]));
    if (Math.abs(c) < 1e-12) continue;
    if (!sgn) sgn = Math.sign(c);
    else if (Math.sign(c) !== sgn) return false;
  }
  return true;
}
const segDist = (p: P, a: P, b: P) => {
  const s = sub(b, a), ss = dot(s, s), t = ss ? Math.min(1, Math.max(0, dot(sub(p, a), s) / ss)) : 0;
  return norm(sub(p, add(a, mul(s, t))));
};
function pointPoly(p: P, q: Poly): number {
  if (inConvex(p, q)) return 0;
  return Math.min(...q.map((a, i) => segDist(p, a, q[(i + 1) % q.length])));
}
function segsCross(a: P, b: P, c: P, d: P): boolean {
  const d1 = cross(sub(b, a), sub(c, a)), d2 = cross(sub(b, a), sub(d, a)), d3 = cross(sub(d, c), sub(a, c)), d4 = cross(sub(d, c), sub(b, c));
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function polyDist(p: Poly, q: Poly): number {
  for (let i = 0; i < p.length; i++) for (let j = 0; j < q.length; j++) if (segsCross(p[i], p[(i + 1) % p.length], q[j], q[(j + 1) % q.length])) return 0;
  if (inConvex(p[0], q) || inConvex(q[0], p)) return 0;
  let m = Infinity;
  for (const x of p) m = Math.min(m, ...q.map((a, i) => segDist(x, a, q[(i + 1) % q.length])));
  for (const x of q) m = Math.min(m, ...p.map((a, i) => segDist(x, a, p[(i + 1) % p.length])));
  return m;
}
export function shapeDist(f: Shape, g: Shape): number {
  if (!f.polys.length || !g.polys.length) return Infinity;
  let m = Infinity;
  for (const p of f.polys) for (const q of g.polys) {
    m = Math.min(m, polyDist(p, q));
    if (!m) return 0;
  }
  return m;
}
const pointShape = (p: P, f: Shape) => Math.min(...f.polys.map((q) => pointPoly(p, q)));

/** Pulls one end of the column by v, fading out in SFUMA mm. */
function sposta(A: P[], B: P[], fine: boolean, v: P): [P[], P[]] {
  const c = A.map((a, i) => mul(add(a, B[i]), 0.5));
  let s = cum(c);
  const tot = s[s.length - 1];
  if (fine) s = s.map((x) => tot - x);
  const lim = Math.min(SFUMA, Math.max(...s) / 2) || 1e-9;
  const w = s.map((x) => {
    const k = Math.min(1, Math.max(0, 1 - x / lim));
    return k * k * (3 - 2 * k);
  });
  return [A.map((a, i) => add(a, mul(v, w[i]))), B.map((b, i) => add(b, mul(v, w[i])))];
}

type Col = [P[], P[]];
/** The columns that touched when upright and now came apart, or cover each other much less. */
function* coppie(prima: Col[], dopo: Col[]): Generator<[number, number, number, number, number]> {
  const f = prima.map((c) => sagoma(...c)), g = dopo.map((c) => sagoma(...c));
  for (let i = 0; i < f.length; i++)
    for (let j = 0; j < i; j++) {
      if (boxApart(f[i].box, f[j].box, TOCCA)) continue;
      const fd = shapeDist(f[i], f[j]);
      if (fd > TOCCA) continue;
      const d = shapeDist(g[i], g[j]), a = interArea(f[i], f[j]), b = interArea(g[i], g[j]);
      if (d > Math.max(0.02, fd + 0.02) || (b < TIENE * a - 0.05 && b < 0.25)) yield [i, j, d, a, b];
    }
}
/** Where two columns came apart, the nearest end is pulled under the other until they cover each other as before. */
function riaccosta(prima: Col[], dopo: Col[]): [number, number, number, number][] {
  const note: [number, number, number, number][] = [];
  for (const [i, j, d, a] of [...coppie(prima, dopo)]) {
    let best: [number, number, number, boolean, P] | null = null;
    for (const [x, y] of [
      [i, j],
      [j, i],
    ]) {
      const s = sagoma(...dopo[y]);
      for (const fine of [false, true]) {
        const k = fine ? dopo[x][0].length - 1 : 0;
        const m = mul(add(dopo[x][0][k], dopo[x][1][k]), 0.5);
        const dd = pointShape(m, s);
        if (!best || dd < best[0]) best = [dd, x, y, fine, m];
      }
    }
    const [, x, y, fine, m] = best!;
    const mezzo = dopo[y][0].map((p, k) => mul(add(p, dopo[y][1][k]), 0.5));
    const v = uni(sub(nearestOn(mezzo, m), m));
    const base = dopo[x], s = sagoma(...dopo[y]);
    let k = 0;
    while (k < MASSIMO) {
      k += PASSO;
      dopo[x] = sposta(base[0], base[1], fine, mul(v, k));
      if (interArea(sagoma(...dopo[x]), s) >= Math.max(0.8 * a, 0.1)) break;
    }
    note.push([x, y, Math.round(k * 10) / 10, Math.round(d * 100) / 100]);
  }
  return note;
}

/** Where a point of the upright letter goes: the same place inside the same column; outside the columns, just slanted. */
function porta(q: P, prima: Col[], dopo: Col[], K: number): P {
  let best = 0.3, out: P | null = null;
  prima.forEach(([A, B], c) => {
    const [A2, B2] = dopo[c];
    let bi = -1, br = Infinity, bw = 0;
    A.forEach((a, i) => {
      const d = sub(B[i], a), w = Math.min(1, Math.max(0, dot(sub(q, a), d) / Math.max(dot(d, d), 1e-9)));
      const r = norm(sub(add(a, mul(d, w)), q));
      if (r < br) (br = r), (bi = i), (bw = w);
    });
    if (br < best) {
      best = br;
      const a = A[bi], d = sub(B[bi], a), off = sub(sub(q, a), mul(d, bw));
      out = add(add(A2[bi], mul(sub(B2[bi], A2[bi]), bw)), [off[0] - K * off[1], off[1]]);
    }
  });
  const p = out ?? ([q[0] - K * q[1], q[1]] as P);
  return [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6];
}

/** What is left to look at in one letter. */
export type LookAt = { kind: "thickness"; mm: number } | { kind: "apart" } | { kind: "bare"; share: number };

const shearNode = (n: PathNode, K: number): PathNode => {
  const s = (p: P): P => [r4(p[0] - K * p[1]), p[1]];
  return { ...n, p: s(n.p), ...(n.i ? { i: s(n.i) } : {}), ...(n.o ? { o: s(n.o) } : {}) };
};
/** A side moved to new points: its handles move with each point, slanted. */
const placed = (n: PathNode, q: P, K: number): PathNode => {
  const h = (x: P): P => {
    const d = sub(x, n.p);
    return [r4(q[0] + d[0] - K * d[1]), r4(q[1] + d[1])];
  };
  return { ...n, p: [r4(q[0]), r4(q[1])], ...(n.i ? { i: h(n.i) } : {}), ...(n.o ? { o: h(n.o) } : {}) };
};

/** One letter's objects, slanted. */
export function inclinaObjects(objects: DesignObject[], K: number): { objects: DesignObject[]; look: LookAt[]; rungsTaken: number } {
  const objs = objects.map(appaia);
  const isCol = (o: DesignObject) => o.stitch.type === "satin" && o.paths.length > 1 && o.paths[0].nodes.length >= 2 && o.paths[0].nodes.length === o.paths[1].nodes.length;
  const satin = objs.filter(isCol);
  const prima: Col[] = satin.map((o) => [o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)]);
  const dopo: Col[] = prima.map(([a, b]) => {
    const c = colonna(a, b, K);
    return [c.A2, c.B2];
  });
  riaccosta(prima, dopo);
  const look: LookAt[] = [];
  if ([...coppie(prima, dopo)].length) look.push({ kind: "apart" });
  let worst = 0;
  prima.forEach(([A, B], k) => {
    const q = colonna(A, B, K).buono.map((b, i) => b && i >= 3 && i < A.length - 3);
    const s0 = spessore(A, B), s1 = spessore(...dopo[k]);
    q.forEach((b, i) => b && (worst = Math.max(worst, Math.abs(s1[i] - s0[i]))));
  });
  if (worst > SPESSORE) look.push({ kind: "thickness", mm: worst });
  const P_ = (q: P) => porta(q, prima, dopo, K);
  let lost = 0;
  const out = objs.map((o) => {
    const k = satin.indexOf(o);
    const sh = (p: P): P => [r4(p[0] - K * p[1]), p[1]];
    const se = { ...(o.start ? { start: sh(o.start) } : {}), ...(o.end ? { end: sh(o.end) } : {}) };
    if (k < 0) return { ...o, ...se, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((n) => shearNode(n, K)) })) };
    const [A, B] = prima[k], [A2, B2] = dopo[k];
    const ps = o.paths;
    const T: [P, P][] = [];
    const rungs = [];
    for (const p of ps.slice(2)) {
      if (p.nodes.length < 2) continue;
      const a = p.nodes[0].p, b = p.nodes[p.nodes.length - 1].p;
      const [i, j] = traverso(A, B, a, b);
      let x = suSponda(A2, i), y = suSponda(B2, j), v = uni(sub(y, x));
      if (norm(sub(b, suSponda(B, j))) > norm(sub(a, suSponda(B, j)))) [x, y, v] = [y, x, mul(v, -1)];
      let done = false;
      // the rung sticks out 0.3 mm; if so it crosses another it sticks out less, and if that is not enough it goes:
      // two rungs crossed make the engine skip the column
      for (const s of [0.3, 0.1, 0.03]) {
        const r: [P, P] = [sub(x, mul(v, s)), add(y, mul(v, s))];
        if (!T.some(([c, d]) => segsCross(r[0], r[1], c, d))) {
          T.push(r);
          rungs.push({ ...p, nodes: [{ ...p.nodes[0], p: [r4(r[0][0]), r4(r[0][1])] as P }, { ...p.nodes[p.nodes.length - 1], p: [r4(r[1][0]), r4(r[1][1])] as P }] });
          done = true;
          break;
        }
      }
      if (!done) lost++;
    }
    const st = o.stitch as SatinParams;
    const stitch = st.guides ? { ...st, guides: st.guides.map(([a, b]) => [P_(a), P_(b)] as [P, P]) } : st;
    return {
      ...o,
      ...se,
      stitch,
      paths: [
        { ...ps[0], nodes: ps[0].nodes.map((n, i) => placed(n, A2[i], K)) },
        { ...ps[1], nodes: ps[1].nodes.map((n, i) => placed(n, B2[i], K)) },
        ...rungs,
      ],
    } as DesignObject;
  });
  return { objects: out, look, rungsTaken: lost };
}

/** SVG path data, slanted (the outline loaded: a reference only). */
export function inclinaPathD(d: string, K: number): string {
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const out: string[] = [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
  const num = () => Number(tok[i++]);
  const pt = (px: number, py: number) => `${r4(px - K * py)} ${r4(py)}`;
  const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const C = cmd.toUpperCase(), rel = cmd !== C;
    if (C === "Z") {
      out.push("Z");
      (x = sx), (y = sy);
      continue;
    }
    if (i + arity[C] > tok.length || !(C in arity)) break;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === "H" || C === "V") {
      const v = num();
      if (C === "H") x = ox + v;
      else y = oy + v;
      out.push(`L ${pt(x, y)}`);
    } else if (C === "A") {
      for (let k = 0; k < 5; k++) num();
      (x = ox + num()), (y = oy + num());
      out.push(`L ${pt(x, y)}`);
    } else {
      const ps: string[] = [];
      for (let k = 0; k < arity[C] / 2; k++) {
        const px = ox + num(), py = oy + num();
        ps.push(pt(px, py));
        if (k === arity[C] / 2 - 1) (x = px), (y = py);
      }
      out.push(`${C} ${ps.join(" ")}`);
      if (C === "M") {
        (sx = x), (sy = y);
        cmd = rel ? "l" : "L";
      }
    }
  }
  return out.join(" ");
}

export interface InclinaReport {
  /** Letters with something to look at, in the font's order. */
  look: { ch: string; what: LookAt[] }[];
  letters: number;
}

/** The font slanted by `deg` degrees (positive: the tops go right), named `name`. The upright font is not changed. */
export function inclinaFont(f: FontProject, deg: number, name: string): { font: FontProject; report: InclinaReport } {
  const K = Math.tan((deg * Math.PI) / 180);
  const glyphs: Record<string, GlyphEntry> = {};
  const look: InclinaReport["look"] = [];
  let letters = 0;
  for (const ch of Object.keys(f.glyphs)) {
    const g = glyphOf(f, ch);
    if (!g.objects.length && !g.rtlObjects.length) {
      glyphs[ch] = g;
      continue;
    }
    letters++;
    const l = inclinaObjects(g.objects, K), r = inclinaObjects(g.rtlObjects, K);
    glyphs[ch] = { ...g, objects: l.objects, rtlObjects: r.objects, reference: g.reference.map((d) => inclinaPathD(d, K)) };
    const what = [...l.look, ...r.look.filter((x) => !l.look.some((y) => y.kind === x.kind))];
    if (what.length) look.push({ ch, what });
  }
  return { font: { ...f, glyphs, info: { ...f.info, name } }, report: { look, letters } };
}

/** The name proposed: the font's, without «NOVA» (rev 2929), with «Inclinato». */
export const inclinaName = (name: string, word: string) => `${name.replace(/^\s*NOVA\s+/i, "").trim() || "Font"} ${word}`;
