// NOVAstitch (module p, board P19/P20/P21): the exit check's measures, module v's font/segni/controllo.py (V78–V107)
// written again in TypeScript, the same numbers: how a letter comes out of the machine, measured on its stitches.
// - inSight: the thread left on top (passages, stretches joining two pieces) when every stitch is drawn in order with a
//   thread 0.4 mm wide; a stitch going the way of the satin around it does not count; with the pieces of thread apart
//   (each over 0.3 mm) and the part over the empty letter;
// - bare: a column that does not get sewn (more than 12 % of its shape with no thread on it);
// - sticksOut: how far the farthest stitch is outside the part the satin covers.
// Lengths in mm. A sewing is a list of records [command, x, y], as the engine's plan gives them (sewing.ts).
//
// What the code does not say (v, V104): 3 mm is for a single piece of thread in sight, 0.3 mm in all is a warning to go
// and look; «sticks out» is measured only on letters all of satin (with or without running stitch): with a fill it is
// not looked at, which is not «all right»; the shape is made of the nodes.

import type { DesignObject, Vec2 } from "../../types";

export type Cmd = "STITCH" | "JUMP" | "TRIM" | "COLOR_CHANGE" | "STOP" | "END";
export type Rec = [Cmd, number, number];

export const VISTA = 0.3, SPORGE = 0.5, TOCCA = 0.05, NUDA = 0.12, OLTRE = 3.0;
const PX0 = 40; // image points per mm

