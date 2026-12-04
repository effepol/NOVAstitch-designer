// Module m — the satin's corners: Normale, Mitred, Capped (0.3, Signor Poletti's
// sketch of 02/12; contract, «Angoli del satin»). They take the place of
// Filum's «Angoli» button and apply to every sharp corner of the selected satin
// together (a two-rail satin, «a forma», or a centre-line one, «su percorso»).
//
//   Normale  no cut; one direction line from the inner vertex to the outer one.
//   Mitred   one cut from the outer vertex to the inner one; each piece goes on
//            into the corner with its arm's direction.
//   Capped   one cut from outer edge to outer edge through the inner vertex,
//            across the corner's bisector: a triangle towards the outer vertex,
//            sewn along the cut, and the two arms with their directions.
//
//   Overlap  no cut (Signor Poletti, 03/12): each arm goes on to the corner's outer
//            tip, the two overlapping in the corner; a direction line in each arm
//            just before the corner keeps its stitches' direction to the tip.
//
// Mitred, Capped and Overlap make a «Dividi e dirigi» group (m parte 2) whose source is
// the satin itself; choosing again on the group replaces only the corners'
// lines (recognised by their place), never the ones drawn by hand.

import type { DesignObject, SatinParams, StitchDocument, StitchParams, Vec2 } from "../../types";
import { satinOutline } from "./outline";
import { planSplit, regionsOf, type Line } from "./split";
import { editGroup, splitGroupOf } from "./group";

export type CornerStyle = "normal" | "mitred" | "capped" | "overlap";
/** The styles, in the buttons' order. */
export const CORNER_STYLES: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const unit = (a: Vec2): Vec2 => {
  const l = len(a);
  return l < 1e-12 ? [0, 0] : [a[0] / l, a[1] / l];
};
const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => add(a, mul(sub(b, a), t));

/** Corners turning less than this (degrees) are not corners (as Filum's «Angoli»). */
export const MIN_TURN = 30;

const isSatin = (o: DesignObject | undefined): o is DesignObject & { stitch: StitchParams & SatinParams } => o?.stitch.type === "satin";

/** A sharp corner of a satin's outline. */
export interface Corner {
  /** The inner vertex (where the outline turns inwards) and the outer one. */
  inner: Vec2;
  outer: Vec2;
  /** Index of the inner vertex in the outline. */
  at: number;
  /** From the inner vertex back along each arm's inner side (towards the previous and the next vertex). */
  arms: [Vec2, Vec2];
  /** The corner's bisector at the inner vertex, into the satin (towards the outer vertex). */
  bisector: Vec2;
}

/** The sharp corners of an outline (counter-clockwise): each inner vertex paired with its outer vertex. */
export function cornersOf(ring: Vec2[], minTurn = MIN_TURN): Corner[] {
  const n = ring.length;
  if (n < 4) return [];
  const turnAt = (i: number) => {
    const a = unit(sub(ring[i], ring[(i - 1 + n) % n]));
    const b = unit(sub(ring[(i + 1) % n], ring[i]));
    return { turn: (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI, left: cross(a, b) > 0 };
  };
  const toPrev = (i: number) => unit(sub(ring[(i - 1 + n) % n], ring[i]));
  const toNext = (i: number) => unit(sub(ring[(i + 1) % n], ring[i]));
  const turns = ring.map((_, i) => turnAt(i));
  const out: Corner[] = [];
  const used = new Set<number>();
  turns.forEach((tt, i) => {
    // inner vertex: the outline turns right (inwards) on a counter-clockwise ring
    if (tt.left || tt.turn < minTurn) return;
    const arms: [Vec2, Vec2] = [toPrev(i), toNext(i)];
    const bisector = unit(mul(add(arms[0], arms[1]), -1));
    // its outer vertex: a sharp outward turn ahead along the bisector, the nearest
    let best = -1;
    let bestD = Infinity;
    turns.forEach((u, j) => {
      if (j === i || used.has(j) || !u.left || u.turn < minTurn) return;
      const v = sub(ring[j], ring[i]);
      const d = len(v);
      if (d < 1e-6 || dot(unit(v), bisector) < 0.7) return;
      if (d < bestD) (bestD = d), (best = j);
    });
    if (best < 0) return;
    used.add(best);
    out.push({ inner: ring[i], outer: ring[best], at: i, arms, bisector });
  });
  return out;
}

/** Where a ray from p along d first meets the outline (beyond a hair). */
function rayHit(ring: Vec2[], p: Vec2, d: Vec2): Vec2 | null {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const e = sub(ring[(i + 1) % ring.length], a);
    const den = cross(d, e);
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(a, p);
    const t = cross(w, e) / den;
    const s = cross(w, d) / den;
    if (t > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9 && t < best) best = t;
  }
  return best < Infinity ? add(p, mul(d, best)) : null;
}

