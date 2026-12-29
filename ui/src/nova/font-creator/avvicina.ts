// NOVAstitch (module p, board P19/P20, rev 2844–2849): «Avvicina le lettere», the rule of module v's
// font/segni/distanze.py (V82, V104) written again in TypeScript, the same numbers: every pair takes the white of «HH»
// (between small letters, of «nn»), then closes or opens as needed to stay between the narrowest gap and a tenth of the
// capital's height at its narrowest point; each letter's width is the one most pairs are happy with, the others are
// written as pairs. Lengths in mm, y down, baseline at y = 0, a letter's origin at x = 0; a pair's value: above zero
// closer (the next letter starts at advance − value). Pure: the Font Creator's step (spacing.ts) uses it.
//
// What the code does not say (v, V104): the shape is made of the nodes (curves broken into points first), not of the
// thread; a pair already narrower than right is not opened unless it is under the narrowest gap, so the result depends
// on where one starts; in a joined script the small letters are never moved.

import { flatten } from "../../lib/geometry";
import type { DesignObject, Vec2 } from "../../types";

// in parts of the capital's height, except POCO (a part of the right white)
const LARGO = 0.1, DRITTE = 0.092, APERTE = 0.09, MINIMO = 0.07, POCO = 0.5, FONDO = 0.3, VEDE = 0.03, RIGA = 0.01;
const GROSSO = 0.2, VUOTO_GROSSO = 1.05; // a stem from a fifth of the height up: a heavy font, its narrowest gap 1.05 mm
const VUOTO = 0.75; // mm: the narrowest gap at the smallest size

export interface Letter {
  name: string;
  objects: DesignObject[];
  advance: number;
}
export interface SpacingInput {
  /** In the font's order (the order decides between equal choices, as in distanze.py). */
  letters: Letter[];
  capHeight: number;
  minScale: number;
  /** "a b" → mm, above zero closer. */
  kerning: Record<string, number>;
}
export interface SpacingResult {
  /** Every letter's new width. */
  advance: Record<string, number>;
  /** The pairs the rule worked out ("a b"), each given its value or none (0: the width alone is right). */
  pairs: Record<string, number>;
  /** The pairs left wide on purpose: closing them would leave too little white. */
  wide: [string, string][];
  /** A joined script: only capitals and figures were moved. */
  joined: boolean;
}

export const pairKey = (a: string, b: string) => `${a} ${b}`;

// --- the shape: points of its outline ----------------------------------------------------------------------------
type Ring = Vec2[];
const pts = (o: DesignObject) => o.paths.filter((s) => s.nodes.length > 1).map((s) => flatten(s, 12));
/** The outline of an object as distanze.py's forma(): rings, or for a running line its points with the 0.2 mm of thread. */
function outline(o: DesignObject): { rings: Ring[]; lines: Vec2[][] } {
  const P = pts(o);
  if (o.stitch.type === "running") return { rings: [], lines: P };
  if (o.stitch.type === "satin") {
    if (P.length < 2) return { rings: [], lines: [] };
    const [a, b] = P;
    if (a.length === b.length) return { rings: a.slice(0, -1).map((_, i) => [a[i], a[i + 1], b[i + 1], b[i]]), lines: [] };
    return { rings: [[...a, ...[...b].reverse()]], lines: [] };
  }
  return { rings: P.filter((p) => p.length > 2), lines: [] };
}
/** The objects that make a letter's shape: all but the running lines, unless it has nothing else. */
const shapeObjects = (objs: DesignObject[]) => {
  const o = objs.filter((x) => x.stitch.type !== "running");
  return o.length ? o : objs;
};

/** Points every `step` along a closed ring or an open line (shapely's segmentize). */
function along(p: Vec2[], step: number, closed: boolean): Vec2[] {
  const out: Vec2[] = [];
  const n = closed ? p.length : p.length - 1;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed && p.length) out.push(p[p.length - 1]);
  return out;
}