/** Python's round: halves to the even. */
const halfEven = (v: number) => {
  const r = Math.round(v);
  return Math.abs(v % 1) === 0.5 && r % 2 ? r - 1 : r;
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const same = (a: Vec2, b: Vec2) => a[0] === b[0] && a[1] === b[1];

/** [from, to, with the needle up] between a stitch and the next. */
export function stretches(rr: Rec[]): [Vec2, Vec2, boolean][] {
  const out: [Vec2, Vec2, boolean][] = [];
  let p: Vec2 | null = null, up = false;
  for (const [c, x, y] of rr) {
    if (c === "STITCH") {
      const q: Vec2 = [x, y];
      if (p) out.push([p, q, up]);
      (p = q), (up = false);
    } else if (c === "JUMP" || c === "TRIM") up = true;
  }
  return out;
}

// --- the shape of an object (controllo.py's forma): rings to fill even–odd, each set a polygon ------------------------
type Ring = Vec2[];
const nodes = (o: DesignObject) => o.paths.filter((s) => s.nodes.length > 1).map((s) => s.nodes.map((n) => n.p as Vec2));
/** Polygons (each a list of rings, even–odd) whose union is the object's shape; a running line: its segments, 0.2 mm each side. */
export function shapeOf(o: DesignObject): Ring[][] {
  const P = nodes(o);
  if (o.stitch.type === "running") return P.flatMap((p) => p.slice(1).map((b, i) => [band(p[i], b, 0.2)]));
  if (o.stitch.type === "satin") {
    if (P.length < 2) return [];
    const [a, b] = P;
    if (a.length === b.length) return a.slice(0, -1).map((_, i) => [[a[i], a[i + 1], b[i + 1], b[i]]]);
    return [[[...a, ...[...b].reverse()]]];
  }
  return P.length ? [P.filter((p) => p.length > 2)] : [];
}
function band(a: Vec2, b: Vec2, w: number): Ring {
  const d = dist(a, b) || 1, nx = (-(b[1] - a[1]) / d) * w, ny = ((b[0] - a[0]) / d) * w, ex = ((b[0] - a[0]) / d) * w, ey = ((b[1] - a[1]) / d) * w;
  return [[a[0] + nx - ex, a[1] + ny - ey], [b[0] + nx + ex, b[1] + ny + ey], [b[0] - nx + ex, b[1] - ny + ey], [a[0] - nx - ex, a[1] - ny - ey]];
}
const boxOf = (polys: Ring[][]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const r of p) for (const [x, y] of r) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  return [x0, y0, x1, y1];
};
const insideRings = (q: Vec2, rings: Ring[]) => {
  let c = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if (r[i][1] > q[1] !== r[j][1] > q[1] && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const segDist = (q: Vec2, a: Vec2, b: Vec2) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
};
const crosses = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => {
  const o = (p: Vec2, q: Vec2, r: Vec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
/** The distance between two shapes (0 when they overlap). */
export function shapeDistance(A: Ring[][], B: Ring[][]): number {
  let m = Infinity;
  for (const p of A)
    for (const q of B) {
      if (p.some((r) => r.some((v) => insideRings(v, q))) || q.some((r) => r.some((v) => insideRings(v, p)))) return 0;
      for (const r of p)
        for (const s of q)
          for (let i = 0; i < r.length; i++) {
            const a = r[i], b = r[(i + 1) % r.length];
            for (let j = 0; j < s.length; j++) {
              const c = s[j], d = s[(j + 1) % s.length];
              if (crosses(a, b, c, d)) return 0;
              m = Math.min(m, segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
            }
          }
    }
  return m;
}

// --- a grey image, drawn as PIL draws it (Pillow 13, libImaging/Draw.c: the same points, so the same mm as controllo.py) ---
const f32 = Math.fround;
const ROUND_UP = (f: number) => (f >= 0 ? Math.floor(f + 0.5) : -Math.floor(Math.abs(f) + 0.5));
const ROUND_DOWN = (f: number) => (f >= 0 ? Math.ceil(f - 0.5) : -Math.ceil(Math.abs(f) - 0.5));
const roundf = (f: number) => (f >= 0 ? Math.floor(f + 0.5) : -Math.floor(-f + 0.5));
interface Edge {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  x0: number;
  y0: number;
  dx: number;
}
function edge(x0: number, y0: number, x1: number, y1: number): Edge {
  return { xmin: Math.min(x0, x1), xmax: Math.max(x0, x1), ymin: Math.min(y0, y1), ymax: Math.max(y0, y1), x0, y0, dx: y0 === y1 ? 0 : f32(f32(x1 - x0) / (y1 - y0)) };
}
const at = (e: Edge, y: number) => f32(f32((y - e.y0) * e.dx) + e.x0);

class Img {
  data: Uint8Array;
  constructor(public w: number, public h: number) {
    this.data = new Uint8Array(w * h);
  }
  private hline(x0: number, y: number, x1: number, v: number) {
    if (y < 0 || y >= this.h || x0 >= this.w || x1 < 0) return;
    x0 = Math.max(0, x0);
    x1 = Math.min(this.w - 1, x1);
    if (x0 <= x1) this.data.fill(v, y * this.w + x0, y * this.w + x1 + 1);
  }
  /** polygon_generic, without the alpha branch. */
  private fill(E: Edge[], v: number) {
    let ymin = this.h - 1, ymax = 0;
    const T: Edge[] = [];
    for (const e of E) {
      ymin = Math.min(ymin, e.ymin);
      ymax = Math.max(ymax, e.ymax);
      if (e.ymin === e.ymax) this.hline(e.xmin, e.ymin, e.xmax, v);
      else T.push(e);
    }
    ymin = Math.max(ymin, 0);
    ymax = Math.min(ymax, this.h);
    for (; ymin <= ymax; ymin++) {
      const xx: number[] = [];
      for (let i = 0; i < T.length; i++) {
        const c = T[i];
        if (!(ymin >= c.ymin && ymin <= c.ymax)) continue;
        xx.push(at(c, ymin));
        if (ymin === c.ymax && ymin < ymax) xx.push(xx[xx.length - 1]);
        else if ((ymin === c.ymin || ymin === c.ymax) && c.dx !== 0)
          for (let k = 0; k < i; k++) {
            const o = T[k];
            if ((ymin !== o.ymin && ymin !== o.ymax) || o.dx === 0) continue;
            if (roundf(xx[xx.length - 1]) !== roundf(at(o, ymin))) continue;
            const off = ymin === c.ymax ? -1 : 1, a = at(c, ymin + off);
            if (ymin + off >= o.ymin && ymin + off <= o.ymax) {
              const b = at(o, ymin + off), last = xx[xx.length - 1];
              if (last > a + 1 && last > b + 1) xx[xx.length - 1] = roundf(Math.max(a, b)) + 1;
              else if (last < a - 1 && last < b - 1) xx[xx.length - 1] = roundf(Math.min(a, b)) - 1;
              break;
            }
          }
      }
      xx.sort((p, q) => p - q);
      for (let i = 1; i < xx.length; i += 2) this.hline(ROUND_UP(xx[i - 1]), ymin, ROUND_DOWN(xx[i]), v);
    }
  }
  /** A line `width` points wide (ImagingDrawWideLine): the ends cut to whole points. */
  line(a: Vec2, b: Vec2, value: number, width: number) {
    const x0 = Math.trunc(a[0]), y0 = Math.trunc(a[1]), x1 = Math.trunc(b[0]), y1 = Math.trunc(b[1]);
    const dx = x1 - x0, dy = y1 - y0;
    if (!dx && !dy) {
      if (x0 >= 0 && y0 >= 0 && x0 < this.w && y0 < this.h) this.data[y0 * this.w + x0] = value;
      return;
    }
    const H = Math.hypot(dx, dy), s = (width - 1) / 2, rmax = ROUND_UP(s) / H, rmin = ROUND_DOWN(s) / H;
    const dxmin = ROUND_DOWN(rmin * dy), dxmax = ROUND_DOWN(rmax * dy), dymin = ROUND_DOWN(rmin * dx), dymax = ROUND_DOWN(rmax * dx);
    const v: Vec2[] = [[x0 - dxmin, y0 + dymax], [x1 - dxmin, y1 + dymax], [x1 + dxmax, y1 - dymin], [x0 + dxmax, y0 - dymin]];
    this.fill(v.map((p, i) => edge(p[0], p[1], v[(i + 1) % 4][0], v[(i + 1) % 4][1])), value);
  }
  /** A filled polygon (ImagingDrawPolygon): the corners cut to whole points. */
  polygon(ring: Ring, value: number) {
    const xy = ring.map(([x, y]) => [Math.trunc(x), Math.trunc(y)]), E: Edge[] = [];
    let i = 0;
    for (; i < xy.length - 1; i++) {
      const [x0, y0] = xy[i], [x1, y1] = xy[i + 1];
      if (y0 === y1 && i !== 0 && y0 === xy[i - 1][1]) {
        const last = E[E.length - 1];
        if (x1 > x0 && x0 > xy[i - 1][0]) {
          last.xmax = x1;
          continue;
        } else if (x1 < x0 && x0 < xy[i - 1][0]) {
          last.xmin = x1;
          continue;
        }
      }
      E.push(edge(x0, y0, x1, y1));
    }
    if (xy.length && (xy[i][0] !== xy[0][0] || xy[i][1] !== xy[0][1])) E.push(edge(xy[i][0], xy[i][1], xy[0][0], xy[0][1]));
    this.fill(E, value);
  }
  count(v: number) {
    let n = 0;
    for (const z of this.data) if (z === v) n++;
    return n;
  }
}
/** Erosion then dilation with a k×k square (PIL MinFilter then MaxFilter) of the points equal to `v`. */
function opened(im: Img, v: number, k: number): Uint8Array {
  const r = k >> 1, { w, h } = im;
  const pass = (src: Uint8Array, min: boolean, horiz: boolean) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let all = min;
        for (let d = -r; d <= r; d++) {
          const xx = horiz ? x + d : x, yy = horiz ? y : y + d;
          const s = xx < 0 || yy < 0 || xx >= w || yy >= h ? (min ? 1 : 0) : src[yy * w + xx];
          if (min && !s) {
            all = false;
            break;
          }
          if (!min && s) {
            all = true;
            break;
          }
        }
        out[y * w + x] = all ? 1 : 0;
      }
    return out;
  };
  const b = new Uint8Array(w * h);
  for (let i = 0; i < b.length; i++) b[i] = im.data[i] === v ? 1 : 0;
  return pass(pass(pass(pass(b, true, true), true, false), false, true), false, false);
}

// --- thread in sight ---------------------------------------------------------------------------------------------------
export interface SightResult {
  /** mm of thread left on top; Infinity: it could not be read (to be looked at). */
  mm: number;
  /** The pieces of thread apart, each from 0.3 mm: [mm, x, y] (x, y: the top left corner of the piece), and its middle. */
  pieces: [number, number, number, Vec2][];
  /** mm of it where under there is no satin (the hole of the letter), and the middle of that part. */
  empty: number;
  emptyAt?: Vec2;
}

/**
 * controllo.py's in_vista. `rr`: the letter sewn; `copy`: the same objects sewn each with its own thread (a colour change
 * between them), which tells each stitch's piece. Zero for a font of running stitch only: there the thread is the letter.
 */
export function inSight(O: DesignObject[], rr: Rec[], copy: Rec[]): SightResult {
  const none: SightResult = { mm: 0, pieces: [], empty: 0 };
  if (!O.some((o) => o.stitch.type === "satin")) return none;
  let k = 0;
  const sta: [number, number, number][] = [];
  for (const [c, x, y] of copy) {
    if (c === "COLOR_CHANGE" || c === "STOP") k++;
    else if (c === "STITCH") sta.push([x, y, k]);
  }
  const bad: SightResult = { mm: Infinity, pieces: [], empty: 0 };
  if (k !== O.length - 1 || !sta.length) return bad;
  let mx = -Infinity, my = -Infinity, x0 = Infinity, y0 = Infinity;
  for (const [x, y] of sta) (mx = Math.max(mx, x)), (my = Math.max(my, y)), (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y));
  (x0 -= 1), (y0 -= 1);
  // a long row or a huge letter: a less dense image, and the filter in proportion (V107)
  const PX = Math.min(PX0, 9000 / (mx - x0 + 1), 5000 / Math.sqrt((mx - x0 + 1) * (my - y0 + 1)));
  const fz = Math.max(3, Math.floor(halfEven((9 * PX) / 40) / 2) * 2 + 1);
  const im = new Img(Math.trunc((mx - x0 + 1) * PX), Math.trunc((my - y0 + 1) * PX));
  const q = (p: Vec2): Vec2 => [(p[0] - x0) * PX, (p[1] - y0) * PX];
  // each stitch's piece: the copy's stitches within 0.02 mm (a grid of 0.02 mm cells)
  const veri: Vec2[] = rr.filter((r) => r[0] === "STITCH").map((r) => [r[1], r[2]]);
  const cell = new Map<string, number[]>();
  const key = (x: number, y: number) => `${Math.floor(x / 0.02)},${Math.floor(y / 0.02)}`;
  sta.forEach(([x, y], i) => {
    const kk = key(x, y);
    if (!cell.has(kk)) cell.set(kk, []);
    cell.get(kk)!.push(i);
  });
  const n = O.length;
  const M: Uint8Array[] = veri.map(([x, y]) => {
    const row = new Uint8Array(n), cx = Math.floor(x / 0.02), cy = Math.floor(y / 0.02);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const i of cell.get(`${cx + a},${cy + b}`) ?? []) if (Math.hypot(sta[i][0] - x, sta[i][1] - y) <= 0.02) row[sta[i][2]] = 1;
    return row;
  });
  // to every stitch its piece, never going back: the choice that recognises most
  let B = new Float64Array(n);
  const da: Int32Array[] = [];
  for (let i = 0; i < veri.length; i++) {
    const su = new Float64Array(n), d = new Int32Array(n);
    let m = -Infinity, at = 0;
    for (let j = 0; j < n; j++) {
      m = Math.max(m, B[j]);
      su[j] = m;
      at = Math.max(at, B[j] === su[j] ? j : 0);
      d[j] = at;
    }
    da.push(d);
    B = su.map((v, j) => v + M[i][j]) as Float64Array;
  }
  let kk = 0;
  for (let j = 1; j < n; j++) if (B[j] > B[kk]) kk = j;
  const di: (number | null)[] = new Array(veri.length).fill(null);
  for (let i = veri.length - 1; i >= 0; i--) {
    di[i] = M[i][kk] ? kk : null;
    kk = da[i][kk];
  }
  if (di.filter((z) => z !== null).length < 0.8 * di.length) return bad;
  // the stretches with the needle down: [a, b, via (0 sewing, 1 passage, 2 passage over a column), piece]
  type S = [Vec2, Vec2, number, number | null];
  const S: S[] = [];
  stretches(rr).forEach(([a, b, up], i0) => {
    const i = i0 + 1;
    if (up || same(a, b)) return;
    const via = di[i] === null || di[i] !== di[i - 1] || O[di[i]!].stitch.type === "running";
    S.push([a, b, via ? 1 : 0, di[i]]);
  });
  // stitches not recognised that go back and forth in the same place: satin, not a passage (V107)
  for (let z = 0; z < S.length; ) {
    let y = z;
    while (y < S.length && S[y][2] && (S[y][3] === null || O[S[y][3]!].stitch.type !== "running")) y++;
    if (y - z >= 3) {
      let lx = Infinity, ly = Infinity, hx = -Infinity, hy = -Infinity, L = 0;
      for (let w = z; w < y; w++) {
        for (const p of [S[w][0], S[w][1]]) (lx = Math.min(lx, p[0])), (ly = Math.min(ly, p[1])), (hx = Math.max(hx, p[0])), (hy = Math.max(hy, p[1]));
        L += dist(S[w][0], S[w][1]);
      }
      let o: number | null = null;
      for (const w of [...Array.from({ length: z + 1 }, (_, i) => z - i), ...Array.from({ length: S.length - y }, (_, i) => y + i)]) {
        const k = S[w][3];
        if (k !== null && O[k].stitch.type === "satin") {
          o = k;
          break;
        }
      }
      if (o !== null && L > Math.min(4, 0.6 * (y - z)) * Math.hypot(hx - lx, hy - ly)) for (let w = z; w < y; w++) (S[w][2] = 0), (S[w][3] = o);
    }
    z = Math.max(y, z + 1);
  }
  const straight = (i: number, j: number) => {
    if (!(i >= 0 && i < S.length && j >= 0 && j < S.length) || !same(S[i][1], S[j][0])) return false;
    const [a, b] = S[i], c = S[j][1], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    return u[0] * v[0] + u[1] * v[1] > 0.5 * Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]);
  };
  const wide = O.map((o) =>
    o.stitch.type === "satin" && o.paths.length > 1 ? Math.max(0, ...o.paths[0].nodes.slice(0, o.paths[1].nodes.length).map((p, i) => dist(p.p as Vec2, o.paths[1].nodes[i].p as Vec2))) : 0,
  );
  // straight runs longer than the column: passages; shorter: a stitch broken in two
  for (let i = 0; i < S.length; ) {
    let j = i;
    while (straight(j, j + 1)) j++;
    if (j > i && S[i][3] !== null) {
      let L = 0;
      for (let z = i; z <= j; z++) L += dist(S[z][0], S[z][1]);
      if (L > 1.15 * wide[S[i][3]!] + 0.4) for (let z = i; z <= j; z++) S[z][2] = S[z][2] || 2;
    }
    i = j + 1;
  }
  const K = S.filter((s) => s[2] !== 1);
  const Ka = K.map((s) => s[0]), Kd = K.map((s) => [s[1][0] - s[0][0], s[1][1] - s[0][1]] as Vec2);
  const KL = Kd.map((d) => Math.max(d[0] ** 2 + d[1] ** 2, 1e-9)), KA = Kd.map((d) => Math.atan2(d[1], d[0])), KQ = K.map((s) => s[3]);
  const sin20 = Math.sin((20 * Math.PI) / 180);
  /** One stitch more the way of the satin around it: the eye does not see it. */
  const blended = (a: Vec2, b: Vec2) => {
    const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], an = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const tot = new Map<number | null, [number, number]>();
    for (let i = 0; i < K.length; i++) {
      const t = Math.max(0, Math.min(1, ((m[0] - Ka[i][0]) * Kd[i][0] + (m[1] - Ka[i][1]) * Kd[i][1]) / KL[i]));
      if (Math.hypot(Ka[i][0] + Kd[i][0] * t - m[0], Ka[i][1] + Kd[i][1] * t - m[1]) >= 0.3) continue;
      const e = tot.get(KQ[i]) ?? [0, 0];
      e[0]++;
      if (Math.abs(Math.sin(KA[i] - an)) < sin20) e[1]++;
      tot.set(KQ[i], e);
    }
    for (const [n0, p] of tot.values()) if (p / n0 >= 0.4) return true;
    return false;
  };
  /** Across at least three long rows of its own column (V106): in narrow columns and tips it is the satin turning. */
  const over = (a: Vec2, b: Vec2, o: number | null) => {
    const u = [b[0] - a[0], b[1] - a[1]], an = Math.atan2(u[1], u[0]);
    let c = 0;
    for (let i = 0; i < K.length; i++) {
      if (KQ[i] !== o || !(KL[i] > 4)) continue;
      const w = [a[0] - Ka[i][0], a[1] - Ka[i][1]];
      let den = Kd[i][0] * u[1] - Kd[i][1] * u[0];
      if (Math.abs(den) < 1e-9) den = 1e-9;
      const t = (w[0] * u[1] - w[1] * u[0]) / den, v = (w[0] * Kd[i][1] - w[1] * Kd[i][0]) / den;
      if (t > 0.05 && t < 0.95 && v > 0.1 && v < 0.9 && Math.abs(Math.sin(KA[i] - an)) > 0.42) c++;
    }
    return c >= 3;
  };
  const ang = (z: number) => Math.atan2(S[z][1][1] - S[z][0][1], S[z][1][0] - S[z][0][0]);
  const turns = (z: number, y: number) => y >= 0 && y < S.length && Math.abs(Math.sin(ang(z) - ang(y))) > 0.42;
  const askew = S.map(([a, b, via, o], z) => {
    if (via || !(z > 0) || S[z - 1][3] !== o || !(dist(a, b) > 0.8)) return false;
    let t = false;
    for (let y = z - 3; y < z + 4 && !t; y++) t = turns(z, y);
    return t && over(a, b, o);
  });
  for (let z = 0; z < S.length; z++) if (askew[z] && ((z && askew[z - 1]) || (z + 1 < S.length && askew[z + 1]))) S[z][2] = 2;
  const W = Math.round(0.4 * PX);
  for (const [a, b, via] of S) {
    const n0 = via ? Math.max(1, Math.round(dist(a, b) / 0.4)) : 1;
    const P: Vec2[] = Array.from({ length: n0 + 1 }, (_, z) => [a[0] + ((b[0] - a[0]) * z) / n0, a[1] + ((b[1] - a[1]) * z) / n0]);
    for (let z = 0; z + 1 < P.length; z++) {
      const [u, v] = [P[z], P[z + 1]];
      const val = !via || blended(n0 === 1 ? a : u, n0 === 1 ? b : v) ? 90 : via === 2 ? 200 : 255;
      im.line(q(u), q(v), val, W);
    }
  }
  // inside the column the splinters between a stitch and the next on the edge do not count: only where at least half the thread shows
  const inside = opened(im, 200, fz);
  const top = new Uint8Array(im.data.length);
  for (let i = 0; i < top.length; i++) top[i] = im.data[i] === 255 || inside[i] ? 1 : 0;
  const area = (px: number) => px / PX ** 2 / 0.4;
  const back = (x: number, y: number): Vec2 => [x / PX + x0, y / PX + y0];
  const pieces = components(top, im.w, im.h)
    .map(([a, x, y, mx, my]) => [area(a), x / PX + x0, y / PX + y0, back(mx, my)] as [number, number, number, Vec2])
    .filter(([m]) => m >= VISTA);
  // the part over the empty letter: where under the thread there is no satin
  const satin = new Img(im.w, im.h);
  for (const [a, b, via] of S) if (!via) satin.line(q(a), q(b), 255, Math.round(0.6 * PX));
  let e = 0, ex = 0, ey = 0;
  for (let i = 0; i < im.data.length; i++)
    if (im.data[i] === 255 && !satin.data[i]) (e++), (ex += i % im.w), (ey += Math.floor(i / im.w));
  let ins = 0;
  for (const z of inside) ins += z;
  return { mm: area(im.count(255) + ins), pieces, empty: area(e), emptyAt: e ? back(ex / e, ey / e) : undefined };
}

