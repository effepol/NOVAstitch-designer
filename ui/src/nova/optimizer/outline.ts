/**
 * Rev 2323 (the human decision-maker): the drawn outline with its curves, one definition for everything that measures.
 *
 * A path's curved sides (nodes with handles) are read as the engine reads them: the same flattening (crates/core
 * model.rs SubPath::flatten, kurbo 0.13 `flatten`), at the engine's own tolerance for the stitch type. Before, the
 * metro and the judge joined the nodes with straight sides, so a circle drawn with 4 nodes was read as a square
 * (Stemma: 57.6 mm of the metro's "uncovered" came from that).
 *
 * The tolerances are the engine's, technical constants (not parameters): change them only with the engine.
 */
import type { DesignObject, SubPath, Vec2 } from "../../types";

/** The engine's flattening tolerances (mm): fill.rs fill_rings 0.05, satin.rs FLATTEN_TOL 0.05, stitches/mod.rs running 0.02. */
export const FLAT = { fill: 0.05, satin: 0.05, running: 0.02 } as const;

// --- kurbo 0.13.1 flatten, ported line by line (bezpath.rs flatten, cubicbez.rs to_quads/subsegment/eval,
// quadbez.rs estimate_subdiv/determine_subdiv_t/eval): the same operations in the same order, so the same points
type Q = { x0: number; y0: number; x1: number; y1: number; x2: number; y2: number };
type C = Q & { x3: number; y3: number };
type FP = { a0: number; a2: number; u0: number; uscale: number; val: number };

const TO_QUAD_TOL = 0.1;
const D4 = 0.67 * 0.67 * (0.67 * 0.67);
const api = (x: number) => x / (1.0 - 0.67 + Math.sqrt(Math.sqrt(D4 + 0.25 * x * x)));
const apii = (x: number) => x * (1.0 - 0.39 + Math.sqrt(0.39 * 0.39 + 0.25 * x * x));
/** Rust's f64::signum: +0 is 1, −0 is −1, NaN stays NaN. */
const signum = (x: number) => (Number.isNaN(x) ? NaN : x > 0 || Object.is(x, 0) ? 1 : -1);