// --- small numbers ---------------------------------------------------------------------------------------------------
const fin = Number.isFinite;
/** Round half to even, as numpy and Python. */
export function round(v: number, d: number): number {
  if (!fin(v)) return v;
  const m = 10 ** d, x = v * m, f = Math.floor(x), r = x - f;
  const q = r > 0.5 ? f + 1 : r < 0.5 ? f : f % 2 === 0 ? f : f + 1;
  return q / m;
}
const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
/** A straight line through (x, y): [slope, intercept]. */
function fit(x: number[], y: number[]): [number, number] {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) (sxy += (x[i] - mx) * (y[i] - my)), (sxx += (x[i] - mx) ** 2);
  const p = sxx ? sxy / sxx : 0;
  return [p, my - p * mx];
}
const worst = (x: number[], y: number[], [p, q]: [number, number]) => Math.max(...x.map((v, i) => Math.abs(p * v + q - y[i])));

const isUpper = (c: string) => c !== c.toLowerCase() && c === c.toUpperCase();
const isAlpha = (c: string) => /^\p{L}$/u.test(c);
const isDigit = (c: string) => /^[\p{Nd}\u00B2\u00B3\u00B9\u2070\u2074-\u2079\u2080-\u2089]$/u.test(c);
const isAscii = (c: string) => /^[\x00-\x7f]*$/.test(c);
/** «A» capital, «a» small letter, «0» figure, «.» anything else. */
export const kind = (c: string) => (isUpper(c) ? "A" : isAlpha(c) ? "a" : isDigit(c) ? "0" : ".");
const strange = (c: string) => !isAscii(c);
const even = (c: string) => isAscii(c) && /^[A-Za-z0-9]$/.test(c);
const single = (c: string) => Array.from(c).length === 1;

// --- the font as distanze.py's Font --------------------------------------------------------------------------------
class Font {
  H: number;
  step: number;
  y0: number;
  n: number;
  R: Record<string, Float64Array> = {};
  L: Record<string, Float64Array> = {};
  RD: Record<string, Float64Array> = {};
  LD: Record<string, Float64Array> = {};
  G: Record<string, Letter>;
  names: string[] = [];
  K: Record<string, number>;
  slant = 0;

  constructor(f: SpacingInput) {
    const H = f.capHeight;
    this.H = H;
    this.step = RIGA * H;
    this.y0 = -1.7 * H;
    this.n = Math.trunc(2.5 / RIGA);
    this.G = {};
    this.K = f.kerning;
    for (const g of f.letters) {
      const name = g.name;
      if (!g.objects.length) continue;
      const d = new Float64Array(this.n).fill(-Infinity), s = new Float64Array(this.n).fill(Infinity);
      const put = (x: number, y: number) => {
        const k = Math.min(this.n - 1, Math.max(0, Math.trunc((y - this.y0) / this.step)));
        if (x > d[k]) d[k] = x;
        if (x < s[k]) s[k] = x;
      };
      for (const o of shapeObjects(g.objects)) {
        const { rings, lines } = outline(o);
        for (const r of rings) for (const [x, y] of along(r, this.step / 2, true)) put(x, y);
        // a running line: its thread 0.2 mm wide on every side
        for (const l of lines)
          for (const [x, y] of along(l, this.step / 2, false))
            for (let a = 0; a < 16; a++) put(x + 0.2 * Math.cos((a * Math.PI) / 8), y + 0.2 * Math.sin((a * Math.PI) / 8));
      }
      this.G[name] = g;
      this.names.push(name);
      this.R[name] = d;
      this.L[name] = s;
    }
    // how much the letters lean: the white is measured with them standing up
    const y = Array.from({ length: this.n }, (_, k) => this.y0 + k * this.step);
    const lean: number[] = [];
    for (const c of "HIEl") {
      if (!this.L[c]) continue;
      const k = y.map((_, i) => i).filter((i) => y[i] > -0.75 * H && y[i] < -0.25 * H && fin(this.L[c][i]));
      if (k.length > 20) {
        const ys = k.map((i) => y[i]), xs = k.map((i) => this.L[c][i]), q = fit(ys, xs);
        if (worst(ys, xs, q) < 0.03 * H) lean.push(q[0]);
      }
    }
    const q = lean.length ? median(lean) : 0;
    this.slant = Math.abs(q) > 0.08 ? q : 0;
    for (const c of Object.keys(this.R)) {
      this.RD[c] = this.R[c].map((v, i) => v - this.slant * y[i]);
      this.LD[c] = this.L[c].map((v, i) => v - this.slant * y[i]);
    }
  }