/** The pieces of points set to 1, touching by side or corner: [points, first column, first row] (as scipy's label/find_objects), and the middle. */
function components(b: Uint8Array, w: number, h: number): [number, number, number, number, number][] {
  const seen = new Int32Array(w * h), out: [number, number, number, number, number][] = [];
  let id = 0;
  for (let s = 0; s < b.length; s++) {
    if (!b[s] || seen[s]) continue;
    id++;
    let n = 0, cx = Infinity, cy = Infinity, sx = 0, sy = 0;
    const st = [s];
    seen[s] = id;
    while (st.length) {
      const p = st.pop()!, x = p % w, y = (p - x) / w;
      n++;
      (sx += x), (sy += y);
      cx = Math.min(cx, x);
      cy = Math.min(cy, y);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const r = yy * w + xx;
          if (b[r] && !seen[r]) (seen[r] = id), st.push(r);
        }
    }
    out.push([n, cx, cy, sx / n, sy / n]);
  }
  return out;
}

// --- a column not sewn -------------------------------------------------------------------------------------------------
/** controllo.py's scoperte: [piece, part with no thread] of the columns that do not get sewn (V107). */
export function bare(O: DesignObject[], rr: Rec[]): [number, number][] {
  const F = O.map((o, i) => [i, shapeOf(o)] as [number, Ring[][]]).filter(([i]) => O[i].stitch.type !== "running");
  const T = stretches(rr).filter(([a, b, up]) => !up && !same(a, b));
  if (!F.length || !T.length) return [];
  const [bx0, by0, bx1, by1] = boxOf(F.flatMap(([, f]) => f));
  let lx = Infinity, ly = Infinity, hx = -Infinity, hy = -Infinity;
  for (const [a, b] of T) for (const p of [a, b]) (lx = Math.min(lx, p[0])), (ly = Math.min(ly, p[1])), (hx = Math.max(hx, p[0])), (hy = Math.max(hy, p[1]));
  const dx = (bx0 + bx1 - lx - hx) / 2, dy = (by0 + by1 - ly - hy) / 2; // the engine moves the design
  const px = Math.min(20, 6000 / (bx1 - bx0 + 2));
  const q = (x: number, y: number): Vec2 => [(x - bx0 + 1) * px, (y - by0 + 1) * px];
  const im = new Img(Math.trunc((bx1 - bx0 + 2) * px), Math.trunc((by1 - by0 + 2) * px));
  for (const [a, b] of T) im.line(q(a[0] + dx, a[1] + dy), q(b[0] + dx, b[1] + dy), 255, Math.max(2, Math.round(0.6 * px)));
  const out: [number, number][] = [];
  for (const [i, f] of F) {
    const m = new Img(im.w, im.h);
    for (const p of f) p.forEach((r, k) => m.polygon(r.map(([x, y]) => q(x, y)), k ? 0 : 255));
    let n = 0, k = 0;
    for (let z = 0; z < m.data.length; z++)
      if (m.data[z]) {
        n++;
        if (!im.data[z]) k++;
      }
    if (n && k / n > NUDA && k / px ** 2 > 0.5) out.push([i, k / n]);
  }
  return out;
}