/** The point at arc length s from vertex i along the outline (dir +1: towards the next vertex), and the edge there. */
function along(ring: Vec2[], i: number, s: number, dir: 1 | -1): { p: Vec2; edge: Vec2 } {
  const n = ring.length;
  let k = i;
  let left = s;
  for (let step = 0; step < n; step++) {
    const j = (k + dir + n) % n;
    const e = sub(ring[j], ring[k]);
    const l = len(e);
    if (left <= l || step === n - 1) return { p: add(ring[k], mul(e, Math.min(1, left / Math.max(l, 1e-12)))), edge: unit(e) };
    left -= l;
    k = j;
  }
  return { p: ring[i], edge: [1, 0] };
}

/** The rung across arm k at arc length s from the inner vertex: from the inner side straight across (perpendicular to it). */
function armRung(ring: Vec2[], c: Corner, k: 0 | 1, s: number): Line | null {
  const { p, edge } = along(ring, c.at, s, k === 0 ? -1 : 1);
  let d: Vec2 = [-edge[1], edge[0]];
  if (dot(d, c.bisector) < 0) d = mul(d, -1);
  const q = rayHit(ring, p, d);
  return q ? [p, q] : null;
}

/** The corner's lines for a style: cuts and direction lines. */
export function cornerLines(ring: Vec2[], c: Corner, style: CornerStyle): { cuts: Line[]; rungs: Line[]; laps: Line[] } {
  const w = len(sub(c.outer, c.inner));
  if (style === "normal") return { cuts: [], rungs: [[c.inner, c.outer]], laps: [] };
  if (style === "overlap") {
    // no cut: a lap line from the inner vertex to the outer one; each arm keeps its direction, a rung across it before the corner
    const rungs = ([0, 1] as const).map((k) => armRung(ring, c, k, 0.5 * w)).filter((l): l is Line => !!l);
    return { cuts: [], rungs, laps: [[c.inner, c.outer]] };
  }
  // the arms' own direction, straight across each arm at the corner
  const across = (k: 0 | 1): Vec2 => {
    let d: Vec2 = [-c.arms[k][1], c.arms[k][0]];
    if (dot(d, c.bisector) < 0) d = mul(d, -1);
    return d;
  };
  if (style === "mitred") {
    const rungs: Line[] = [];
    for (const k of [0, 1] as const) {
      // in the piece's corner (the triangle between the arm's last rung and the cut), parallel to the arm's rungs
      const q = rayHit(ring, c.inner, across(k));
      if (!q) continue;
      for (const f of [0, 0.85]) rungs.push([lerp(c.inner, c.outer, f), lerp(q, c.outer, f)]);
    }
    return { cuts: [[c.outer, c.inner]], rungs, laps: [] };
  }
  // capped: through the inner vertex, across the bisector, from outer edge to outer edge
  const dir: Vec2 = [-c.bisector[1], c.bisector[0]];
  const ends = [rayHit(ring, c.inner, dir), rayHit(ring, c.inner, mul(dir, -1))];
  if (!ends[0] || !ends[1]) return { cuts: [], rungs: [], laps: [] };
  // ends[k] on arm k's side
  const [e0, e1] = dot(sub(ends[0], c.inner), c.arms[0]) >= dot(sub(ends[1], c.inner), c.arms[0]) ? [ends[0], ends[1]] : [ends[1], ends[0]];
  const rungs: Line[] = [[lerp(e0, c.outer, 0.5), lerp(e1, c.outer, 0.5)]];
  // each arm keeps its direction: a rung across it just past the cut
  [e0, e1].forEach((e, k) => {
    const back = Math.max(0, dot(sub(e, c.inner), c.arms[k as 0 | 1]));
    const r = armRung(ring, c, k as 0 | 1, back + 0.25 * w);
    if (r) rungs.push(r);
  });
  return { cuts: [[e0, e1]], rungs, laps: [] };
}

/** Every line the corners of an outline would get with any style (to tell them from those drawn by hand). */
function allCornerLines(ring: Vec2[]): Line[] {
  return cornersOf(ring).flatMap((c) => CORNER_STYLES.flatMap((s) => {
    const l = cornerLines(ring, c, s);
    return [...l.cuts, ...l.rungs, ...l.laps];
  }));
}

const sameLine = (a: Line, b: Line, tol = 1e-3) =>
  (len(sub(a[0], b[0])) < tol && len(sub(a[1], b[1])) < tol) || (len(sub(a[0], b[1])) < tol && len(sub(a[1], b[0])) < tol);

/**
 * The outlines whose corners the buttons treat: the satin's; in a «Dividi e dirigi»
 * group, that of the satin it was made from or, for a group made from a fill, the
 * outline of its satins together (the fill's outline; build 0.3.0-3, 04/12).
 */