  where(a: string, b: string) {
    return this.G[a].advance - (this.K[pairKey(a, b)] ?? 0);
  }

  /** Where b must start for the narrowest point to be v mm. */
  per(a: string, b: string, v: number): number {
    const R = this.R[a], L = this.L[b], n = this.n, m0 = Math.trunc(v / this.step);
    let m = -Infinity;
    for (let k = -m0; k <= m0; k++) {
      const r0 = Math.max(0, -k), l0 = Math.max(0, k), len = n - Math.max(0, k) - Math.max(0, -k);
      let best = -Infinity;
      for (let i = 0; i < len; i++) {
        const x = R[r0 + i] - L[l0 + i];
        if (fin(x) && x > best) best = x;
      }
      if (best > -Infinity) m = Math.max(m, best + Math.sqrt(Math.max(0, v * v - (k * this.step) ** 2)));
    }
    return m;
  }

  /** mm at the narrowest point when b starts at x. */
  narrow(a: string, b: string, x = this.where(a, b)): number {
    const R = this.R[a], L = this.L[b];
    const I: number[] = [], J: number[] = [];
    for (let i = 0; i < this.n; i++) {
      if (fin(R[i])) I.push(i);
      if (fin(L[i])) J.push(i);
    }
    let m = Infinity;
    for (const i of I)
      for (const j of J) {
        const dx = Math.max(L[j] + x - R[i], 0);
        const d = Math.hypot(dx, (j - i) * this.step);
        if (d < m) m = d;
      }
    return m;
  }

  /** The mean white between the two letters, in the rows where at least one is, down to the lower one's height. */
  white(a: string, b: string, x: number): number {
    const H = this.H, R = this.RD[a], L = this.LD[b];
    const ia: number[] = [], ib: number[] = [];
    for (let i = 0; i < this.n; i++) {
      if (fin(R[i])) ia.push(i);
      if (fin(L[i])) ib.push(i);
    }
    const base = Math.trunc(-this.y0 / this.step);
    let su = Math.max(ia[0], ib[0]), giu = Math.min(ia[ia.length - 1], ib[ib.length - 1], base);
    if (giu - su < 0.15 / RIGA) (su = Math.min(ia[0], ib[0])), (giu = Math.max(ia[ia.length - 1], ib[ib.length - 1]));
    let ra = -Infinity, lb = Infinity;
    for (const i of ia) ra = Math.max(ra, R[i]);
    for (const i of ib) lb = Math.min(lb, L[i]);
    lb += x;
    const m = (ra + lb) / 2, f = (FONDO * H) / 2;
    let s = 0;
    for (let i = su; i <= giu; i++) s += Math.min(m - R[i], f) + Math.min(L[i] + x - m, f);
    return s / (giu - su + 1);
  }

  /** The width of the left stem of «H» (or «I», «n»), in parts of the height. */
  stem(): number {
    const c = [..."HIn"].find((x) => this.G[x])!;
    const rings: Ring[] = [];
    for (const o of shapeObjects(this.G[c].objects)) {
      const { rings: r, lines } = outline(o);
      // a filled shape with holes: its outer ring only (the stem across the hole counts whole, as in distanze.py)
      rings.push(...(o.stitch.type === "satin" ? r : r.slice(0, 1)));
      for (const l of lines) for (let i = 0; i + 1 < l.length; i++) rings.push(thick(l[i], l[i + 1], 0.2));
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) for (const [x, y] of r) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
    const w: number[] = [];
    for (const t of [0.3, 0.35, 0.65, 0.7]) {
      const yy = y0 + (y1 - y0) * t;
      const spans = merged(rings.flatMap((r) => crossings(r, yy))).filter(([a, b]) => b - a > 0.05);
      if (spans.length) w.push(spans[0][1] - spans[0][0]);
    }
    return median(w) / this.H;
  }