// --- a stitch that sticks out --------------------------------------------------------------------------------------------
/** controllo.py's sporge: mm the farthest stitch is outside the part the satin covers. 0 on letters not all of satin. */
export function sticksOut(O: DesignObject[], rr: Rec[]): number {
  return sticksOutAt(O, rr)[0];
}
/** sticksOut and where that stitch is. */
export function sticksOutAt(O: DesignObject[], rr: Rec[]): [number, Vec2 | null] {
  if (O.some((o) => o.stitch.type !== "satin" && o.stitch.type !== "running") || O.every((o) => o.stitch.type === "running")) return [0, null];
  const all: Vec2[] = rr.filter((r) => r[0] === "STITCH").map((r) => [r[1], r[2]]);
  const P = all.filter((p, i) => i === 0 || !same(p, all[i - 1]));
  if (P.length < 3) return [0, null];
  const cos = (R: Vec2[], i: number) => {
    const u = [R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]], v = [R[i + 2][0] - R[i + 1][0], R[i + 2][1] - R[i + 1][1]];
    return (u[0] * v[0] + u[1] * v[1]) / Math.hypot(u[0], u[1]) / Math.hypot(v[0], v[1]);
  };
  // the long stitches broken in two become whole again
  let R: Vec2[] = P.filter((_, i) => i === 0 || i === P.length - 1 || cos(P, i - 1) < 0.9);
  R = R.filter((p, i) => i === 0 || !same(p, R[i - 1]));
  const tri: [Vec2, Vec2, Vec2][] = [];
  for (let i = 0; i + 2 < R.length; i++) {
    if (!(cos(R, i) < -0.5)) continue;
    const [a, b, c] = [R[i], R[i + 1], R[i + 2]];
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2 > 0.01) tri.push([a, b, c]);
  }
  if (!tri.length) return [NaN, null];
  let worst = 0, at: Vec2 | null = null;
  for (const p of P) {
    let m = Infinity;
    for (const t of tri) {
      if (insideRings(p, [t])) {
        m = 0;
        break;
      }
      m = Math.min(m, segDist(p, t[0], t[1]), segDist(p, t[1], t[2]), segDist(p, t[2], t[0]));
    }
    if (m > worst) (worst = m), (at = p);
  }
  return [worst, at];
}