function cubicEval(c: C, t: number): [number, number] {
  const mt = 1.0 - t;
  return [
    c.x0 * (mt * mt * mt) + (c.x1 * (mt * mt * 3.0) + (c.x2 * (mt * 3.0) + c.x3 * t) * t) * t,
    c.y0 * (mt * mt * mt) + (c.y1 * (mt * mt * 3.0) + (c.y2 * (mt * 3.0) + c.y3 * t) * t) * t,
  ];
}
function quadEval(q: Q, t: number): [number, number] {
  const mt = 1.0 - t;
  return [q.x0 * (mt * mt) + (q.x1 * (mt * 2.0) + q.x2 * t) * t, q.y0 * (mt * mt) + (q.y1 * (mt * 2.0) + q.y2 * t) * t];
}
function subsegment(c: C, t0: number, t1: number): C {
  const [x0, y0] = cubicEval(c, t0), [x3, y3] = cubicEval(c, t1);
  const d: Q = { x0: 3.0 * (c.x1 - c.x0), y0: 3.0 * (c.y1 - c.y0), x1: 3.0 * (c.x2 - c.x1), y1: 3.0 * (c.y2 - c.y1), x2: 3.0 * (c.x3 - c.x2), y2: 3.0 * (c.y3 - c.y2) };
  const scale = (t1 - t0) * (1.0 / 3.0);
  const [da, db] = quadEval(d, t0), [ea, eb] = quadEval(d, t1);
  return { x0, y0, x1: x0 + scale * da, y1: y0 + scale * db, x2: x3 - scale * ea, y2: y3 - scale * eb, x3, y3 };
}
function toQuads(c: C, accuracy: number): Q[] {
  const maxHypot2 = 432.0 * accuracy * accuracy;
  const ex = 3.0 * c.x2 - c.x3 - (3.0 * c.x1 - c.x0), ey = 3.0 * c.y2 - c.y3 - (3.0 * c.y1 - c.y0);
  const err = ex * ex + ey * ey;
  const n = Math.max(1, Math.ceil(Math.pow(err / maxHypot2, 1.0 / 6.0)));
  const out: Q[] = [];
  for (let i = 0; i < n; i++) {
    const s = subsegment(c, i / n, (i + 1) / n);
    const p1x = 3.0 * s.x1 - s.x0, p1y = 3.0 * s.y1 - s.y0, p2x = 3.0 * s.x2 - s.x3, p2y = 3.0 * s.y2 - s.y3;
    out.push({ x0: s.x0, y0: s.y0, x1: (p1x + p2x) / 4.0, y1: (p1y + p2y) / 4.0, x2: s.x3, y2: s.y3 });
  }
  return out;
}
function estimateSubdiv(q: Q, sqrtTol: number): FP {
  const d01x = q.x1 - q.x0, d01y = q.y1 - q.y0, d12x = q.x2 - q.x1, d12y = q.y2 - q.y1;
  const ddx = d01x - d12x, ddy = d01y - d12y;
  const cross = (q.x2 - q.x0) * ddy - (q.y2 - q.y0) * ddx;
  const x0 = (d01x * ddx + d01y * ddy) * (1 / cross);
  const x2 = (d12x * ddx + d12y * ddy) * (1 / cross);
  const scale = Math.abs(cross / (Math.sqrt(ddx * ddx + ddy * ddy) * (x2 - x0)));
  const a0 = api(x0), a2 = api(x2);
  let val = 0.0;
  if (Number.isFinite(scale)) {
    const da = Math.abs(a2 - a0), sqrtScale = Math.sqrt(scale);
    if (signum(x0) === signum(x2)) val = da * sqrtScale;
    else val = (sqrtTol * da) / api(sqrtTol / sqrtScale);
  }
  const u0 = apii(a0), u2 = apii(a2);
  return { a0, a2, u0, uscale: 1 / (u2 - u0), val };
}
const subdivT = (p: FP, x: number) => (apii(p.a0 + (p.a2 - p.a0) * x) - p.u0) * p.uscale;

/** kurbo `flatten` of one cubic from (x0,y0): the points after the start, the end last. */
function flattenCubic(c: C, tolerance: number, out: Vec2[]): void {
  const sqrtTol = Math.sqrt(tolerance);
  const quads = toQuads(c, tolerance * TO_QUAD_TOL);
  const sqrtRemain = sqrtTol * Math.sqrt(1.0 - TO_QUAD_TOL);
  let sum = 0.0;
  const ps = quads.map((q) => {
    const p = estimateSubdiv(q, sqrtRemain);
    sum += p.val;
    return p;
  });
  const n = Math.max(1, Math.ceil((0.5 * sum) / sqrtRemain));
  const step = sum / n;
  let i = 1, valSum = 0.0;
  for (let k = 0; k < quads.length; k++) {
    const q = quads[k], p = ps[k];
    let target = i * step;
    const recip = 1 / p.val;
    while (target < valSum + p.val) {
      out.push(quadEval(q, subdivT(p, (target - valSum) * recip)));
      i += 1;
      if (i === n + 1) break;
      target = i * step;
    }
    valSum += p.val;
  }
  out.push([c.x3, c.y3]);
}

/**
 * A sub-path's points as the engine flattens it (model.rs SubPath::flatten): its first node, then each side, a straight
 * one its end node, a curved one kurbo's points at `tolerance` (at least 0.005); a closed path ends back on its first
 * node; consecutive points within 1e-9 on both axes kept once.
 */