  /** Near for the whole height and slanting («AV», «WA»): the two sides lean the same way. */
  slanting(a: string, b: string): boolean {
    if (!(isUpper(a) && isUpper(b))) return false;
    const from = Math.trunc((-this.y0 - 0.8 * this.H) / this.step), to = Math.trunc((-this.y0 - 0.2 * this.H) / this.step);
    const k: number[] = [];
    for (let i = from; i < to; i++) k.push(i);
    const r = k.map((i) => this.RD[a][i]), l = k.map((i) => this.LD[b][i]);
    if (!r.every(fin) || !l.every(fin)) return false;
    const y = k.map((i) => i * this.step), p = fit(y, r), q = fit(y, l);
    const straight = Math.max(worst(y, r, p), worst(y, l, q)) < 0.05 * this.H;
    return straight && p[0] * q[0] > 0 && Math.min(Math.abs(p[0]), Math.abs(q[0])) > 0.15;
  }

  private until(a: string, b: string, q: number): number {
    let lo = -2 * this.H, hi = 4 * this.H, x = 0;
    for (let i = 0; i < 40; i++) {
      x = (lo + hi) / 2;
      if (this.white(a, b, x) < q) lo = x;
      else hi = x;
    }
    return x;
  }

  /** [where b starts, left wide on purpose]. */
  right(a: string, b: string, aim: number, least: number): [number, boolean] {
    if (this.slanting(a, b)) return [this.per(a, b, LARGO * 0.994 * this.H), false];
    const H = this.H, mn = this.per(a, b, least * H), mx = this.per(a, b, LARGO * 0.985 * H);
    const o = this.until(a, b, aim);
    if (!fin(mn)) return [o, false];
    if (o < mn) return [o < mn - 0.05 * H ? Math.max(mn, Math.min(mx, this.per(a, b, APERTE * H))) : mn, false]; // very open («LT»)
    if (o <= mx) return [o, false];
    return this.white(a, b, mx) >= POCO * aim ? [mx, false] : [Math.max(mx, this.until(a, b, POCO * aim)), true];
  }
}

/** A segment w thick on each side, as a ring. */
function thick(a: Vec2, b: Vec2, w: number): Ring {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / d) * w, ny = ((b[0] - a[0]) / d) * w;
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
}
/** The stretches of the level line y inside a ring (even–odd). */
function crossings(r: Ring, y: number): [number, number][] {
  const xs: number[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
  }
  xs.sort((p, q) => p - q);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}