function cornerRings(doc: StitchDocument, id: string): Vec2[][] {
  const g = splitGroupOf(doc, id);
  const o = g ? g.source : doc.objects.find((x) => x.id === id);
  if (!o) return [];
  if (isSatin(o)) {
    const ring = satinOutline(o);
    return ring ? [ring] : [];
  }
  return g ? regionsOf(o).map((r) => r.outer.map((v) => v.p)) : [];
}
/** Each sharp corner with the outline it is a corner of. */
const cornersIn = (rings: Vec2[][]): { ring: Vec2[]; c: Corner }[] => rings.flatMap((ring) => cornersOf(ring).map((c) => ({ ring, c })));

/** How many sharp corners the satin has (0: the buttons say there is none). */
export function cornerCount(doc: StitchDocument, id: string): number {
  return cornersIn(cornerRings(doc, id)).length;
}

/** A Filum guide as a direction line: cut to the outline, through its middle. */
function clipToRing(ring: Vec2[], l: Line): Line | null {
  const m = lerp(l[0], l[1], 0.5);
  const d = unit(sub(l[1], l[0]));
  const a = rayHit(ring, m, mul(d, -1));
  const b = rayHit(ring, m, d);
  return a && b ? [a, b] : null;
}

/** m.corners.apply: the style on every sharp corner of the satin (or of the group it is a piece of). One undo step. */
export function applyCorners(doc: StitchDocument, p: { id: string; style: CornerStyle }): StitchDocument {
  const g = splitGroupOf(doc, p.id);
  const rings = cornerRings(doc, p.id);
  const corners = cornersIn(rings);
  if (!corners.length) return doc;
  const made = corners.map(({ ring, c }) => cornerLines(ring, c, p.style));
  const cuts = made.flatMap((m) => m.cuts);
  const rungs = made.flatMap((m) => m.rungs);
  const laps = made.flatMap((m) => m.laps);
  const known = rings.flatMap(allCornerLines);
  const isCorner = (l: Line) => known.some((x) => sameLine(x, l));
  if (!g) {
    const satin = doc.objects.find((x) => x.id === p.id);
    if (!satin || !isSatin(satin)) return doc;
    const ring = rings[0];
    // the satin's own guides away from the corners stay (as direction lines, or as guides)
    const guides = ((satin.stitch.guides ?? []) as Line[]).filter((l) => {
      const m = lerp(l[0], l[1], 0.5);
      return !corners.some(({ c }) => len(sub(m, lerp(c.inner, c.outer, 0.5))) < 0.75 * len(sub(c.outer, c.inner)) + 1e-9);
    });
    if (p.style === "normal") {
      const all = [...guides, ...rungs];
      return { ...doc, objects: doc.objects.map((x) => (x.id === satin.id ? { ...x, stitch: { ...x.stitch, guides: all } as StitchParams } : x)) };
    }
    const own = guides.map((l) => clipToRing(ring, l)).filter((l): l is Line => !!l);
    const { guides: _g, type: _t, ...settings } = satin.stitch as StitchParams & SatinParams & { type: string };
    void _g;
    void _t;
    const plan = planSplit(doc, { id: satin.id, cuts, directions: [...own, ...rungs], laps, stitch: settings as SatinParams });
    // a piece that would be no column: nothing changes
    return plan && !plan.blocked.length ? plan.doc : doc;
  }
  // a group already made: its corner lines replaced, the ones drawn by hand kept
  const keepCuts = g.cuts.filter((l) => !isCorner(l));
  const keepRungs = g.rungs.filter((l) => !isCorner(l));
  // the laps are all corners': the style chosen now replaces them
  return editGroup(doc, { group: g.id, cuts: [...keepCuts, ...cuts], rungs: [...keepRungs, ...rungs], laps });
}

/** The style the satin's corners have now (for the buttons), null when none or mixed. */
export function cornerStyleOf(doc: StitchDocument, id: string): CornerStyle | null {
  const g = splitGroupOf(doc, id);
  const satin = g ? null : doc.objects.find((x) => x.id === id);
  if (!g && (!satin || !isSatin(satin))) return null;
  const corners = cornersIn(cornerRings(doc, id));
  if (!corners.length) return null;
  const cuts = g ? g.cuts : [];
  const rungs = g ? g.rungs : (((satin?.stitch as SatinParams | undefined)?.guides ?? []) as Line[]);
  const laps = g ? (g.laps ?? []) : [];
  const has = (ls: Line[], l: Line) => ls.some((x) => sameLine(x, l));
  for (const style of ["overlap", "mitred", "capped", "normal"] as const) {
    const all = corners.map(({ ring, c }) => cornerLines(ring, c, style));
    if (all.every((m) => m.cuts.every((l) => has(cuts, l)) && m.rungs.every((l) => has(rungs, l)) && m.laps.every((l) => has(laps, l)))) return style;
  }
  return null;
}