export function flattenSubPath(sp: { closed: boolean; nodes: { p: readonly number[]; i?: readonly number[] | null; o?: readonly number[] | null }[] }, tolerance: number): Vec2[] {
  const n = sp.nodes.length;
  const raw: Vec2[] = [];
  if (!n) return raw;
  raw.push([sp.nodes[0].p[0], sp.nodes[0].p[1]]);
  const segs = sp.closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const a = sp.nodes[s], b = sp.nodes[(s + 1) % n];
    if (!a.o && !b.i) { raw.push([b.p[0], b.p[1]]); continue; }
    const p1 = a.o ?? a.p, p2 = b.i ?? b.p;
    flattenCubic({ x0: a.p[0], y0: a.p[1], x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], x3: b.p[0], y3: b.p[1] }, Math.max(tolerance, 0.005), raw);
  }
  const out: Vec2[] = [raw[0]];
  for (let k = 1; k < raw.length; k++) {
    const a = out[out.length - 1], q = raw[k];
    if (!(Math.abs(a[0] - q[0]) < 1e-9 && Math.abs(a[1] - q[1]) < 1e-9)) out.push(q);
  }
  return out;
}

const signedArea = (r: Vec2[]) => {
  if (r.length < 3) return 0;
  let a = 0.0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a * 0.5;
};

/**
 * A fill's rings as the engine sews it (fill.rs fill_rings): every sub-path flattened at 0.05 mm (an open one closed
 * implicitly), consecutive points within 1e-6 mm kept once, the closing point dropped; a ring of fewer than 3 points
 * or of area within 1e-4 mm² left out.
 */
export function fillRings(paths: readonly SubPath[]): Vec2[][] {
  const out: Vec2[][] = [];
  for (const sp of paths) {
    const f = flattenSubPath(sp, FLAT.fill);
    const pts: Vec2[] = f.length ? [f[0]] : [];
    for (let k = 1; k < f.length; k++) { const a = pts[pts.length - 1]; if (!(Math.hypot(a[0] - f[k][0], a[1] - f[k][1]) < 1e-6)) pts.push(f[k]); }
    if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6) pts.pop();
    if (pts.length >= 3 && Math.abs(signedArea(pts)) > 1e-4) out.push(pts);
  }
  return out;
}

/** The fill rings of an object (empty if it is not a fill). */
export const fillRingsOf = (o: DesignObject): Vec2[][] => (o.stitch.type === "fill" ? fillRings(o.paths) : []);

/**
 * The band a tatami's pull compensation adds to its drawn outline (fill.rs build_grating_ramp): every row lengthened at
 * both ends by `pullComp` mm and by `pullCompPct` of its length (0..1), along the rows and no other way. The other
 * methods, and the gradients, are not read as lengthened. Null: no band, the drawn outline is all.
 * `has`: whether a point lies on a lengthened row, at its own height across the rows, `tol` past its ends allowed.
 */
export function fillBand(o: DesignObject, rings: readonly (readonly Vec2[])[], tol: number): { reach: number; has: (q: Vec2) => boolean } | null {
  const s = o.stitch;
  if (s.type !== "fill" || s.method !== "tatami" || s.gradient || s.ramp || !rings.length) return null;
  const pull = Math.max(0, s.pullComp ?? 0), pct = Math.min(1, Math.max(0, s.pullCompPct ?? 0));
  if (pull <= 0 && pct <= 0) return null;
  const a = (s.angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const turned = rings.map((r) => r.map(([x, y]): Vec2 => [x * cos - y * sin, x * sin + y * cos]));
  // the sides by the mm of height they meet
  const sides = new Map<number, [Vec2, Vec2][]>();
  let x0 = Infinity, x1 = -Infinity;
  for (const ring of turned)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const p = ring[i], q = ring[j];
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
      for (let y = Math.floor(Math.min(p[1], q[1])); y <= Math.floor(Math.max(p[1], q[1])); y++) { const l = sides.get(y); if (l) l.push([p, q]); else sides.set(y, [[p, q]]); }
    }
  return {
    reach: pull + pct * (x1 - x0),
    has: ([qx, qy]) => {
      const x = qx * cos - qy * sin, y = qx * sin + qy * cos;
      const xs: number[] = [];
      for (const [p, q] of sides.get(Math.floor(y)) ?? []) if (p[1] > y !== q[1] > y) xs.push(((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]);
      xs.sort((u, v) => u - v);
      for (let i = 1; i < xs.length; i += 2) { const ext = pull + pct * (xs[i] - xs[i - 1]) + tol; if (x >= xs[i - 1] - ext && x <= xs[i] + ext) return true; }
      return false;
    },
  };
}