/** Stretches joined where they overlap, left to right. */
function merged(s: [number, number][]): [number, number][] {
  const o = [...s].sort((p, q) => p[0] - q[0]), out: [number, number][] = [];
  for (const [a, b] of o) {
    const l = out[out.length - 1];
    if (l && a <= l[1]) l[1] = Math.max(l[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** The pairs that are really written: letters with letters (never small before capital), figures, signs with anything. */
function pairsOf(F: Font): [string, string][] {
  const M = F.names.filter(single), out: [string, string][] = [];
  for (const a of M)
    for (const b of M) {
      const [ta, tb] = [kind(a), kind(b)];
      if (ta === "a" && tb === "A") continue;
      if (ta === "." && tb === ".") continue;
      if (strange(a) && strange(b)) continue;
      out.push([a, b]);
    }
  return out;
}

/** A joined script: nearly all small letters in a row touch. */
function joinedScript(F: Font): boolean {
  const P: [string, string][] = [];
  for (const a of "aeinmu") for (const b of "aeinmu") if (F.G[a] && F.G[b]) P.push([a, b]);
  return P.length > 0 && P.filter(([a, b]) => F.narrow(a, b) < 0.02 * F.H).length > 0.6 * P.length;
}

/** The widest and narrowest pairs (distanze.py misura): [gap in parts of the height, a, b], widest first. */
export function measure(f: SpacingInput, only = "Aa0"): [number, string, string][] {
  const F = new Font(f);
  return pairsOf(F)
    .filter(([a, b]) => only.includes(kind(a)) && only.includes(kind(b)) && (kind(a) === "0") === (kind(b) === "0"))
    .map(([a, b]) => [F.narrow(a, b) / F.H, a, b] as [number, string, string])
    .sort((p, q) => q[0] - p[0] || (q[1] + q[2] < p[1] + p[2] ? -1 : 1));
}

/** distanze.py's avvicina: the widths and the pairs. `least`: the narrowest gap, in parts of the height (by itself from the font). */
export function closeUp(f: SpacingInput, least?: number): SpacingResult {
  const F = new Font(f), H = F.H;
  let C = pairsOf(F);
  const m = (f.minScale || 1) * H, heavy = F.stem() >= GROSSO, joined = joinedScript(F);
  let minimo = least || (heavy ? Math.min(0.097, Math.max(MINIMO, VUOTO_GROSSO / m)) : Math.min(0.097, Math.max(MINIMO, VUOTO / m)));
  if (joined) C = C.filter(([a]) => kind(a) !== "a"); // a script: the small letters touch on purpose and stay as they are
  const aim = (c: string): [number, number] => {
    const v = Math.min(DRITTE, F.narrow(c, c) / H);
    return [F.white(c, c, F.per(c, c, v * H)), v];
  };
  const [base, v] = aim(F.G.H ? "H" : "n");
  const [low, w] = F.G.n ? aim("n") : [base, v];
  minimo = Math.min(minimo, v, w);
  const X = new Map<string, [string, string, number]>(), wide: [string, string][] = [];
  for (const [a, b] of C) {
    const ta = kind(a), tb = kind(b), key = pairKey(a, b);
    const q = ta === "a" && tb === "a" ? low : ta !== "a" && tb !== "a" ? base : (base + low) / 2;
    let [x, isWide] = F.right(a, b, q, minimo);
    if (joined) {
      // in a script only a pair above the tenth closes; figures never joined; one that is never level («_») stays
      const g = F.narrow(a, b) / H, p = F.per(a, b, APERTE * H);
      X.set(key, [a, b, fin(p) && (g > LARGO || (ta === "0" && tb === "0" && g < MINIMO)) ? p : F.where(a, b)]);
      continue;
    }
    x = Math.min(x, Math.max(F.where(a, b), F.per(a, b, minimo * H))); // nearer already: not opened, unless under the least
    X.set(key, [a, b, x]);
    if (isWide && ta !== "." && tb !== ".") wide.push([a, b]);
  }
  // between which widths the pair is right by itself, with no value written
  const room = new Map<string, [string, number, number][]>();
  for (const [a, b, x] of X.values()) {
    const d = (even(a) && even(b) ? VEDE : 1.7 * VEDE) * H;
    const lo = Math.max(x - d / 2, Math.min(x, F.per(a, b, minimo * H)));
    const dv = F.where(a, b) - x;
    const hi = Math.max(x, Math.min(x + (dv > d ? d : Math.max(0, dv)), F.per(a, b, LARGO * 0.994 * H)));
    if (!room.has(a)) room.set(a, []);
    room.get(a)!.push([b, lo, hi]);
  }
  const advance: Record<string, number> = {}, pairs: Record<string, number> = {};
  for (const [a, L] of room) {
    // the width most pairs are happy with
    const wt = L.map(([b]) => (even(b) ? 3 : 1)), lo = L.map((z) => z[1]), hi = L.map((z) => z[2]);
    const raw = [...lo, ...hi, ...lo.map((l, i) => (l + hi[i]) / 2)];
    const tries = [...new Set(raw.map((p) => (Number.isNaN(p) ? NaN : p)))].sort((p, q) => (Number.isNaN(p) ? 1 : Number.isNaN(q) ? -1 : p - q)).map((p) => round(p, 3));
    const votes = tries.map((p) => L.reduce((s, _, i) => s + (lo[i] <= p + 1e-3 && p <= hi[i] + 1e-3 ? wt[i] : 0), 0));
    const xOf = (b: string) => X.get(pairKey(a, b))![2];
    const evenX = L.filter(([b]) => even(b)).map(([b]) => xOf(b));
    const md = median(evenX.length ? evenX : [xOf(L[0][0])]);
    const top = Math.max(...votes);
    let best = NaN, bd = Infinity;
    tries.forEach((p, i) => {
      if (votes[i] >= 0.97 * top && Math.abs(p - md) < bd) (bd = Math.abs(p - md)), (best = p);
    });
    advance[a] = best;
    for (const [b, l, h] of L) {
      const key = pairKey(a, b), val = round(best - xOf(b), 2);
      pairs[key] = !(l - 1e-3 <= best && best <= h + 1e-3) && val ? val : 0;
    }
  }
  return { advance, pairs, wide, joined };
}
