// Module m — «Dividi e dirigi»: on the selected shape the user draws cut
// lines (green) and direction lines (red). m.split.apply cuts the shape where
// the cut lines cross it and turns each part into a two-rail satin whose
// stitches follow the part's direction line. Nothing is chosen by the
// program: where to cut and which way to sew is what the user drew; only a
// part without a line gets the direction across its long side (a warning in
// Studio; in Assisted there are no red lines, so every part is automatic).
//
// Filum's Cutter cuts a fill along the infinite line through two points, so a
// short cut on a letter would also cut far-away strokes and the result would
// depend on the order of the cuts. Here a cut works only along the segment the
// user drew: each stretch of it inside the shape (a chord) splits the shape
// there, or opens a counter (hole) when it runs from the edge into it.
//
// The parts overlap across each cut by the fabric preset's overlap (module e:
// flat hoop / cap frame; 0.2 mm without a preset), half on each side, so no gap
// opens between the satins when the fabric pulls.
//
// The satin of a part is an ordinary two-rail satin of Filum (rule of 25/11):
// the rails are the two sides of the part's outline between its cuts (the
// cuts are its ends; with one cut, the other end is halfway round the rest of
// the outline, the point farthest from the cut along it; with no cut, or with
// cuts along a side, the two ends that make the most slender column, a flat
// end taken whole). The rungs are node pairs across the column, point by
// point (an optimal alignment of the two rails that never goes back, weighing
// each rung's length and how much it leans along the column), so a curved
// part is sewn along its curve; a direction line is a rung where it lies. Every
// corner of the outline is a node, so the satin covers the part; only slivers a
// cut leaves on a side (folds of a fraction of a millimetre) are closed. The
// rails are never reversed by the engine (reverseRails "none"). A part that
// still has a counter (a closed ring) keeps the slices of the first version.
// Filum's own «Fill → satin» needs rung lines and runs in the engine's worker:
// a pure command cannot call it, so its rule (the ends of a section split at
// half its length) is followed here.

import { bareZones, type BareZone } from "./copertura";
import { columnWidth, SATIN_MIN } from "../font-creator/columnWidth";
import { isOver, limitOf, tooFar } from "../core/trattoScoperto";
import { letterCellOpen } from "../core/registry";
import type { DesignObject, Fabric, FillParams, SatinParams, SplitGroup, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import type { NovaMode } from "../../types";
import { defaultStitch, flatten, uid } from "../../lib/geometry";
import { applyPlan } from "../../lib/convertActions";
import { newObjectDefaults } from "../presets/apply";
import { presetOf } from "../presets/registry";
import { t } from "../core/i18n";
import { sequence } from "./sequence";
import { satinOutline } from "./outline";
import { tidyNumber } from "../format/numbers";
import { DELICATE, STRETCH } from "../../lib/underlay";

/** A point with at most 6 decimals, as the .nsd keeps it. */
const tidyPoint = (p: Vec2): Vec2 => [tidyNumber(p[0]), tidyNumber(p[1])];
import "./texts";
import { derivedName } from "../../lib/objectName";

export type Line = [Vec2, Vec2];

/** Params of m.split.apply. */
export interface SplitParams {
  /** The shape to split (a fill: closed outlines). */
  id: string;
  /** Cut lines (green), each a segment; applied in order. */
  cuts: Line[];
  /** Direction lines (red): each sets the stitch angle of the part it lies in. */
  directions: Line[];
  /** Where the group's sewing starts and ends (none: its leftmost and rightmost ends). */
  start?: Vec2 | null;
  end?: Vec2 | null;
  /** The group's satin settings (made again: the ones it keeps); none: those of new satins. */
  stitch?: SatinParams;
  /** The group to make again (its id stays); none: a new group. */
  group?: string;
  /** false: no cut offered for uncovered links (when checking one). */
  offers?: boolean;
  /**
   * Only the pieces (decision of 05/12): the columns and the red pieces, as the tool's preview
   * shows them after each line; no sewing order, links or T's (worked out on Enter). The red
   * pieces are the same: the T's are tried only where there are none.
   */
  piecesOnly?: boolean;
  /** The group's overlap (mm); none: the fabric preset's. */
  overlap?: number;
  /** false: the runs as the sequence gives them, without B167's net (only for the brother's «today»: fratello.ts). */
  net?: boolean;
  /**
   * NOVAstitch (module m, B127, 0 on #702): the jump to a part standing apart stays a jump at any distance (the cell of a
   * letter: the lettering trims it at its real size). None: whether the Font Creator's letter cell is open (core/registry
   * letterCellOpen). A parameter of the call: not in the group's record, not in the file.
   */
  keepJumps?: boolean;
  /**
   * NOVAstitch (module m, B189.1, B194.1): an S or an E set on the middle of a column's testata goes to a corner of it.
   * None: yes, but in a font's letter (keepJumps, else letterCellOpen) no: there it stays, and the brother takes the
   * corner only where from the middle thread stays in sight (fratello.ts). A parameter of the call, not in the record.
   */
  cornerEnds?: boolean;
  /**
   * Overlap corners (the human decision-maker, 03/12): each a line from a corner's inner vertex
   * to its outer one. No cut: each arm goes on to the corner's outer tip, the two
   * overlapping in the corner.
   */
  laps?: Line[];
  /**
   * The order of the group's underlay (standard, nsd-format #21; the human decision-maker, 06/12, «RD8,
   * seguito»): kept in the record as it was. Sewn "perPart" until "first" comes, after 1.0.
   */
  underlay?: GroupUnderlay;
  /**
   * The group's underlay settings changed by hand (their names in the pieces' nova.edited, e.g.
   * "stitch.contourUnderlay"). The choice by hand wins (rev 1914, the human decision-maker 08/12): contour
   * underlay on, the whole contour; off, none. Missing: automatic, with the threshold.
   */
  handUnderlay?: string[];
  /**
   * The shape as a fill (module p, the Assistito's phase 3, plan #300): a closed shape without
   * its fill (running stitch, a satin, …) is first given the fill a new object gets (the fabric's),
   * an outline whose ends meet counting as closed, then split, in the same undo step: the group
   * is as if the shape had had its fill. Missing: the shape as it is (as before).
   */
  asFill?: boolean;
}

/** SplitGroup.underlay of the standard: "perPart" (missing) or "first" (all the underlays first). */
export type GroupUnderlay = "perPart" | "first";

export interface SplitPlan {
  /** The document with the shape replaced by the satins. */
  doc: StitchDocument;
  /** How many parts (satins). */
  parts: number;
  /** Indices of the parts that got the automatic direction (no line in them). */
  auto: number[];
  /**
   * Pieces that are no column (more than two ends, rails not facing each other,
   * a counter left in them): nothing is sewn, the design stays as it was; each
   * with its outline and a cut that would make it columns (null: none found).
   */
  blocked: { outline: Vec2[]; cut: Line | null }[];
  /** Overlap used at the cuts (mm). */
  overlap: number;
  /** Ids of the new satins, in order. */
  made: string[];
  /**
   * Cuts offered (in grey) where a link stays uncovered: a piece joined to the
   * side of another, with this start and end (the human decision-maker, 01/12), when the
   * program's own T's (the branches, 04/12) could not solve it: the user takes one with a click.
   */
  proposals: Line[];
  /** Stretches of link left uncovered (the warning; with or without a cut offered). */
  uncovered: number;
  /** Counters the contour underlay could not reach inside the shape (their outlines; rev 2187). */
  countersLeft?: Vec2[][];
  /** B205: zones of the shape no column covers (each of BARE_MIN_MM2 or more): said and marked, never a hole in silence. */
  bare?: BareZone[];
  /** The group record's id in `doc` (internal: the branches' rounds). */
  record?: string;
  /** The user's cuts the plan was made with (without the program's T's). */
  cuts?: Line[];
  /** Where the group's sewing starts and ends (the user's points, else the program's). */
  ends?: { start: Vec2; end: Vec2 };
}

// NOVAstitch (module m, B40): in the worker of Enter the fabric's calibration comes with the message (the worker has
// no storage to read it from); null: read it as the app does (newObjectDefaults' own).
let calibrated: { satin?: Partial<SatinParams>; fill?: Partial<FillParams> } | null = null;
export function setSplitCalibration(c: typeof calibrated): void {
  calibrated = c;
}
const objectDefaults = (doc: StitchDocument) => (calibrated ? newObjectDefaults(doc, calibrated) : newObjectDefaults(doc));

/** Overlap between neighbouring parts: the preset's (flat / cap), else 0.2 mm. */
export function overlapFor(doc: StitchDocument): number {
  const p = presetOf(doc);
  if (!p) return 0.2;
  return doc.nova?.hoopKind === "cap" ? p.overlap.cap : p.overlap.flat;
}

/** All the group's objects: pieces, links and contour underlays (each once). */
export function groupIds(g: SplitGroup): string[] {
  return [...new Set([...g.pieceIds, ...g.linkIds, ...(g.contourUnderlayIds ?? [])])];
}

/**
 * The part of the shape `o` a point is in (index in regionsOf): the one holding it, else the one
 * whose outline is nearest (a point on an outline: a jump's landing, a piece's end). -1: no part.
 */
export function partAt(o: DesignObject, q: Vec2): number {
  const regions = regionsOf(o);
  const k = regions.findIndex((r) => insideRegion(r, q));
  if (k >= 0 || !regions.length) return k;
  const edge = (r: Region) => {
    const c = corners(r.outer);
    return Math.min(
      ...c.map((p, i) => {
        const d = sub(c[(i + 1) % c.length], p);
        const L2 = dot(d, d);
        const u = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(q, p), d) / L2)) : 0;
        return len(sub(q, add(p, mul(d, u))));
      }),
    );
  };
  return regions.reduce((m, r, i) => (edge(r) < edge(regions[m]) ? i : m), 0);
}

/** Warnings (i18n keys) the tool shows after the split, by mode. */
export function splitWarnings(plan: SplitPlan, mode: NovaMode): string[] {
  const out: string[] = [];
  if (mode === "studio" && plan.auto.length) out.push("m.split.autoDirection");
  if (plan.blocked.length) out.push("m.split.blocked");
  if (plan.uncovered) out.push("m.split.uncovered");
  if (plan.countersLeft?.length) out.push("m.split.counterLeft");
  if (plan.bare?.length) out.push("m.split.bare");
  return out;
}

// ---------------------------------------------------------------------------
// Plane helpers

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
const midOf = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** A vertex of a ring; `tag` marks where a cut crosses the outline. */
interface V {
  p: Vec2;
  tag?: number;
}
type Ring = V[];
/** A part of the shape: one outline (counter-clockwise) and its counters (clockwise). */
interface Region {
  outer: Ring;
  holes: Ring[];
}

function signedArea(r: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) s += cross(r[i], r[(i + 1) % r.length]);
  return s / 2;
}

/** Even-odd test against rings. */
function insideRings(rings: Vec2[][], q: Vec2): boolean {
  let c = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i];
      const b = r[j];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
  return c;
}
const pts = (r: Ring) => r.map((v) => v.p);
/** A ring's corners without repeats (a cut puts a corner where one already was). */
const corners = (r: Ring): Vec2[] => {
  const p = pts(r).filter((q, i, all) => i === 0 || len(sub(q, all[i - 1])) > 1e-9);
  while (p.length > 1 && len(sub(p[0], p[p.length - 1])) <= 1e-9) p.pop();
  return p;
};
/**
 * A region's edges in horizontal bands, for the inside test (decision of 05/12, speed): a
 * point is tested against the edges of its band only. An edge outside the band never
 * passes the even-odd test's first check, so the answer is the same as insideRings'.
 */
type Bands = { y0: number; h: number; rows: Vec2[][][] };
const bandsOf = new WeakMap<Region, Bands>();
function bands(g: Region): Bands {
  const known = bandsOf.get(g);
  if (known) return known;
  const edges: [Vec2, Vec2][] = [];
  for (const r of [pts(g.outer), ...g.holes.map(pts)]) for (let i = 0, j = r.length - 1; i < r.length; j = i++) edges.push([r[i], r[j]]);
  let [y0, y1] = [Infinity, -Infinity];
  for (const [a] of edges) (y0 = Math.min(y0, a[1])), (y1 = Math.max(y1, a[1]));
  const n = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(edges.length) * 2)));
  const h = Math.max((y1 - y0) / n, 1e-12);
  const row = (y: number) => Math.max(0, Math.min(n - 1, Math.floor((y - y0) / h)));
  const rows: Vec2[][][] = Array.from({ length: n }, () => []);
  for (const e of edges) for (let k = row(Math.min(e[0][1], e[1][1])); k <= row(Math.max(e[0][1], e[1][1])); k++) rows[k].push(e);
  const made = { y0, h, rows };
  bandsOf.set(g, made);
  return made;
}
/** A region's outline without its counters (kept, for its bands). */
const outersOf = new WeakMap<Region, Region>();
function outerOf(g: Region): Region {
  const known = outersOf.get(g) ?? { outer: g.outer, holes: [] };
  outersOf.set(g, known);
  return known;
}
function insideRegion(g: Region, q: Vec2): boolean {
  const b = bands(g);
  const k = Math.floor((q[1] - b.y0) / b.h);
  if (k < 0 || k >= b.rows.length) {
    // above or below every corner: no edge is crossed (the top corner's own height included)
    if (k !== b.rows.length) return false;
  }
  let c = false;
  for (const [a, e] of b.rows[Math.min(k, b.rows.length - 1)])
    if (a[1] > q[1] !== e[1] > q[1] && q[0] < ((e[0] - a[0]) * (q[1] - a[1])) / (e[1] - a[1]) + a[0]) c = !c;
  return c;
}
const regionArea = (g: Region) => Math.abs(signedArea(pts(g.outer))) - g.holes.reduce((s, h) => s + Math.abs(signedArea(pts(h))), 0);

/** The shape's closed outlines as regions: each outline with the counters inside it. */
const regionsMade = new WeakMap<DesignObject, Region[]>();
export function regionsOf(o: DesignObject): Region[] {
  // made once per object (objects are never changed in place): its regions keep their bands
  const known = regionsMade.get(o) ?? workRegions(o);
  regionsMade.set(o, known);
  return [...known];
}
function workRegions(o: DesignObject): Region[] {
  // a satin (the source of its corners' group): its outline
  const satin = o.stitch.type === "satin" ? satinOutline(o) : null;
  const rings = (satin ? [{ closed: true, nodes: satin.map((p) => ({ p })) }] : o.paths)
    .filter((sp) => sp.closed && sp.nodes.length >= 3)
    .map((sp) => {
      const r = flatten(sp, 16);
      if (r.length > 2 && len(sub(r[0], r[r.length - 1])) < 1e-9) r.pop();
      return r.filter((p, i) => i === 0 || len(sub(p, r[i - 1])) > 1e-9);
    })
    .filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1e-9);
  // depth: how many other outlines hold the ring; even = outline, odd = counter
  const depth = rings.map((r, i) => rings.filter((q, j) => j !== i && insideRings([q], r[0])).length);
  const orient = (r: Vec2[], ccw: boolean): Ring => ((signedArea(r) > 0) === ccw ? r : [...r].reverse()).map((p) => ({ p }));
  const outers = rings.map((r, i) => ({ r, i })).filter(({ i }) => depth[i] % 2 === 0);
  const regions: Region[] = outers.map(({ r }) => ({ outer: orient(r, true), holes: [] }));
  rings.forEach((r, i) => {
    if (depth[i] % 2 === 0) return;
    // the smallest outline holding it
    let best = -1;
    outers.forEach(({ r: q }, k) => {
      if (insideRings([q], r[0]) && (best < 0 || Math.abs(signedArea(q)) < Math.abs(signedArea(outers[best].r)))) best = k;
    });
    if (best >= 0) regions[best].holes.push(orient(r, false));
  });
  return regions;
}

// ---------------------------------------------------------------------------
// Cutting along a segment

interface Hit {
  ring: number; // 0 = outer, 1.. = holes
  edge: number;
  te: number; // along the edge
  ts: number; // along the cut
  p: Vec2;
}

/**
 * Where segment a→b meets the region's outlines, along the cut: where it crosses
 * an edge, and every corner lying on it (also where the cut runs along an edge,
 * which then gives no crossing of its own).
 */
function hitsOf(g: Region, a: Vec2, b: Vec2): Hit[] {
  const rings = [g.outer, ...g.holes];
  const d = sub(b, a);
  const L2 = dot(d, d);
  const out: Hit[] = [];
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.length; i++) {
      const p = r[i].p;
      // a corner on the cut
      const tv = dot(sub(p, a), d) / L2;
      if (tv >= 0 && tv <= 1 && Math.abs(cross(d, sub(p, a))) / Math.sqrt(L2) < 1e-7) {
        out.push({ ring: ri, edge: i, te: 0, ts: tv, p });
        continue;
      }
      const q = r[(i + 1) % r.length].p;
      const e = sub(q, p);
      const den = cross(d, e);
      if (Math.abs(den) < 1e-12) continue;
      const w = sub(p, a);
      const ts = cross(w, e) / den;
      const te = cross(w, d) / den;
      // inside the edge (its ends are corners, above)
      if (ts < 0 || ts > 1 || te <= 1e-9 || te >= 1 - 1e-9) continue;
      const at = add(a, mul(d, ts));
      if (len(sub(at, q)) < 1e-7) continue;
      out.push({ ring: ri, edge: i, te, ts, p: at });
    }
  });
  return out.sort((x, y) => x.ts - y.ts);
}

/** Whether q lies on one of the region's outlines (within a hair). */
function onRegionEdge(g: Region, q: Vec2): boolean {
  // only the edges of the bands within 1e-7 of q's height can be that near (the same sums, written out)
  const b = bands(g);
  const n = b.rows.length;
  const k0 = Math.max(0, Math.floor((q[1] - 1e-7 - b.y0) / b.h));
  const k1 = Math.min(n - 1, Math.floor((q[1] + 1e-7 - b.y0) / b.h));
  for (let k = k0; k <= k1; k++)
    for (const [w, p] of b.rows[k]) {
      // the edge from p (the corner before) to w, as the outline runs
      const ex = w[0] - p[0];
      const ey = w[1] - p[1];
      const l2 = ex * ex + ey * ey;
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - p[0]) * ex + (q[1] - p[1]) * ey) / l2));
      if (Math.hypot(q[0] - (p[0] + ex * t), q[1] - (p[1] + ey * t)) < 1e-7) return true;
    }
  return false;
}

/** The stretches of the cut inside the region, in order along it (empty: the cut misses it); a stretch along an outline is not one. */
function chordsOf(g: Region, a: Vec2, b: Vec2): [Hit, Hit][] {
  const hits = hitsOf(g, a, b);
  const out: [Hit, Hit][] = [];
  for (let k = 0; k + 1 < hits.length; k++) {
    const [h0, h1] = [hits[k], hits[k + 1]];
    if (h1.ts - h0.ts < 1e-9) continue;
    const m = midOf(h0.p, h1.p);
    if (insideRegion(g, m) && !onRegionEdge(g, m)) out.push([h0, h1]);
  }
  return out;
}

/** Split region g along the segment a→b: each chord splits an outline or opens a counter. */
function splitRegion(g: Region, a: Vec2, b: Vec2): Region[] {
  const chords = chordsOf(g, a, b);
  if (!chords.length) return [g];
  // put every chord end into its ring as a tagged vertex
  const rings: Ring[] = [g.outer, ...g.holes].map((r) => r.map((v) => ({ p: v.p })));
  const byRing = new Map<number, { edge: number; te: number; tag: number; p: Vec2 }[]>();
  chords.forEach(([h0, h1], k) => {
    for (const [h, tag] of [
      [h0, 2 * k],
      [h1, 2 * k + 1],
    ] as const) {
      if (!byRing.has(h.ring)) byRing.set(h.ring, []);
      byRing.get(h.ring)!.push({ edge: h.edge, te: h.te, tag, p: h.p });
    }
  });
  for (const [ri, list] of byRing) {
    list.sort((x, y) => x.edge - y.edge || x.te - y.te);
    const r = rings[ri];
    const out: Ring = [];
    let k = 0;
    for (let i = 0; i < r.length; i++) {
      out.push(r[i]);
      while (k < list.length && list[k].edge === i) {
        out.push({ p: list[k].p, tag: list[k].tag });
        k++;
      }
    }
    rings[ri] = out;
  }
  let parts: Region[] = [{ outer: rings[0], holes: rings.slice(1) }];
  chords.forEach((_, k) => {
    const [tx, ty] = [2 * k, 2 * k + 1];
    const find = (rg: Region, tag: number) => {
      const all = [rg.outer, ...rg.holes];
      for (let ri = 0; ri < all.length; ri++) {
        const vi = all[ri].findIndex((v) => v.tag === tag);
        if (vi >= 0) return { ri, vi };
      }
      return null;
    };
    const pi = parts.findIndex((rg) => find(rg, tx) && find(rg, ty));
    if (pi < 0) return;
    const rg = parts[pi];
    const X = find(rg, tx)!;
    const Y = find(rg, ty)!;
    const all = [rg.outer, ...rg.holes];
    if (X.ri === Y.ri) {
      // a chord across the outline: two parts, each counter goes with the part holding it
      if (X.ri !== 0) return;
      const r = rg.outer;
      const [i, j] = X.vi < Y.vi ? [X.vi, Y.vi] : [Y.vi, X.vi];
      const ra = r.slice(i, j + 1);
      const rb = [...r.slice(j), ...r.slice(0, i + 1)];
      const holesOf = (q: Ring) => rg.holes.filter((h) => insideRings([pts(q)], h[0].p));
      parts.splice(pi, 1, { outer: ra, holes: holesOf(ra) }, { outer: rb, holes: holesOf(rb) });
      return;
    }
    // a chord from one outline to another: the two join through it (a counter opens)
    const [P, Q] = X.ri < Y.ri ? [X, Y] : [Y, X];
    const rp = all[P.ri];
    const rq = all[Q.ri];
    const joined: Ring = [...rp.slice(0, P.vi + 1), ...rq.slice(Q.vi), ...rq.slice(0, Q.vi + 1), { p: rp[P.vi].p }, ...rp.slice(P.vi + 1)];
    const rest = all.filter((_, ri) => ri !== P.ri && ri !== Q.ri);
    parts[pi] = P.ri === 0 ? { outer: joined, holes: rest.slice(0) } : { outer: rg.outer, holes: [...rg.holes.filter((h) => h !== rp && h !== rq), joined] };
  });
  return parts.filter((rg) => regionArea(rg) > 1e-4);
}

/**
 * Cut every part the segment crosses, the parts passing the cut by half the
 * overlap each: the side ahead of the cut is cut a half-overlap behind it and
 * the other way round, and of each cut only the parts touching the drawn cut
 * are kept.
 */
function cutParts(parts: Region[], cut: Line, overlap: number): Region[] {
  if (!(len(sub(cut[1], cut[0])) > 1e-9)) return parts;
  // a little past its ends: a cut drawn edge to edge (its ends on the outline) still
  // crosses the outline when moved half the overlap, along a slanting edge too
  const u = unit(sub(cut[1], cut[0]));
  const a = sub(cut[0], mul(u, 0.25));
  const b = add(cut[1], mul(u, 0.25));
  const n = unit([-(b[1] - a[1]), b[0] - a[0]]);
  return parts.flatMap((g) => {
    const chords = chordsOf(g, a, b);
    if (!chords.length) return [g];
    // a cut touching the outline on its way (a capped corner's, through the inner
    // vertex; kept to 6 decimals it may pass a hair from it): cut on both sides of
    // the vertex, and each part grows over the cut by half the overlap, sliding along its sides
    const touch = touchOf(g, a, b);
    if (touch) {
      const both = splitRegion(g, a, touch).flatMap((rg) => splitRegion(rg, touch, b));
      return overlap > 0 && both.length > 1 ? both.map((rg) => growOver(rg, a, b, overlap / 2)) : both;
    }
    const plain = splitRegion(g, a, b);
    if (!(overlap > 0) || plain.length < 2) return plain;
    const mids = chords.map(([h0, h1]) => midOf(h0.p, h1.p));
    const h = overlap / 2;
    const side = (k: number) => {
      const off = mul(n, k * h);
      const pieces = splitRegion(g, add(a, off), add(b, off));
      return pieces.length < 2 ? null : pieces.filter((rg) => mids.some((m) => insideRegion(rg, m)));
    };
    // shifted back: the parts ahead, grown back over the cut; shifted ahead: the parts behind
    const ahead = side(-1);
    const behind = side(1);
    if (!ahead || !behind) return plain;
    return [...ahead, ...behind];
  });
}

/** A corner of the outline the cut passes through (within 0.01 µm), away from its ends, with the shape on both sides of it along the cut. */
function touchOf(g: Region, a: Vec2, b: Vec2): Vec2 | null {
  const e = sub(b, a);
  const L = len(e);
  for (const v of pts(g.outer)) {
    const t = dot(sub(v, a), e) / (L * L);
    if (t < 0.02 || t > 0.98 || Math.abs(cross(e, sub(v, a))) / L > 1e-5) continue;
    const step = Math.min(0.05, 0.25 * t * L, 0.25 * (1 - t) * L);
    if (insideRegion(g, sub(v, mul(e, step / L))) && insideRegion(g, add(v, mul(e, step / L)))) return v;
  }
  return null;
}

/**
 * A part grown by h over the cut line a→b: its corners on the line slide along
 * the side they end (an outline goes on straight), so the part passes the cut
 * by h; a corner between two stretches of the cut stays.
 */
function growOver(rg: Region, a: Vec2, b: Vec2, h: number): Region {
  const d = unit(sub(b, a));
  const sd = (q: Vec2) => cross(d, sub(q, a));
  const ring = pts(rg.outer);
  const on = (q: Vec2) => Math.abs(sd(q)) < 1e-6;
  const off = ring.find((q) => !on(q));
  if (!off) return rg;
  const side = Math.sign(sd(off));
  const n = ring.length;
  const neighbour = (i: number, step: 1 | -1) => {
    for (let k = 1; k < n; k++) {
      const q = ring[(i + step * k + n * k) % n];
      if (len(sub(q, ring[i])) > 1e-9) return q;
    }
    return ring[i];
  };
  const outer: Ring = ring.map((p) => {
    if (!on(p)) return { p };
    const sides = [neighbour(ring.indexOf(p), -1), neighbour(ring.indexOf(p), 1)].filter((q) => !on(q));
    if (sides.length !== 1) return { p };
    const e = unit(sub(p, sides[0]));
    const rate = -side * sd(e);
    if (!(rate > 1e-3)) return { p };
    return { p: add(p, mul(e, Math.min(h / rate, 4 * h))) };
  });
  return { outer, holes: rg.holes };
}

// ---------------------------------------------------------------------------
// Lines on the outline (26/11): ends on the shape's outline; a cut must cross
// the shape, a rung (direction line) must lie inside one piece, or it is grey
// and counts for nothing

/**
 * Where a group's start or end dropped at `q` goes (contract, «m parte 3 — risposte
 * alle domande del modulo b», 03/12; as module b's pins, nova/sequence/snap.ts): inside
 * the shape or on its edge, counters included; outside, or in a counter, to the
 * nearest point of the edge.
 */
export function placeEnd(o: DesignObject, q: Vec2): Vec2 {
  return regionsOf(o).some((g) => insideRegion(g, q)) ? q : snapToOutline(o, q);
}

/** The nearest point of the shape's outline (any of its outlines and counters). */
export function snapToOutline(o: DesignObject, q: Vec2): Vec2 {
  let best = Infinity;
  let at: Vec2 = q;
  for (const g of regionsOf(o))
    for (const r of [g.outer, ...g.holes]) {
      const p = pts(r);
      for (let i = 0; i < p.length; i++) {
        const a = p[i];
        const e = sub(p[(i + 1) % p.length], a);
        const l2 = dot(e, e);
        const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, a), e) / l2));
        const f = add(a, mul(e, t));
        const d = len(sub(q, f));
        if (d < best) (best = d), (at = f);
      }
    }
  return at;
}

/**
 * A cut counts when it crosses the shape: from where it first meets the
 * outline to where it last does, it never leaves the shape (passing through a
 * counter is fine), and it does go through it.
 */
const crossings = new WeakMap<Region, Map<string, boolean>>();
function cutCrosses(regions: Region[], c: Line, meets: [boolean, boolean] = [false, false]): boolean {
  // the same cut on the same shape: the same answer (asked again by every making, the T's and the offers)
  if (!regions.length) return workCrosses(regions, c, meets);
  const known = crossings.get(regions[0]) ?? new Map<string, boolean>();
  crossings.set(regions[0], known);
  const key = JSON.stringify([regions.length, c, meets]);
  if (!known.has(key)) known.set(key, workCrosses(regions, c, meets));
  return known.get(key)!;
}
function workCrosses(regions: Region[], c: Line, meets: [boolean, boolean]): boolean {
  const [a, b] = c;
  if (!(len(sub(b, a)) > 1e-9)) return false;
  // an end lying on the outline (as the tool puts it) meets it there
  const onOutline = (q: Vec2) =>
    regions.some((g) =>
      [g.outer, ...g.holes].some((r) => {
        // the same sums as with sub/dot/len, written out
        for (let i = 0; i < r.length; i++) {
          const v = r[i].p;
          const w = r[(i + 1) % r.length].p;
          const ex = w[0] - v[0];
          const ey = w[1] - v[1];
          const l2 = ex * ex + ey * ey;
          const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - v[0]) * ex + (q[1] - v[1]) * ey) / l2));
          if (Math.hypot(q[0] - (v[0] + ex * t), q[1] - (v[1] + ey * t)) < 1e-6) return true;
        }
        return false;
      }),
    );
  // `meets`: an end lying on another cut (a T) meets the shape's edge there too
  const ts = [...regions.flatMap((g) => hitsOf(g, a, b).map((h) => Math.max(0, Math.min(1, h.ts)))), ...(meets[0] || onOutline(a) ? [0] : []), ...(meets[1] || onOutline(b) ? [1] : [])].sort((x, y) => x - y);
  if (ts.length < 2) return false;
  const at = (t: number) => add(a, mul(sub(b, a), t));
  const inShape = (q: Vec2) => regions.some((g) => insideRegion(g, q));
  const inOutline = (q: Vec2) => regions.some((g) => insideRegion(outerOf(g), q));
  let through = false;
  const L = len(sub(b, a));
  for (let k = 0; k + 1 < ts.length; k++) {
    // the same meeting counted twice (an end on the outline): nothing between
    if ((ts[k + 1] - ts[k]) * L < 1e-4) continue;
    const m = at((ts[k] + ts[k + 1]) / 2);
    if (!inOutline(m)) return false;
    if (inShape(m)) through = true;
  }
  return through;
}

/** Whether point q lies on segment c (within a micron). */
function onSegment(q: Vec2, c: Line): boolean {
  const e = sub(c[1], c[0]);
  const l2 = dot(e, e);
  if (l2 < 1e-18) return false;
  const t = dot(sub(q, c[0]), e) / l2;
  return t >= -1e-9 && t <= 1 + 1e-9 && len(sub(q, add(c[0], mul(e, t)))) < 1e-6;
}

/**
 * The cut a T ends on (decision of 01/12): a cut that does not cross the
 * shape by itself but has an end on a cut that does (its base) counts when the
 * rest of it lies in the shape; it is grey when its base is gone or grey.
 * `bases[k]`: the index of cut k's base, null for an ordinary cut.
 */
function cutKinds(regions: Region[], cuts: Line[]): { counts: boolean[]; bases: (number | null)[] } {
  const plain = cuts.map((c) => cutCrosses(regions, c));
  const bases = cuts.map((): number | null => null);
  const counts = [...plain];
  cuts.forEach((c, k) => {
    if (plain[k]) return;
    for (let j = 0; j < cuts.length; j++) {
      if (j === k || !plain[j]) continue;
      const meets: [boolean, boolean] = [onSegment(c[0], cuts[j]), onSegment(c[1], cuts[j])];
      if ((meets[0] || meets[1]) && cutCrosses(regions, c, meets)) {
        counts[k] = true;
        bases[k] = j;
        break;
      }
    }
  });
  return { counts, bases };
}

/** The cuts that count, ordinary ones first and T's after their bases (the order they are applied in). */
function countingCuts(regions: Region[], cuts: Line[]): Line[] {
  const { counts, bases } = cutKinds(regions, cuts);
  const plain = cuts.filter((_, k) => counts[k] && bases[k] === null);
  const tees = cuts.filter((_, k) => counts[k] && bases[k] !== null);
  return [...plain, ...tees];
}

/** Which lines count: cuts that cross the shape (or end on one that does, a T); rungs lying wholly inside one piece. */
export function lineStatus(o: DesignObject, lines: { cuts: Line[]; directions: Line[] }): { cuts: boolean[]; directions: boolean[] } {
  const regions = regionsOf(o);
  const cuts = cutKinds(regions, lines.cuts ?? []).counts;
  let parts = regions;
  for (const c of countingCuts(regions, lines.cuts ?? [])) parts = cutParts(parts, c, 0);
  const directions = (lines.directions ?? []).map((l) => {
    if (!(len(sub(l[1], l[0])) > 1e-9)) return false;
    // inside one piece from one side of the column to the other (its ends may lie on the outline)
    const at = (t: number) => add(l[0], mul(sub(l[1], l[0]), t));
    const holders = parts.filter((g) => insideRegion(g, at(0.5)));
    if (holders.length !== 1) return false;
    for (let i = 1; i < 20; i++) if (!insideRegion(holders[0], at(0.02 + (0.96 * i) / 20))) return false;
    return true;
  });
  return { cuts, directions };
}

// ---------------------------------------------------------------------------
// Directions

/** The part a direction line belongs to: the one holding most of it. */
function partOfLine(parts: Region[], l: Line): number {
  let best = -1;
  let most = 0;
  parts.forEach((g, k) => {
    let n = 0;
    for (let i = 0; i <= 20; i++) if (insideRegion(g, add(l[0], mul(sub(l[1], l[0]), i / 20)))) n++;
    if (n > most) {
      most = n;
      best = k;
    }
  });
  return best;
}

// ---------------------------------------------------------------------------
// A part → two rails

/** Arc length along a polyline (or a ring, closing it). */
function cumulative(p: Vec2[], closed = false): number[] {
  const c = [0];
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + len(sub(p[i], p[i - 1])));
  if (closed) c.push(c[c.length - 1] + len(sub(p[0], p[p.length - 1])));
  return c;
}

/** The point at arc length d along a polyline. */
function pointAt(p: Vec2[], c: number[], d: number): Vec2 {
  const total = c[c.length - 1];
  const x = Math.max(0, Math.min(total, d));
  let lo = 0;
  let hi = c.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (c[m] <= x) lo = m;
    else hi = m;
  }
  const seg = c[hi] - c[lo];
  const q = p[hi % p.length];
  return seg < 1e-12 ? p[lo] : add(p[lo], mul(sub(q, p[lo]), (x - c[lo]) / seg));
}

/** A closed outline walked by arc length. */
class Outline {
  readonly c: number[];
  readonly L: number;
  constructor(readonly p: Vec2[]) {
    this.c = cumulative(p, true);
    this.L = this.c[this.c.length - 1];
  }
  at(d: number): Vec2 {
    const x = ((d % this.L) + this.L) % this.L;
    return pointAt(this.p, this.c, x);
  }
  /** The outline from `from` forward to `to` (arc positions; `to` may pass the start), with its corners. */
  arc(from: number, to: number): Vec2[] {
    const shift = Math.floor(from / this.L) * this.L;
    from -= shift;
    to -= shift;
    while (to < from) to += this.L;
    while (to > from + this.L) to -= this.L;
    const out: Vec2[] = [this.at(from)];
    const n = this.p.length;
    for (let lap = 0; lap < 2; lap++)
      for (let i = 0; i < n; i++) {
        const d = this.c[i] + lap * this.L;
        if (d > from + 1e-9 && d < to - 1e-9) out.push(this.p[i]);
      }
    out.push(this.at(to));
    return out.filter((q, i) => i === 0 || len(sub(q, out[i - 1])) > 1e-9);
  }
}

/**
 * How good two rails are as a column: their mean distance, matched by share
 * of length, over the length of their middle line. A column is narrow and long.
 */
function slenderness(a: Vec2[], b: Vec2[]): number {
  const ca = cumulative(a);
  const cb = cumulative(b);
  const K = 24;
  let w = 0;
  let along = 0;
  let prev: Vec2 | null = null;
  for (let k = 0; k <= K; k++) {
    const p = pointAt(a, ca, (ca[ca.length - 1] * k) / K);
    const q = pointAt(b, cb, (cb[cb.length - 1] * k) / K);
    w += len(sub(p, q));
    const m = midOf(p, q);
    if (prev) along += len(sub(m, prev));
    prev = m;
  }
  return w / (K + 1) / Math.max(along, 1e-9);
}

/** How far (degrees) a cut may turn from the outline on both sides of it and still lie along the piece's flank (a constant of the program, not saved). */
export const SIDE_DEG = 30;

/** A stretch of a piece's outline lying on a cut: an end of the column (the cut crosses the piece) or part of a rail (it runs along its flank). */
interface Run {
  s: number;
  e: number;
  cut: number;
  kind: "end" | "side";
  /** How far (degrees) the cut turns from the outline beside it, the straighter side (Infinity: no side tells). */
  turn?: number;
}

/**
 * Whether the stretch of cut `r` runs along the piece's flank (rule 3, the human decision-maker 08/12): from
 * a quarter, half and three quarters along the cut, straight across it, the outline across the
 * piece runs within `lim` (the cosine of SIDE_DEG) of the cut, nearer than half the cut's length.
 * An end across a column is about as long as the column is wide, and across it lies the column's
 * length: it fails. A flank is a stretch of rail, longer than twice the width beside it (the
 * horn's: 9.2 mm on 2.5 mm).
 */
function alongFlank(o: Outline, r: Run, lim: number): boolean {
  const a = o.at(r.s);
  const b = o.at(r.e);
  const L = len(sub(b, a));
  const c = unit(sub(b, a));
  const P = o.p;
  const n = P.length;
  return [0.25, 0.5, 0.75].every((f) => {
    const m = add(a, mul(sub(b, a), f));
    let best = Infinity;
    let dir: Vec2 | null = null;
    // straight across, into the piece
    const inPiece = (q: Vec2) => {
      let k = false;
      for (let i = 0, j = n - 1; i < n; j = i++) if (P[i][1] > q[1] !== P[j][1] > q[1] && q[0] < ((P[j][0] - P[i][0]) * (q[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) k = !k;
      return k;
    };
    for (const u of ([[-c[1], c[0]], [c[1], -c[0]]] as Vec2[]).filter((u) => inPiece(add(m, mul(u, 0.01))))) {
      for (let i = 0; i < n; i++) {
        const p = P[i];
        const e = sub(P[(i + 1) % n], p);
        const den = u[0] * e[1] - u[1] * e[0];
        if (Math.abs(den) < 1e-12) continue;
        const w = sub(p, m);
        const t = (w[0] * e[1] - w[1] * e[0]) / den;
        const along = (w[0] * u[1] - w[1] * u[0]) / den;
        if (along < 0 || along > 1 || t < 1e-3) continue;
        if (t < best) (best = t), (dir = unit(e));
      }
    }
    return !!dir && Math.abs(dot(c, dir)) > lim && best < L / 2;
  });
}

/** B219 (a): straight across the middle of cut `r`, into the piece, the outline it meets lies on another cut (a strip
 *  between two cuts, not a belly round a counter). */
function acrossOnCut(o: Outline, r: Run, runs: Run[]): boolean {
  const a = o.at(r.s);
  const b = o.at(r.e);
  const c = unit(sub(b, a));
  const m = midOf(a, b);
  const P = o.p;
  const n = P.length;
  let best = Infinity;
  let hit: Vec2 | null = null;
  for (const u of [[-c[1], c[0]], [c[1], -c[0]]] as Vec2[]) {
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const e = sub(P[(i + 1) % n], p);
      const den = u[0] * e[1] - u[1] * e[0];
      if (Math.abs(den) < 1e-12) continue;
      const w = sub(p, m);
      const t = (w[0] * e[1] - w[1] * e[0]) / den;
      const along = (w[0] * u[1] - w[1] * u[0]) / den;
      if (along < 0 || along > 1 || t < 1e-3) continue;
      if (t < best) (best = t), (hit = add(m, mul(u, t)));
    }
  }
  return !!hit && runs.some((x) => x !== r && onSegment(hit!, [o.at(x.s), o.at(x.e)]));
}

/** Stretches of the outline lying on a cut line, as arc positions [s, e], with the cut they lie on and their kind. */
function cutRuns(o: Outline, cutLines: Line[], rungs: Line[] = []): Run[] {
  const n = o.p.length;
  // the cut each edge lies on, or -1
  const onCut = (i: number): number => {
    const p = o.p[i];
    const q = o.p[(i + 1) % n];
    if (len(sub(q, p)) < 1e-9) return -1;
    return cutLines.findIndex(([a, b]) => {
      const d = sub(b, a);
      const l = len(d);
      if (l < 1e-9) return false;
      const off = (r: Vec2) => Math.abs(cross(d, sub(r, a))) / l;
      // along the cut: the drawn segment, a little past its ends (the cut is applied a little longer)
      const t = dot(sub(midOf(p, q), a), d) / l;
      return off(p) < 1e-6 && off(q) < 1e-6 && t > -1e-4 && t < l + 1e-4;
    });
  };
  const which = Array.from({ length: n }, (_, i) => onCut(i));
  if (which.every((w) => w >= 0) || !which.some((w) => w >= 0)) return [];
  // a new stretch where the edge is on no cut before it, or on another cut (a T meets its base at a corner)
  const startsRun = (i: number) => which[i] >= 0 && which[(i - 1 + n) % n] !== which[i];
  const first = which.findIndex((_, i) => startsRun(i));
  const runs: Run[] = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    if (which[i] < 0) continue;
    const startD = o.c[i];
    const endD = o.c[i + 1];
    const last = runs[runs.length - 1];
    if (last && !startsRun(i) && k > 0) last.e = endD < last.e ? endD + o.L : endD;
    else runs.push({ s: startD, e: endD, cut: which[i], kind: "end" });
  }
  // along the flank: the cut turns less than SIDE_DEG from the outline before it and after it
  const lim = Math.cos((SIDE_DEG * Math.PI) / 180);
  const silent: Run[] = [];
  for (const r of runs) {
    const c = unit(sub(o.at(r.e), o.at(r.s)));
    const reach = Math.min(0.3, Math.max(0.05, (r.e - r.s) / 2));
    const before = unit(sub(o.at(r.s), o.at(r.s - reach)));
    const after = unit(sub(o.at(r.e + reach), o.at(r.e)));
    // a side where another cut meets it (a T's base, a T) tells nothing: the outline's side decides
    const at = (x: number, y: number) => Math.min((((x - y) % o.L) + o.L) % o.L, (((y - x) % o.L) + o.L) % o.L) < 1e-6;
    const cutBefore = runs.some((u) => u !== r && at(u.e, r.s));
    const cutAfter = runs.some((u) => u !== r && at(u.s, r.e));
    // (as the outline runs: a mitre's cut turns back on one side, so it is an end)
    const along = [cutBefore ? null : dot(c, before) > lim, cutAfter ? null : dot(c, after) > lim].filter((x): x is boolean => x !== null);
    const deg = (x: number) => (Math.acos(Math.max(-1, Math.min(1, x))) * 180) / Math.PI;
    r.turn = Math.min(cutBefore ? Infinity : deg(dot(c, before)), cutAfter ? Infinity : deg(dot(c, after)));
    if (along.length && along.every(Boolean)) r.kind = "side";
    // B219 (a): no outline beside it (a cut at both its ends): the piece decides, below
    if (!along.length && r.kind === "end") silent.push(r);
    // a rung ending on the cut (not at its ends) makes it part of the rail there (a mitre's cut)
    const [p, q] = [o.at(r.s), o.at(r.e)];
    const inside = (x: Vec2) => onSegment(x, [p, q]) && len(sub(x, p)) > 1e-3 && len(sub(x, q)) > 1e-3;
    if (rungs.some((l) => inside(l[0]) || inside(l[1]))) r.kind = "side";
  }
  // B219 (a): a cut no outline beside tells about, lying along the piece (the outline across it nearer than half its
  // length and running its way: a strip between two cuts), is a flank; but the piece keeps an end of its own (the
  // bowl of a «b» on its stem: its only end)
  for (const r of silent)
    if (alongFlank(o, r, lim) && acrossOnCut(o, r, runs) && runs.some((u) => u !== r && u.kind === "end")) r.kind = "side";
  // two ends in a row (a T meeting its base at a corner) are one end
  const gap = (r: Run, next: Run) => {
    const g = (((next.s - r.e) % o.L) + o.L) % o.L;
    return Math.min(g, o.L - g);
  };
  for (let merged = true; merged && runs.length > 1; ) {
    merged = false;
    for (let k = 0; k < runs.length; k++) {
      const r = runs[k];
      const j = (k + 1) % runs.length;
      const next = runs[j];
      if (r.kind !== "end" || next.kind !== "end" || gap(r, next) > 1e-6) continue;
      let e = next.e;
      while (e < r.e - 1e-9) e += o.L;
      r.e = e;
      r.turn = Infinity;
      runs.splice(j, 1);
      merged = true;
      break;
    }
  }
  return runs;
}

type Rails = [Vec2[], Vec2[]];

/** Length of the middle line of two rails matched by share of length. */
function midLength(a: Vec2[], b: Vec2[]): number {
  const ca = cumulative(a);
  const cb = cumulative(b);
  const K = 24;
  let along = 0;
  let prev: Vec2 | null = null;
  for (let k = 0; k <= K; k++) {
    const m = midOf(pointAt(a, ca, (ca[ca.length - 1] * k) / K), pointAt(b, cb, (cb[cb.length - 1] * k) / K));
    if (prev) along += len(sub(m, prev));
    prev = m;
  }
  return along;
}

/**
 * The end of a column near the outline point at `d`: a flat end, that is a
 * side between two corners (a turn of more than 45°), no longer than `reach`,
 * starting within `reach` of the point and lying across the column (at least
 * 60° from the way from its middle to `inner`, a point of the column's middle
 * line a little way in) and not `banned` (a cut along a side); else the point itself.
 */
function endStretch(o: Outline, d: number, reach: number, inner: Vec2, banned: (d: number) => boolean): [number, number] {
  const n = o.p.length;
  const corner = (i: number) => {
    const u = unit(sub(o.p[i], o.p[(i - 1 + n) % n]));
    const v = unit(sub(o.p[(i + 1) % n], o.p[i]));
    return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) > Math.PI / 4;
  };
  const cs = o.p.map((_, i) => i).filter(corner).map((i) => o.c[i]);
  if (cs.length < 2) return [d, d];
  const x = ((d % o.L) + o.L) % o.L;
  let best: { r: [number, number]; across: number } | null = null;
  for (let k = 0; k < cs.length; k++) {
    const s0 = cs[k];
    let s1 = cs[(k + 1) % cs.length];
    if (s1 <= s0) s1 += o.L;
    if (s1 - s0 > reach || banned((s0 + s1) / 2)) continue;
    // how far the point is from this side, along the outline
    const into = (((x - s0) % o.L) + o.L) % o.L;
    const gap = into <= s1 - s0 ? 0 : Math.min(into - (s1 - s0), o.L - into);
    if (gap > reach / 2) continue;
    const across = Math.abs(dot(unit(sub(o.at(s1), o.at(s0))), unit(sub(inner, midOf(o.at(s0), o.at(s1))))));
    if (across >= 0.5) continue;
    if (!best || across < best.across) best = { r: [s0, s1], across };
  }
  if (!best) return [d, d];
  const shift = d - x;
  // the side as positions around the point (the start not after it by more than a lap)
  let [r0, r1] = best.r;
  while (r0 - x > o.L / 2) (r0 -= o.L), (r1 -= o.L);
  while (x - r0 > o.L / 2) (r0 += o.L), (r1 += o.L);
  return [r0 + shift, r1 + shift];
}

/** A tip is a corner where the outline, over half a millimetre either side, turns by more than this (an angle sharper than 90°). */
const TIP_TURN = Math.PI / 2;

/**
 * The sharpest tip of the outline within `reach` of position d along it (decision of 07/12): a
 * corner pointing out of the shape where the outline turns by more than 90°, seen over half a
 * millimetre either side (a rounded tip counts too). Its position near d (the same lap), or null.
 */
function tipNear(o: Outline, d: number, reach: number, banned: (d: number) => boolean): number | null {
  const x = ((d % o.L) + o.L) % o.L;
  const w = Math.min(0.5, o.L / 8);
  let best: { at: number; turn: number } | null = null;
  for (let i = 0; i < o.p.length; i++) {
    let dd = o.c[i] - x;
    if (dd > o.L / 2) dd -= o.L;
    if (dd < -o.L / 2) dd += o.L;
    if (Math.abs(dd) > reach || banned(o.c[i])) continue;
    const u = unit(sub(o.p[i], o.at(o.c[i] - w)));
    const v = unit(sub(o.at(o.c[i] + w), o.p[i]));
    // pointing out: the outline turns left (outlines run anticlockwise)
    if (cross(u, v) <= 0) continue;
    const turn = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
    if (turn > TIP_TURN && (!best || turn > best.turn + 1e-9)) best = { at: d + dd, turn };
  }
  return best ? best.at : null;
}

/** Rails from the ends: rail 1 from the first end to the second along one side, rail 2 along the other. */
function railsBetween(o: Outline, e1: [number, number], e2: [number, number]): Rails {
  // e = [start, end] of an end stretch, in the outline's direction
  return [o.arc(e1[1], e2[0]), o.arc(e2[1], e1[0] + o.L).reverse()];
}

/** A column's rails and the cuts they start and end on (null: an end the program chose). */
interface Column {
  rails: Rails;
  ends: [Run | null, Run | null];
}

/**
 * A round or oval outline (B97): convex, with no corner (no turn of more than 45° between two nodes of the outline as
 * sampled every twentieth of its length).
 */
function roundish(o: Outline): boolean {
  const K = 20;
  const ps = Array.from({ length: K }, (_, k) => o.at((o.L * k) / K));
  let sign = 0;
  for (let k = 0; k < K; k++) {
    const u = sub(ps[(k + 1) % K], ps[k]);
    const v = sub(ps[(k + 2) % K], ps[(k + 1) % K]);
    const c = cross(u, v);
    if (Math.abs(c) > 1e-12) {
      if (sign && Math.sign(c) !== sign) return false;
      sign = Math.sign(c);
    }
    if (Math.acos(Math.max(-1, Math.min(1, dot(unit(u), unit(v))))) > Math.PI / 4) return false;
  }
  return true;
}

/** From this length over width a round piece is an oval (B98, the Architect's proposal). */
const OVAL = 1.1;

/**
 * The way of the stitches of a round piece with no direction line (the human decision-maker, B98): a round one horizontally; an
 * oval (longer than OVAL times its width) across its length, the short way, however it leans.
 */
function roundAcross(o: Outline): Vec2 {
  const K = 360;
  const ps = Array.from({ length: K }, (_, k) => o.at((o.L * k) / K));
  const m = mul(ps.reduce((s, q) => add(s, q), [0, 0] as Vec2), 1 / K);
  let [xx, xy, yy] = [0, 0, 0];
  for (const p of ps) {
    const [x, y] = sub(p, m);
    (xx += x * x), (xy += x * y), (yy += y * y);
  }
  // the long axis: the main direction of the outline's points
  const t = 0.5 * Math.atan2(2 * xy, xx - yy);
  const long: Vec2 = [Math.cos(t), Math.sin(t)];
  const short: Vec2 = [-long[1], long[0]];
  const extent = (u: Vec2) => Math.max(...ps.map((p) => dot(p, u))) - Math.min(...ps.map((p) => dot(p, u)));
  return extent(long) > OVAL * extent(short) ? short : [1, 0];
}

/**
 * A round or oval piece (the human decision-maker, 27/12, B97-B98): the line through its middle across the stitches parts its
 * outline in two halves, the rails, so the stitches go side to side in rows and never fan out. Its ends are the two
 * points of the outline furthest along that line; null where they can't be had (a cut there).
 */
function roundRails(o: Outline, across: Vec2, banned: (d: number) => boolean): Rails | null {
  const v: Vec2 = [-across[1], across[0]];
  const K = 720;
  let lo = { d: NaN, x: Infinity };
  let hi = { d: NaN, x: -Infinity };
  for (let k = 0; k < K; k++) {
    const d = (o.L * k) / K;
    if (banned(d)) continue;
    const x = dot(o.at(d), v);
    if (x < lo.x) lo = { d, x };
    if (x > hi.x) hi = { d, x };
  }
  if (!Number.isFinite(lo.d) || !Number.isFinite(hi.d) || lo.d === hi.d) return null;
  return railsBetween(o, [lo.d, lo.d], [hi.d, hi.d]);
}

/**
 * The rails rule (the human decision-maker, 02/12): a cut crossing the piece is an end of
 * its column; the two stretches of outline between the ends are rail 1 and
 * rail 2; a cut along the piece's flank is part of the rail it lies on. Two
 * ends: the rails between them. One: the other end is the far end of the
 * piece. None: the two ends that make the most slender column, never on a cut
 * along a flank. More than two: no column (null).
 */
/**
 * NOVAstitch (module m, B205 and B213, the human decision-maker, 31/12: the parts cover the whole shape, no hole). An
 * end made of two cuts at an angle (a Y cut from one vertex, an L) leaves the triangle between the line from one of its
 * corners to the other (its mouth) and the cuts. Where the making as before leaves a zone bare (planSplit), that
 * triangle is a piece of its own: the column beside it ends at the mouth, straight, and the triangle is sewn from the
 * mouth to the point, its rows parallel to the mouth (pointedEnd, mouthsFor). An end within POINTED_MM of straight is
 * straight.
 */
const POINTED_MM = 0.3;
/** B213: the mouths of this making (planSplit): cuts of the program, unseen, like the T's. */
let mouthsNow: Line[] = [];
/** B213: the program's direction line in each triangle a mouth parts (rows parallel to the mouth, or to the user's line in
 *  the column beyond it): only where the user drew none in it. */
let mouthDirsNow: Line[] = [];
/** B213: set only where the making as before (no triangle to a point) leaves a zone bare: then a triangle goes to a point. */
let pointsOn = false;
const samePoint = (a: Vec2, b: Vec2) => len(sub(a, b)) < 0.05;
const sameChord = (x: Line, y: Line) => (samePoint(x[0], y[0]) && samePoint(x[1], y[1])) || (samePoint(x[0], y[1]) && samePoint(x[1], y[0]));
/** The point of an end farthest from the line between its two corners (its distance from it, and where on the outline). */
function endTip(o: Outline, s: number, e: number): { d: number; h: number } {
  let t = e;
  while (t < s - 1e-9) t += o.L;
  const a = o.at(s), b = o.at(t);
  const ab = sub(b, a);
  const L = len(ab);
  if (L < 1e-9) return { d: s, h: 0 };
  let best = s, bd = 0;
  for (let i = 0; i < o.p.length; i++)
    for (const d of [o.c[i], o.c[i] + o.L]) {
      if (d <= s + 1e-9 || d >= t - 1e-9) continue;
      const q = sub(o.p[i], a);
      const h = Math.abs(ab[0] * q[1] - ab[1] * q[0]) / L;
      if (h > bd) (bd = h), (best = d);
    }
  return { d: best >= o.L ? best - o.L : best, h: bd };
}
/**
 * B213 (the human decision-maker, 31/12, «è il modo corretto»): a piece that is a triangle, an end of two cuts at an
 * angle and, across, one straight stretch from one corner of it to the other (the shape's edge, or a mouth: the cut of
 * the program planSplit puts there), is a column of its own: that stretch one end, straight; its two cuts the rails, to
 * the point. Any other end stays as it is.
 */
function pointedEnd(o: Outline, end: Run): [number, number] {
  if (!pointsOn) return [end.s, end.e];
  const t = endTip(o, end.s, end.e);
  if (t.h <= POINTED_MM) return [end.s, end.e];
  let span = end.e - end.s;
  while (span < 0) span += o.L;
  const rest = o.L - span;
  const across = len(sub(o.at(end.e), o.at(end.s)));
  return Math.abs(rest - across) < 0.05 ? [t.d, t.d] : [end.s, end.e];
}

function columnRails(o: Outline, runs: Run[], across: Vec2 | null = null): Column | null {
  const ends = runs.filter((r) => r.kind === "end");
  if (ends.length > 2) return null;
  if (ends.length === 2) return { rails: railsBetween(o, pointedEnd(o, ends[0]), pointedEnd(o, ends[1])), ends: [ends[0], ends[1]] };
  // an end the program chooses is never on a cut along a flank
  const banned = (d: number) =>
    runs.some((r) => {
      const x = (((d - r.s) % o.L) + o.L) % o.L;
      return x <= r.e - r.s + 0.5 || x >= o.L - 0.5;
    });
  // a flat end (between two corners near the end point) is an end edge, not a point
  const flatEnds = (s: [number, number], t: number, fixed: boolean): [[number, number], [number, number]] => {
    const r = railsBetween(o, s, [t, t]);
    const along = midLength(r[0], r[1]);
    const width = slenderness(r[0], r[1]) * along;
    const reach = 1.5 * width;
    // the column's direction at each end: from the end to its middle about one width in
    const f = Math.max(0.02, Math.min(0.25, width / Math.max(along, 1e-9)));
    const ca = cumulative(r[0]);
    const cb = cumulative(r[1]);
    const inAt = (f: number) => midOf(pointAt(r[0], ca, ca[ca.length - 1] * f), pointAt(r[1], cb, cb[cb.length - 1] * f));
    // a pointed end (decision of 07/12): an end the program chooses that is a point, with a sharp
    // tip of the outline near it, goes on the tip, so the satin sews the tip and covers the underlay
    const free = (d: number, inner: Vec2): [number, number] => {
      const e = endStretch(o, d, reach, inner, banned);
      if (e[0] !== e[1] || !tips) return e;
      const tip = tipNear(o, d, reach + 1, banned);
      return tip === null ? e : [tip, tip];
    };
    const e1 = fixed ? s : free(s[0], inAt(f));
    const e2 = free(t, inAt(1 - f));
    return [e1, e2];
  };
  if (ends.length === 1) {
    // the other end: the far end of the piece, halfway round the rest of the outline
    const { s, e } = ends[0];
    const far = e + (s + o.L - e) / 2;
    const pe = pointedEnd(o, ends[0]);
    if (pe[0] !== s || pe[1] !== e) return { rails: railsBetween(o, pe, [e, s]), ends: [ends[0], null] };
    const [e1, e2] = flatEnds([s, e], far, true);
    return { rails: railsBetween(o, e1, e2), ends: [ends[0], null] };
  }
  // no end: the most slender column over all pairs of ends (coarse, then finer)
  const N = 72;
  const score = (s: number, t: number) => {
    const K = 16;
    const span = (((t - s) % o.L) + o.L) % o.L;
    let w = 0;
    let along = 0;
    let prev: Vec2 | null = null;
    for (let k = 0; k <= K; k++) {
      const p = o.at(s + (span * k) / K);
      const q = o.at(s - ((o.L - span) * k) / K);
      w += len(sub(p, q));
      const m = midOf(p, q);
      if (prev) along += len(sub(m, prev));
      prev = m;
    }
    return w / (K + 1) / Math.max(along, 1e-9);
  };
  let best = { s: 0, t: o.L / 2, v: Infinity };
  const consider = (s: number, t: number) => {
    if (banned(s) || banned(t)) return;
    const v = score(s, t);
    if (v < best.v) best = { s, t, v };
  };
  for (let i = 0; i < N; i++) for (let j = Math.ceil(N * 0.2); j <= Math.floor(N * 0.8); j++) consider((o.L * i) / N, (o.L * (i + j)) / N);
  for (let round = 0; round < 3; round++) {
    const h = o.L / N / Math.pow(4, round);
    const b0 = best;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) consider(b0.s + (i * h) / 2, b0.t + (j * h) / 2);
  }
  if (!Number.isFinite(best.v)) return null;
  const [e1, e2] = flatEnds([best.s, best.s], best.t, false);
  const rails = railsBetween(o, e1, e2);
  // a piece about as wide as long (the dot of the «i», 16/12): the slenderest pair of points may give one rail a
  // short stretch of a side and the other the rest of the outline, and the satin leaves a corner bare. There, the two
  // facing flat sides that make the slenderest column are the ends
  if (!lopsided(rails)) return { rails, ends: [null, null] };
  const sides = facingSides(o, banned);
  if (sides) return { rails: sides, ends: [null, null] };
  // no such sides: only a round or oval piece (B97), untouched by any cut, the two halves across the stitches' way
  if (runs.length || !roundish(o)) return { rails, ends: [null, null] };
  const halves = roundRails(o, across ?? roundAcross(o), banned);
  return halves ? { rails: halves, ends: [null, null] } : { rails, ends: [null, null] };
}

/** One rail less than half the other's length. */
function lopsided([a, b]: Rails): boolean {
  const la = cumulative(a).at(-1) ?? 0, lb = cumulative(b).at(-1) ?? 0;
  return Math.min(la, lb) < 0.5 * Math.max(la, lb);
}

/**
 * The rails between two facing flat sides of the outline (each a stretch between two corners, a turn of more than
 * 45°, not `banned`), the slenderest pair not lopsided itself; else null.
 */
function facingSides(o: Outline, banned: (d: number) => boolean): Rails | null {
  const n = o.p.length;
  const corner = (i: number) => {
    const u = unit(sub(o.p[i], o.p[(i - 1 + n) % n]));
    const v = unit(sub(o.p[(i + 1) % n], o.p[i]));
    return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) > Math.PI / 4;
  };
  const cs = o.p.map((_, i) => i).filter(corner).map((i) => o.c[i]);
  if (cs.length < 4) return null;
  const sides = cs.map((c, k) => {
    let e = cs[(k + 1) % cs.length];
    if (e <= c) e += o.L;
    return [c, e] as [number, number];
  });
  let best: { rails: Rails; v: number } | null = null;
  for (let i = 0; i < sides.length; i++)
    for (let j = i + 2; j < sides.length; j++) {
      if ((j + 1) % sides.length === i) continue; // neighbours: no rail between them
      const [a, b] = [sides[i], sides[j]];
      if (banned((a[0] + a[1]) / 2) || banned((b[0] + b[1]) / 2)) continue;
      const rails = railsBetween(o, a, b);
      if (lopsided(rails)) continue;
      const v = slenderness(rails[0], rails[1]);
      if (!best || v < best.v) best = { rails, v };
    }
  return best ? best.rails : null;
}

/** Hits of the line through m along n with a polyline: arc position on it and distance along the line. */
function lineHits(m: Vec2, n: Vec2, p: Vec2[], c: number[]): { d: number; s: number }[] {
  const out: { d: number; s: number }[] = [];
  for (let i = 1; i < p.length; i++) {
    const e = sub(p[i], p[i - 1]);
    const den = cross(n, e);
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(p[i - 1], m);
    const s = cross(w, e) / den;
    const u = cross(w, n) / den;
    if (u < -1e-9 || u > 1 + 1e-9) continue;
    out.push({ d: c[i - 1] + u * (c[i] - c[i - 1]), s });
  }
  return out;
}

/** Arc positions sampled along a polyline: evenly, plus every corner. */
function samples(c: number[], step: number): number[] {
  const L = c[c.length - 1];
  const n = Math.max(2, Math.min(1200, Math.ceil(L / step)));
  const out = new Set<number>();
  for (let k = 0; k <= n; k++) out.add((L * k) / n);
  for (const d of c) out.add(d);
  return [...out].sort((x, y) => x - y).filter((d, i, arr) => i === 0 || d - arr[i - 1] > 1e-7);
}

/**
 * Node pairs (rungs) across the column, as arc positions on both rails: the
 * shortest way to pair the two rails from end to end without ever going back
 * on either (an optimal alignment), so the rungs never cross and lie across
 * the column point by point; every corner of both rails is a node; each
 * direction line is a rung where it lies (the path goes through it).
 */
/**
 * The pairing without direction lines, kept (decision of 05/12, speed): it does not change when a
 * direction is drawn, and a long piece costs most of its time there. The last 50 pairings.
 */
const plainPairs = new Map<string, { pairs: [number, number][]; forced: [number, number][] }>();
function pairRails(a: Vec2[], b: Vec2[], directions: Line[], middle: Vec2[] | null): { pairs: [number, number][]; forced: [number, number][] } {
  if (directions.length || middle) return workPairs(a, b, directions, middle);
  const key = JSON.stringify([a, b]);
  const known = plainPairs.get(key);
  noted?.pairs.add(key);
  if (known) return { pairs: known.pairs.map((p): [number, number] => [p[0], p[1]]), forced: [] };
  const made = workPairs(a, b, directions, middle);
  plainPairs.set(key, made);
  if (plainPairs.size > 50) plainPairs.delete(plainPairs.keys().next().value!);
  return { pairs: made.pairs.map((p): [number, number] => [p[0], p[1]]), forced: [] };
}
function workPairs(a: Vec2[], b: Vec2[], directions: Line[], middle: Vec2[] | null): { pairs: [number, number][]; forced: [number, number][] } {
  const ca = cumulative(a);
  const cb = cumulative(b);
  const step = Math.max(0.15, Math.max(ca[ca.length - 1], cb[cb.length - 1]) / 1000);
  // each direction line is a rung where it lies: where its line meets the two rails
  const forced: [number, number][] = [];
  for (const l of directions) {
    const mid = midOf(l[0], l[1]);
    const dir = unit(sub(l[1], l[0]));
    const near = (hits: { d: number; s: number }[]) => (hits.length ? hits.reduce((p, q) => (Math.abs(q.s) < Math.abs(p.s) ? q : p)).d : null);
    const x = near(lineHits(mid, dir, a, ca));
    const y = near(lineHits(mid, dir, b, cb));
    // lines that would cross one another keep the first
    if (x !== null && y !== null && forced.every(([p, q]) => (p - x) * (q - y) > 0)) forced.push([x, y]);
  }
  const sa = [...new Set([...samples(ca, step), ...forced.map((f) => f[0])])].sort((p, q) => p - q);
  const sb = [...new Set([...samples(cb, step), ...forced.map((f) => f[1])])].sort((p, q) => p - q);
  const fixed = forced.map(([x, y]) => [sa.indexOf(x), sb.indexOf(y)] as [number, number]);
  // the path goes through each such rung: every cell is wholly before it or wholly after it,
  // and no diagonal step jumps from before to after past it
  const barred = (i: number, j: number) => fixed.some(([fi, fj]) => !((i <= fi && j <= fj) || (i >= fi && j >= fj)));
  const jumps = (i: number, j: number) =>
    fixed.some(([fi, fj]) => {
      const before = i - 1 <= fi && j - 1 <= fj && !(i - 1 === fi && j - 1 === fj);
      const after = i >= fi && j >= fj && !(i === fi && j === fj);
      return before && after;
    });
  const pa = sa.map((d) => pointAt(a, ca, d));
  const pb = sb.map((d) => pointAt(b, cb, d));
  const n = sa.length;
  const m = sb.length;
  // the column's direction where a rung would be: along the middle line given
  // (none: rungs are weighed by their length only)
  const LA = ca[ca.length - 1];
  const LB = cb[cb.length - 1];
  const mc = middle ? cumulative(middle) : [0];
  const ML = mc[mc.length - 1];
  const reachT = Math.max(0.5, ML / 40);
  const T = 1024;
  const table = Array.from({ length: T + 1 }, (_, k): Vec2 => (middle ? unit(sub(pointAt(middle, mc, (k / T) * ML + reachT), pointAt(middle, mc, (k / T) * ML - reachT))) : [0, 0]));
  const tangent = (f: number): Vec2 => table[Math.max(0, Math.min(T, Math.round(f * T)))];
  // between two direction lines the rungs turn evenly from one to the other (as
  // Filum's guides): there a rung is weighed by how far it leans from that turn
  const guides = middle
    ? forced
        .map(([x, y]) => ({ f: (x / Math.max(LA, 1e-12) + y / Math.max(LB, 1e-12)) / 2, d: unit(sub(pointAt(b, cb, y), pointAt(a, ca, x))) }))
        .sort((u, v) => u.f - v.f)
    : [];
  const turned = (f: number): Vec2 | null => {
    for (let k = 1; k < guides.length; k++) {
      const [g0, g1] = [guides[k - 1], guides[k]];
      if (f < g0.f || f > g1.f || g1.f - g0.f < 1e-6) continue;
      const t = (f - g0.f) / (g1.f - g0.f);
      return unit(add(mul(g0.d, 1 - t), mul(g1.d, t)));
    }
    return null;
  };
  const tA = sa.map((d) => d / Math.max(LA, 1e-12));
  const tB = sb.map((d) => d / Math.max(LB, 1e-12));
  const cost = new Float64Array(n * m);
  const from = new Uint8Array(n * m); // 0 diagonal, 1 from i-1, 2 from j-1
  // each step costs that (squared length, leaning) times the stretch of rail it
  // moves along: whatever the sampling, short rungs across the column win
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      if (!i && !j) continue;
      if (barred(i, j)) {
        cost[i * m + j] = Infinity;
        continue;
      }
      // squared length, more for a rung that leans along the column (the sums of sub/len/cross/dot, written out: a million cells)
      const rx = pb[j][0] - pa[i][0];
      const ry = pb[j][1] - pa[i][1];
      const w = Math.hypot(rx, ry);
      const want = guides.length > 1 ? turned((tA[i] + tB[j]) / 2) : null;
      let lean = 0;
      if (w >= 1e-9) {
        if (want) lean = (rx * want[1] - ry * want[0]) / w;
        else {
          const tg = tangent((tA[i] + tB[j]) / 2);
          lean = (rx * tg[0] + ry * tg[1]) / w;
        }
      }
      const here = w * w * (1 + 8 * lean * lean);
      const da = i ? sa[i] - sa[i - 1] : 0;
      const db = j ? sb[j] - sb[j - 1] : 0;
      let best = Infinity;
      let way = 0;
      if (i && j && !jumps(i, j)) {
        const c = cost[(i - 1) * m + j - 1] + here * (da + db);
        if (c < best) (best = c), (way = 0);
      }
      if (i) {
        const c = cost[(i - 1) * m + j] + here * da;
        if (c < best) (best = c), (way = 1);
      }
      if (j) {
        const c = cost[i * m + j - 1] + here * db;
        if (c < best) (best = c), (way = 2);
      }
      cost[i * m + j] = best;
      from[i * m + j] = way;
    }
  let pairs: [number, number][] = [];
  for (let i = n - 1, j = m - 1; ; ) {
    pairs.push([sa[i], sb[j]]);
    if (!i && !j) break;
    const w = from[i * m + j];
    if (w === 0) (i--, j--);
    else if (w === 1) i--;
    else j--;
  }
  pairs.reverse();
  return { pairs, forced };
}

/** Drop rungs on straight stretches of both rails where the rung turns evenly (they add nothing); `keep`: rungs that stay. */
function thin(a: Vec2[], b: Vec2[], keep: boolean[] = []): Rails {
  const A = [...a];
  const B = [...b];
  const K = [...keep];
  const off = (p: Vec2, s: Vec2, e: Vec2) => {
    const d = sub(e, s);
    const l = len(d);
    return l < 1e-12 ? len(sub(p, s)) : Math.abs(cross(d, sub(p, s))) / l;
  };
  for (let k = 1; k < A.length - 1; ) {
    const ta = len(sub(A[k], A[k - 1])) / Math.max(1e-12, len(sub(A[k + 1], A[k - 1])));
    const tb = len(sub(B[k], B[k - 1])) / Math.max(1e-12, len(sub(B[k + 1], B[k - 1])));
    if (!K[k] && off(A[k], A[k - 1], A[k + 1]) < 1e-4 && off(B[k], B[k - 1], B[k + 1]) < 1e-4 && Math.abs(ta - tb) < 0.02) {
      A.splice(k, 1);
      B.splice(k, 1);
      K.splice(k, 1);
    } else k++;
  }
  // two rungs on (almost) one point of a rail: the fan of a vertex met twice (an Overlap
  // corner's inner vertex); the one whose points lie on straight stretches goes
  const straight = (j: number) => j > 0 && j < A.length - 1 && !K[j] && off(A[j], A[j - 1], A[j + 1]) < 1e-3 && off(B[j], B[j - 1], B[j + 1]) < 1e-3;
  for (let k = 1; k < A.length; ) {
    const close = len(sub(A[k], A[k - 1])) < 1e-3 || len(sub(B[k], B[k - 1])) < 1e-3;
    const j = !close ? -1 : straight(k - 1) ? k - 1 : straight(k) ? k : -1;
    if (j >= 0) {
      A.splice(j, 1);
      B.splice(j, 1);
      K.splice(j, 1);
    } else k++;
  }
  return [A, B];
}

/**
 * A rail without its folds. Where the rail turns back along the column (a
 * sliver the cut left on the side, no deeper than `deepest`) no rung could lie
 * across the column, so the fold is closed with a short chord: across its tip
 * or across its hollow, whichever lies inside the part (nothing is sewn
 * outside the shape; the sliver cut off stays covered by the overlap).
 */
function unfold(rail: Vec2[], mids: Vec2[], inside: (q: Vec2) => boolean, deepest: number): Vec2[] {
  // the column's direction near a point: that of the nearest stretch of the middle line
  const towards = (q: Vec2): Vec2 => {
    let best = Infinity;
    let dir: Vec2 = [0, 0];
    // the same sums as with sub/dot/len, written out (no small arrays: it runs very often)
    for (let i = 1; i < mids.length; i++) {
      const a = mids[i - 1];
      const ex = mids[i][0] - a[0];
      const ey = mids[i][1] - a[1];
      const l2 = ex * ex + ey * ey;
      if (l2 < 1e-18) continue;
      const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2));
      const d = Math.hypot(q[0] - (a[0] + ex * t), q[1] - (a[1] + ey * t));
      if (d < best) (best = d), (dir = [ex * (1 / Math.sqrt(l2)), ey * (1 / Math.sqrt(l2))]);
    }
    return dir;
  };
  // how far along the column the rail has come at each corner, step by step
  const progress = (r: Vec2[]) => {
    const u = [0];
    for (let i = 1; i < r.length; i++) u.push(u[i - 1] + dot(sub(r[i], r[i - 1]), towards(midOf(r[i], r[i - 1]))));
    return u;
  };
  let r = [...rail];
  let from = 1;
  for (let round = 0; round < 200; round++) {
    const u = progress(r);
    // the next turn back: the peak P, then down to the hollow V, then up past P again
    let p = -1;
    for (let i = from; i < u.length; i++)
      if (u[i] < u[i - 1] - 1e-6) {
        p = i - 1;
        break;
      }
    if (p < 0) return r;
    let v = p + 1;
    while (v + 1 < u.length && u[v + 1] <= u[v]) v++;
    let k = v + 1;
    while (k < u.length && u[k] < u[p]) k++;
    if (u[p] - u[v] > deepest) {
      // a real part of the shape (a foot, a branch), not a sliver: it stays
      from = v + 1;
      continue;
    }
    // closing across the hollow: from P to where the rail comes back to P's level
    const cut = (i: number, j: number, level: number): Vec2 => add(r[i], mul(sub(r[j], r[i]), (level - u[i]) / (u[j] - u[i] || 1)));
    const hollow = k < u.length ? { at: cut(k - 1, k, u[p]), from: p, to: k } : null;
    // closing across the tip: from where the rail rose to V's level before P, to V
    let j = p;
    while (j > 0 && u[j - 1] > u[v]) j--;
    const tip = j > 0 ? { at: cut(j - 1, j, u[v]), from: j, to: v } : null;
    const ok = (a: Vec2, b: Vec2) => inside(midOf(a, b));
    if (hollow && ok(r[p], hollow.at)) r = [...r.slice(0, p + 1), hollow.at, ...r.slice(k)];
    else if (tip && ok(tip.at, r[v])) r = [...r.slice(0, j), tip.at, ...r.slice(v)];
    else from = v + 1; // this one cannot be closed inside the part: leave it
  }
  return r;
}

/** Whether two segments cross (touching at an end does not count). */
function segmentsCross(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): boolean {
  const e = 1e-9;
  const d1 = cross(sub(q2, q1), sub(p1, q1));
  const d2 = cross(sub(q2, q1), sub(p2, q1));
  const d3 = cross(sub(p2, p1), sub(q1, p1));
  const d4 = cross(sub(p2, p1), sub(q2, p1));
  return ((d1 > e && d2 < -e) || (d1 < -e && d2 > e)) && ((d3 > e && d4 < -e) || (d3 < -e && d4 > e));
}

/** The middle line of paired rails, evened out over about a millimetre. */
function middleLine(a: Vec2[], b: Vec2[], pairs: [number, number][]): Vec2[] {
  const ca = cumulative(a);
  const cb = cumulative(b);
  const raw = pairs.map(([x, y]) => midOf(pointAt(a, ca, x), pointAt(b, cb, y))).filter((q, i, arr) => i === 0 || len(sub(q, arr[i - 1])) > 1e-9);
  const rc = cumulative(raw);
  const L = rc[rc.length - 1];
  if (raw.length < 2 || L < 1e-9) return raw.length ? raw : [a[0], a[a.length - 1]];
  const N = Math.max(10, Math.min(400, Math.ceil(L / 0.2)));
  const even = Array.from({ length: N + 1 }, (_, k) => pointAt(raw, rc, (L * k) / N));
  const w = Math.max(1, Math.round((1 / L) * N));
  return even.map((_, k) => {
    let sx = 0;
    let sy = 0;
    let c = 0;
    for (let i = Math.max(0, k - w); i <= Math.min(N, k + w); i++) (sx += even[i][0]), (sy += even[i][1]), c++;
    return [sx / c, sy / c] as Vec2;
  });
}

/**
 * No fan: where many rungs in a row start from the same point of a rail (the
 * inside of a bend), they are spread along it, over as much of the rail around
 * as they need (half the rail's mean step each); the rail's ends and the rungs of the
 * direction lines (`fixed`) stay where they are.
 */
function unfan(v: number[], fixed: boolean[]): number[] {
  const x = [...v];
  const n = x.length;
  // half the rail's mean step per rung
  const step = n > 1 ? (0.5 * (x[n - 1] - x[0])) / (n - 1) : 0;
  const same = (p: number, q: number) => Math.abs(x[p] - x[q]) < 1e-9;
  let i = 0;
  while (i < n - 1) {
    if (!same(i, i + 1)) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j + 1 < n && same(j + 1, i) && !fixed[j]) j++;
    let a = i;
    let b = j;
    const stopL = () => a === 0 || fixed[a];
    const stopR = () => b === n - 1 || fixed[b];
    while (x[b] - x[a] < step * (b - a) && !(stopL() && stopR())) {
      if (!stopL()) a--;
      if (!stopR()) b++;
    }
    for (let k = a + 1; k < b; k++) x[k] = x[a] + ((x[b] - x[a]) * (k - a)) / (b - a);
    i = Math.max(j, b);
  }
  return x;
}

/** The column of a part, worked out (columnCore keeps it): null where the part is no column. */
function workColumn(g: Region, cutLines: Line[], directions: Line[]): Core | null {
  if (g.holes.length) return null;
  const o = new Outline(corners(g.outer));
  if (o.L < 1e-6) return null;
  const runs = cutLines.length ? cutRuns(o, cutLines, directions) : [];
  const make = () => columnTry(g, o, runs, directions, false)?.core ?? (wider ? widerRule(g, o, runs, directions) : null);
  // the ends on the tips (07/12); where that makes no column, the ends as before
  tips = true;
  const made0 = make();
  const made = flank && made0 ? alongTheFlank(g, o, runs, directions, made0) : made0;
  if (made) return made;
  tips = false;
  try {
    return make();
  } finally {
    tips = true;
  }
}

/** Whether a pointed end the program chooses goes on a sharp tip near it (workColumn tries without where that makes no column). */
let tips = true;

/**
 * Rule 3 (the human decision-maker, 08/12; the horn of the tribal «sinistra»): a cut taken as an end that
 * runs along the flank is a flank, but only where the column leaves more than this much of the
 * piece unsewn (mm²), and only if the column it gives covers more. The other pieces stay as they
 * were. 1 mm² is far above what the rails' rounding leaves (hundredths of a mm²) and below the
 * smallest piece of a shape worth a satin (a 1 mm column 1 mm long): a horn left out is mm² more.
 */
const BARE_FLANK = 1;
let flank = true;
/** Rule 3 on or off (the tests compare: the other shapes come out the same either way); the memory is forgotten. */
export function setFlankRule(on: boolean): void {
  flank = on;
  clearSplitMemory();
}

/** `made`, or the column with the cuts along the flank taken as flanks where that sews more of the piece (rule 3). */
function alongTheFlank(g: Region, o: Outline, runs: Run[], directions: Line[], made: Core): Core {
  const lim = Math.cos((SIDE_DEG * Math.PI) / 180);
  const bare = (c: Core) => Math.abs(signedArea(corners(g.outer))) - Math.abs(signedArea([...c.TA, ...[...c.TB].reverse()]));
  const now = bare(made);
  if (now <= BARE_FLANK) return made;
  const flip = runs.map((r) => r.kind === "end" && alongFlank(o, r, lim));
  // the column still needs an end of its own (a cut along the flank that is the piece's only end
  // is not one: the bowl of a «b» on its stem)
  if (!flip.some(Boolean) || !runs.some((r, i) => r.kind === "end" && !flip[i])) return made;
  const made2 = endsLeft(o, runs.map((r, i) => (flip[i] ? { ...r, kind: "side" as const } : r)))
    .map((way) => columnTry(g, o, way, directions, false)?.core)
    .filter((c): c is Core => !!c && bare(c) < now - BARE_FLANK);
  if (!made2.length) return made;
  // as much covered (within BARE_FLANK) as the best: the one whose longest stitch is the shortest
  // (the human decision-maker 09/12, the base of the horn: no fan of long stitches into a corner)
  const most = Math.min(...made2.map(bare));
  const even = made2.filter((c) => bare(c) <= most + BARE_FLANK);
  return even.reduce((a, c) => (longestStitch(c) < longestStitch(a) - 1e-9 ? c : a));
}

/** The longest stitch across the column (the longest rung between the two rails). */
function longestStitch(c: Core): number {
  const n = Math.min(c.TA.length, c.TB.length);
  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, len(sub(c.TA[i], c.TB[i])));
  return m;
}

/**
 * The ways to read the ends left once rule 3 has made flanks of some: two ends nearer than END_GAP
 * along the outline (two cuts meeting at a corner, a few hundredths apart, as below the horn) are
 * one end, or one of them is the end and the other runs along the rail beside it.
 */
const END_GAP = 0.1;
function endsLeft(o: Outline, runs: Run[]): Run[][] {
  const gap = (r: Run, next: Run) => {
    const g = (((next.s - r.e) % o.L) + o.L) % o.L;
    return Math.min(g, o.L - g);
  };
  const pairs: [number, number][] = [];
  for (let k = 0; k < runs.length && runs.length > 1; k++) {
    const j = (k + 1) % runs.length;
    if (runs[k].kind === "end" && runs[j].kind === "end" && gap(runs[k], runs[j]) <= END_GAP) pairs.push([k, j]);
  }
  if (!pairs.length) return [runs];
  const ways: Run[][] = [];
  // one of the two along the rail
  for (const [k, j] of pairs)
    for (const x of [k, j]) ways.push(runs.map((r, i) => (i === x ? { ...r, kind: "side" as const } : r)));
  // the two as one end
  const out = runs.map((r) => ({ ...r }));
  for (let merged = true; merged && out.length > 1; ) {
    merged = false;
    for (let k = 0; k < out.length; k++) {
      const r = out[k];
      const j = (k + 1) % out.length;
      const next = out[j];
      if (r.kind !== "end" || next.kind !== "end" || gap(r, next) > END_GAP) continue;
      let e = next.e;
      while (e < r.e - 1e-9) e += o.L;
      r.e = e;
      r.turn = Infinity;
      out.splice(j, 1);
      merged = true;
      break;
    }
  }
  ways.push(out);
  return ways;
}

let wider = true;
/** The wider rule on or off (the tests compare: the letters come out the same either way); the memory is forgotten. */
export function setWiderRule(on: boolean): void {
  wider = on;
  clearSplitMemory();
}

/** At most this many tries of the wider rule for one part (they cost as much as a part each). */
const WIDER_TRIES = 40;

/**
 * The wider rule (decision of 05/12): a part that is no column as the cuts' angles say
 * may still be one where some faces of its cuts, ends today, are taken as rails. The
 * straightest faces first, as few as will do, in a fixed order (angle, then the cut,
 * then where along the outline): the same drawing always gives the same part. Of the
 * fewest that make a column, the one whose rails face each other best; a column with
 * a fan is no column. Only the cuts' faces change: a part with no cut stays as it is.
 */
function widerRule(g: Region, o: Outline, runs: Run[], directions: Line[]): Core | null {
  const ends = runs
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.kind === "end")
    .sort((x, y) => (x.r.turn ?? Infinity) - (y.r.turn ?? Infinity) || x.r.cut - y.r.cut || x.r.s - y.r.s)
    .map(({ i }) => i);
  let tries = 0;
  for (let k = Math.max(1, ends.length - 2); k <= ends.length && tries < WIDER_TRIES; k++) {
    let best: { core: Core; out: number } | null = null;
    // the sets of k faces, in order (the straightest first)
    const pick: number[] = Array.from({ length: k }, (_, j) => j);
    while (tries < WIDER_TRIES) {
      const flip = new Set(pick.map((j) => ends[j]));
      const given = runs.map((r, i) => (flip.has(i) ? { ...r, kind: "side" as const } : r));
      const rough = columnRails(o, given);
      // a quick look first (no try spent): rungs matched by share of length, a quarter of them out of the part
      if (rough && roughlyFacing(g, rough.rails)) {
        tries++;
        const t = columnTry(g, o, given, directions, true);
        if (t && (!best || t.out < best.out)) best = t;
        // every rung in the part: none can do better (an equal one comes later and loses)
        if (best && best.out === 0) break;
      }
      // the next set of k
      let j = k - 1;
      while (j >= 0 && pick[j] === ends.length - k + j) j--;
      if (j < 0) break;
      pick[j]++;
      for (let x = j + 1; x < k; x++) pick[x] = pick[x - 1] + 1;
    }
    if (best) return best.core;
  }
  return null;
}

/** Whether two rails roughly face each other: of 24 rungs matched by share of length, at most a quarter leave the part. */
function roughlyFacing(g: Region, [a, b]: Rails): boolean {
  if (a.length < 2 || b.length < 2) return false;
  const ca = cumulative(a);
  const cb = cumulative(b);
  const K = 24;
  let out = 0;
  for (let k = 1; k < K; k++) {
    const p = pointAt(a, ca, (ca[ca.length - 1] * k) / K);
    const q = pointAt(b, cb, (cb[cb.length - 1] * k) / K);
    if ([0.25, 0.5, 0.75].some((t) => !insideRegion(g, add(p, mul(sub(q, p), t))))) out++;
  }
  return out <= (K - 1) / 4;
}

/** The column of a part with these faces of its cuts, and how many of its rungs leave it (share); null where it is none. `wider`: a column only without a fan. */
function columnTry(g: Region, o: Outline, runs: Run[], directions: Line[], wider: boolean): { core: Core; out: number } | null {
  // a round piece's stitches go the way of its direction line (B97)
  const col = columnRails(o, runs, directions.length ? unit(sub(directions[0][1], directions[0][0])) : null);
  if (!col) return null;
  const [a0, b0] = col.rails;
  if (a0.length < 2 || b0.length < 2) return null;
  // a first pairing by rung length gives the middle line; folds are closed along it
  const first = pairRails(a0, b0, [], null).pairs;
  const mids = middleLine(a0, b0, first);
  const inPart = (q: Vec2) => insideRegion(g, q);
  // slivers only: folds no deeper than a quarter of the column's width (at most 1 mm)
  const c0 = cumulative(a0);
  const c1 = cumulative(b0);
  const ws = first.map(([x, y]) => len(sub(pointAt(a0, c0, x), pointAt(b0, c1, y)))).sort((x, y) => x - y);
  const deepest = Math.max(0.2, Math.min(1, 0.25 * ws[Math.floor(ws.length / 2)]));
  const a = unfold(a0, mids, inPart, deepest);
  const b = unfold(b0, mids, inPart, deepest);
  const ca = cumulative(a);
  const cb = cumulative(b);
  // the middle line again on the rails without folds, then the rungs across it
  const { pairs: raw, forced } = pairRails(a, b, directions, middleLine(a, b, pairRails(a, b, [], null).pairs));
  const isForced = raw.map(([x, y]) => forced.some(([p, q]) => p === x && q === y));
  const xs = unfan(
    raw.map((p) => p[0]),
    isForced,
  );
  const ys = unfan(
    raw.map((p) => p[1]),
    isForced,
  );
  const pairs = raw.map((_, k) => [xs[k], ys[k]] as [number, number]);
  // the rails face each other: the rungs lie in the part (a part bending back on itself, or
  // with a branch the cuts left on it, does not)
  const near = (q: Vec2) => inPart(q) || onRegionEdge(g, q) || [g.outer].some((r) => pts(r).some((v) => len(sub(v, q)) < 1e-3));
  let out = 0;
  for (const [x, y] of pairs) {
    const p = pointAt(a, ca, x);
    const q = pointAt(b, cb, y);
    if ([0.25, 0.5, 0.75].some((t) => !near(add(p, mul(sub(q, p), t))) && len(sub(q, p)) > 1e-3)) out++;
  }
  if (out > 0.05 * pairs.length) return null;
  const share = out / Math.max(pairs.length, 1);
  // a rung that would touch the one before (where a fold was closed) is left out
  const A: Vec2[] = [];
  const B: Vec2[] = [];
  const keep: boolean[] = [];
  pairs.forEach(([x, y], k) => {
    const p = pointAt(a, ca, x);
    const q = pointAt(b, cb, y);
    const n = A.length;
    const must = isForced[k];
    if (n && !must && k < pairs.length - 1 && segmentsCross(A[n - 1], B[n - 1], p, q)) return;
    A.push(p);
    B.push(q);
    keep.push(must);
  });
  const [TA, TB] = thin(A, B, keep);
  if (wider) {
    // a true column (decision of 05/12): every rung sewn lies in the part (none of the 5% let
    // through above), and no fan (the letters' test): two rungs in a row on one point of a rail
    // (within 0.05 mm of the edge: the rounding of a rung along a curve, far below the needle)
    const fine = (q: Vec2) => near(q) || [g.outer, ...g.holes].some((r) => nearOutline(pts(r), q, 0.05));
    if (TA.some((p, i) => [0.25, 0.5, 0.75].some((t) => !fine(add(p, mul(sub(TB[i], p), t))) && len(sub(TB[i], p)) > 1e-3))) return null;
    if (TA.some((p, i) => i > 0 && (len(sub(p, TA[i - 1])) < 1e-3 || len(sub(TB[i], TB[i - 1])) < 1e-3))) return null;
  }
  return { core: { o, runs, col, a0, b0, TA, TB }, out: share };
}

/** A part's column before the overlap: its outline, the cuts on it, its rails (thinned). */
type Core = { o: Outline; runs: Run[]; col: Column; a0: Vec2[]; b0: Vec2[]; TA: Vec2[]; TB: Vec2[] };

/**
 * The memory of the parts (decision of 05/12): the same part, with the same cuts on it and
 * the same directions, gives the same column, so it is worked out once. planSplit makes the
 * same parts many times over (the T's, the offers); a part a new T does not touch is not
 * worked out again. Only the cuts that reach the part count (the others cannot lie on its
 * outline), so the key, and the work, leave them out. The last 500 parts are kept.
 */
const memory = new Map<string, Core | null>();
const MEMORY = 500;
/** Forget the parts (the tests check that the memory changes nothing). */
export function clearSplitMemory(): void {
  memory.clear();
  plainPairs.clear();
}

/** NOVAstitch (module m, B40): the parts a plan in the worker used or worked out, to give back with its answer. */
export interface SplitMemory {
  parts: [string, Core | null][];
  pairs: [string, { pairs: [number, number][]; forced: [number, number][] }][];
}
let noted: { parts: Set<string>; pairs: Set<string> } | null = null;
/** Starts noting the parts used; the function returned stops and gives them (in the order of the memory). */
export function noteSplitMemory(): () => SplitMemory {
  const mine = { parts: new Set<string>(), pairs: new Set<string>() };
  noted = mine;
  return () => {
    if (noted === mine) noted = null;
    return {
      parts: [...memory].filter(([k]) => mine.parts.has(k)),
      pairs: [...plainPairs].filter(([k]) => mine.pairs.has(k)),
    };
  };
}
/**
 * The parts a plan in the worker used, in this thread's memory: what comes after on the main thread (the edit passes,
 * the preview of the group) finds them, as after a plan made here (the memory changes no result, only the time).
 */
export function addSplitMemory(m: SplitMemory): void {
  for (const [k, c] of m.parts) {
    // a part's outline is an Outline: a copy from another thread has its fields, not its methods
    if (c && !(c.o instanceof Outline)) Object.setPrototypeOf(c.o, Outline.prototype);
    memory.delete(k);
    memory.set(k, c);
    if (memory.size > MEMORY) memory.delete(memory.keys().next().value!);
  }
  for (const [k, v] of m.pairs) {
    plainPairs.delete(k);
    plainPairs.set(k, v);
    if (plainPairs.size > 50) plainPairs.delete(plainPairs.keys().next().value!);
  }
}
function reaching(g: Region, cutLines: Line[]): Line[] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { p } of g.outer) (x0 = Math.min(x0, p[0])), (y0 = Math.min(y0, p[1])), (x1 = Math.max(x1, p[0])), (y1 = Math.max(y1, p[1]));
  const m = 1e-3;
  return cutLines.filter(([a, b]) => Math.max(a[0], b[0]) >= x0 - m && Math.min(a[0], b[0]) <= x1 + m && Math.max(a[1], b[1]) >= y0 - m && Math.min(a[1], b[1]) <= y1 + m);
}
function columnCore(g: Region, cutLines: Line[], directions: Line[]): Core | null {
  const cuts = reaching(g, cutLines);
  // B213: a triangle parted by a mouth goes to a point, the same part without it does not
  const key = JSON.stringify([pts(g.outer), g.holes.map(pts), cuts, directions, ...(mouthsNow.length ? [mouthsNow, mouthDirsNow] : []), ...(pointsOn ? ["pointed"] : [])]);
  noted?.parts.add(key);
  if (memory.has(key)) {
    const c = memory.get(key)!;
    // the newest at the back: the oldest are forgotten first
    memory.delete(key);
    memory.set(key, c);
    return c;
  }
  const c = workColumn(g, cuts, directions);
  memory.set(key, c);
  if (memory.size > MEMORY) memory.delete(memory.keys().next().value!);
  return c;
}

/** The two rails of a part, with the cuts at its ends; `blocked`: the part is no column (no satin). */
function columnOf(g: Region, cutLines: Line[], directions: Line[], reach: (x: Vec2, y: Vec2, kind: Run["kind"]) => number = () => 0): { rails: Rails; ends: [Run | null, Run | null] } | { blocked: true } {
  const core = columnCore(g, cutLines, directions);
  if (!core) return { blocked: true };
  const { o, runs, col, a0, b0 } = core;
  // copies: the overlap below moves their ends, the memory keeps them as they are
  const TA = core.TA.map((q): Vec2 => [q[0], q[1]]);
  const TB = core.TB.map((q): Vec2 => [q[0], q[1]]);
  // the overlap: each end on a cut goes on past it, along the outline beside it, as
  // far as the stretch of cut next to it says (`reach`: the cut from x towards y)
  const second = (r: Vec2[]) => r.find((q) => len(sub(q, r[0])) > 1e-6) ?? r[0];
  const past = (end: Vec2, inner: Vec2, cut: Run, atEnd: boolean): Vec2 => {
    const d = Math.min(0.05, (cut.e - cut.s) / 2);
    const [x, y] = atEnd ? [o.at(cut.e), o.at(cut.e - d)] : [o.at(cut.s), o.at(cut.s + d)];
    // the rail's end is one of the cut's two ends
    const [X, Y] = len(sub(end, x)) < 1e-6 ? [x, y] : [o.at(atEnd ? cut.s : cut.e), o.at(atEnd ? cut.s + d : cut.e - d)];
    const h = reach(X, Y, "end");
    const u = unit(sub(end, inner));
    const rate = Math.abs(cross(u, unit(sub(Y, X))));
    return h > 0 && rate > 1e-3 ? add(end, mul(u, Math.min(h / rate, 4 * h))) : end;
  };
  // a stretch of rail on a cut that is the other piece's rail too: over it, outwards
  for (const r of runs) {
    if (r.kind !== "side") continue;
    const [p, q] = [o.at(r.s), o.at(r.e)];
    const h = reach(p, q, "side");
    if (!(h > 0)) continue;
    const d = unit(sub(q, p));
    const out: Vec2 = [d[1], -d[0]];
    for (const rail of [TA, TB])
      rail.forEach((x, i) => {
        if (onSegment(x, [p, q])) rail[i] = add(x, mul(out, h));
      });
  }
  const [s0, s1] = col.ends;
  // rail 1 starts where the first end stops, rail 2 where it starts (the outline's way)
  if (s0) {
    TA[0] = past(TA[0], second(a0), s0, true);
    TB[0] = past(TB[0], second(b0), s0, false);
  }
  if (s1) {
    TA[TA.length - 1] = past(TA[TA.length - 1], second([...a0].reverse()), s1, false);
    TB[TB.length - 1] = past(TB[TB.length - 1], second([...b0].reverse()), s1, true);
  }
  return { rails: [TA, TB], ends: col.ends };
}

/**
 * The cuts that could make a blocked piece columns, the shortest first (at most `max`): from a counter the ways to
 * the outline; else the chords inside the piece that leave at least a fifth of it on each side (with more than two
 * ends, ends on both sides). B189.4: planOnce offers the first after which the piece is no longer blocked.
 */
/** B201: the line p–q crosses no edge of the region (its ends may lie on the outline) and its middle is inside. */
function wholly(g: Region, p: Vec2, q: Vec2): boolean {
  const cross = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const EPS = 1e-7;
  for (const ring of [g.outer, ...g.holes].map(pts))
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const d1 = cross(p, q, a), d2 = cross(p, q, b), d3 = cross(a, b, p), d4 = cross(a, b, q);
      if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return false;
    }
  // through a corner of the outline (a vertex on the line, between its ends): inside on both sides of it
  const n = 16;
  for (let k = 1; k < n; k++) if (!insideRegion(g, add(p, mul(sub(q, p), k / n)))) return false;
  return true;
}

/** B201: a corner is a notch when the outline turns inward there by more than this (the sine of the turn: 20°). */
const NOTCH_SIN = Math.sin((20 * Math.PI) / 180);

function proposedCuts(g: Region, runs: Run[], max: number): Line[] {
  const outer = pts(g.outer);
  const nearestOn = (r: Vec2[], q: Vec2): Vec2 => {
    let best: Vec2 = r[0];
    let bd = Infinity;
    r.forEach((v, i) => {
      const e = sub(r[(i + 1) % r.length], v);
      const l2 = dot(e, e);
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, v), e) / l2));
      const p = add(v, mul(e, t));
      const d = len(sub(p, q));
      if (d < bd) (bd = d), (best = p);
    });
    return best;
  };
  const inside = (p: Vec2, q: Vec2) => [0.25, 0.5, 0.75].every((t) => insideRegion(g, add(p, mul(sub(q, p), t))));
  if (g.holes.length) {
    const ways: [number, Line][] = [];
    for (const v of pts(g.holes[0])) {
      const p = nearestOn(outer, v);
      const d = len(sub(p, v));
      if (d > 1e-6 && inside(p, v)) ways.push([d, [p, v]]);
    }
    return ways.sort((x, y) => x[0] - y[0]).slice(0, max).map(([, l]) => [tidyPoint(l[0]), tidyPoint(l[1])] as Line);
  }
  const o = new Outline(outer);
  const ends = runs.filter((r) => r.kind === "end").map((r) => (((r.s + r.e) / 2) % o.L + o.L) % o.L);
  const total = Math.abs(signedArea(outer));
  const N = 72;
  // NOVAstitch (module m, B201, the human decision-maker): the ends tried are the outline's corners too, so a cut offered
  // for a notch ends exactly on its vertex (at steps along the outline only, it ended 0.4 mm off, on the other side of
  // the notch's empty tip); and the offered line lies wholly inside the shape (three points of it were looked at)
  // (only the corners where the outline turns inward, sharply: a curve's many small corners are not notches, and every
  // corner more makes the pairs tried grow as its square)
  const turn = Math.sign(signedArea(outer));
  const reflex = new Set(outer.flatMap((v, i) => {
    const a = outer[(i + outer.length - 1) % outer.length], b = outer[(i + 1) % outer.length];
    const u = sub(v, a), w = sub(b, v);
    const c = (u[0] * w[1] - u[1] * w[0]) / Math.max(len(u) * len(w), 1e-12);
    return c * turn < -NOTCH_SIN ? [o.c[i]] : [];
  }));
  const at = [...Array.from({ length: N }, (_, i) => (o.L * i) / N), ...reflex].sort((x, y) => x - y).filter((d, i, all) => !i || d - all[i - 1] > 1e-6);
  const chords: [number, Line, number][] = [];
  for (let i = 0; i < at.length; i++)
    for (let j = i + 1; j < at.length; j++) {
      const [di, dj] = [at[i], at[j]];
      const [p, q] = [o.at(di), o.at(dj)];
      const d = len(sub(q, p));
      if (d < 1e-3 || !inside(p, q)) continue;
      const side = o.arc(di, dj);
      const share = Math.abs(signedArea(side)) / Math.max(total, 1e-12);
      if (share < 0.2 || share > 0.8) continue;
      if (ends.length > 2) {
        const here = ends.filter((x) => x > di && x < dj).length;
        if (!here || here === ends.length) continue;
      }
      chords.push([d, [p, q], +reflex.has(di) + +reflex.has(dj)]);
    }
  // B201: where two pieces meet the outline turns inward (a notch): the cuts from such corners are tried first, the
  // shortest first; then the others, the shortest first
  // (the whole line looked at only for those that come first: it costs as many steps as the outline has corners)
  const out: Line[] = [];
  for (const [, l] of chords.sort((x, y) => y[2] - x[2] || x[0] - y[0])) {
    if (out.length >= max) break;
    if (wholly(g, l[0], l[1])) out.push([tidyPoint(l[0]), tidyPoint(l[1])]);
  }
  return out;
}

/** B189.4: the cuts tried for a blocked piece, at most (each a making of the pieces alone, milliseconds). */
const CUT_TRIES = 20;
/** Inside the trial of a proposed cut: no proposals are tried again. */
let tryingCut = false;

const path = (p: Vec2[]): SubPath => ({ closed: false, nodes: p.map((q) => ({ p: q })) });

// ---------------------------------------------------------------------------
// The command

/**
 * The group's start and end when the user set none (the human decision-maker, 02/12): the
 * point of the shape's outline nearest the object sewn before it, and the one
 * nearest the object sewn after it; the design's first object starts at the
 * pieces' leftmost end, its last ends at their rightmost (as before).
 * Public for module k (lettering «a rami», 06/12), as it is.
 */
export function autoEnds(doc: StitchDocument, o: DesignObject, pieces: { rails: [Vec2[], Vec2[]] }[]): { start: Vec2; end: Vec2 } {
  const ends = pieces.flatMap(({ rails: [a, b] }) => [midOf(a[0], b[0]), midOf(a[a.length - 1], b[b.length - 1])]);
  const leftmost = ends.reduce((p, q) => (q[0] < p[0] ? q : p));
  const rightmost = ends.reduce((p, q) => (q[0] > p[0] ? q : p));
  const at = doc.objects.findIndex((x) => x.id === o.id);
  const sewn = (x: DesignObject) => x.visible !== false && x.paths.some((sp) => sp.nodes.length);
  const prev = at > 0 ? [...doc.objects.slice(0, at)].reverse().find(sewn) : undefined;
  const next = at >= 0 ? doc.objects.slice(at + 1).find(sewn) : undefined;
  const nearestTo = (x: DesignObject): Vec2 => {
    let best: Vec2 = leftmost;
    let bd = Infinity;
    for (const sp of x.paths)
      for (const n of sp.nodes) {
        const q = snapToOutline(o, n.p);
        const d = len(sub(q, n.p));
        if (d < bd) (bd = d), (best = q);
      }
    return tidyPoint(best);
  };
  return { start: prev ? nearestTo(prev) : leftmost, end: next ? nearestTo(next) : rightmost };
}

/**
 * The contour underlay of the whole shape (the human decision-maker, 02/12): a run 0.3 mm
 * inside the outline holding `from`, from its point nearest `from` round to it
 * again, then round each counter of that part (there and back from that point,
 * where the way lies in the shape). The satins sewn after cover it.
 */
const contours = new WeakMap<DesignObject, Map<string, Contour>>();
interface Contour {
  path: Vec2[];
  /** The counters it could not reach inside the shape (their outlines): the plan says so (rev 2187). */
  left: Vec2[][];
}
function workedContour(o: DesignObject, from: Vec2, W: number, before = false): Contour {
  // the same shape from the same point: the same way round (made many times over by the T's and the offers)
  const known = contours.get(o) ?? new Map<string, Contour>();
  contours.set(o, known);
  const key = `${from[0]},${from[1]},${W},${before}`;
  if (!known.has(key)) known.set(key, workContour(o, from, W, before));
  return known.get(key)!;
}
function contourOf(o: DesignObject, from: Vec2, W: number, before = false): Vec2[] {
  return workedContour(o, from, W, before).path.map((q): Vec2 => [q[0], q[1]]);
}

/**
 * The width under which a column gets no underlay on this fabric (the engine's satin_underlay;
 * Filum's thresholds, confirmed by the human decision-maker): the contour underlay keeps out of the
 * shape where it is narrower (decision of 07/12).
 */
/** The underlay settings whose change by hand makes the group's underlay a choice by hand. */
export const UNDERLAY_PARAMS = ["stitch.underlayAuto", "stitch.contourUnderlay", "stitch.centerWalk", "stitch.zigzagUnderlay"];

/**
 * The group's contour underlay: automatic, it keeps out of what is narrower than the fabric's
 * threshold; chosen by hand (rev 1914), whole when on (threshold 0) and none when off (null).
 */
export function contourWidth(base: SatinParams, hand: string[] | undefined, fabric?: Fabric): number | null {
  const byHand = !!hand?.some((k) => UNDERLAY_PARAMS.includes(k)) && !base.underlayAuto;
  if (!byHand) return noUnderlayWidth(fabric);
  return base.contourUnderlay ? 0 : null;
}

function noUnderlayWidth(fabric?: Fabric): number {
  return fabric && DELICATE.includes(fabric) ? 1.5 : fabric && STRETCH.includes(fabric) ? 1 : 1.2;
}

/**
 * For each corner of `ring` (one of `g`'s outlines): whether the shape there is narrower than
 * `w`, that is another stretch of outline faces it across the inside nearer than `w`.
 */
function narrowCorners(ring: Vec2[], g: Region, w: number): boolean[] {
  type Seg = { a: Vec2; b: Vec2; n: Vec2 };
  const grid = new Map<string, Seg[]>();
  const cellOf = (x: number, y: number) => `${Math.floor(x / w)},${Math.floor(y / w)}`;
  for (const r of [corners(g.outer), ...g.holes.map(corners)])
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      const d = sub(b, a);
      if (len(d) < 1e-9) continue;
      const seg = { a, b, n: unit([-d[1], d[0]]) };
      for (let x = Math.floor(Math.min(a[0], b[0]) / w); x <= Math.floor(Math.max(a[0], b[0]) / w); x++)
        for (let y = Math.floor(Math.min(a[1], b[1]) / w); y <= Math.floor(Math.max(a[1], b[1]) / w); y++) {
          const k = `${x},${y}`;
          const list = grid.get(k) ?? [];
          if (!list.length) grid.set(k, list);
          list.push(seg);
        }
    }
  return ring.map((p, i) => {
    const u = unit(sub(p, ring[(i - 1 + ring.length) % ring.length]));
    const v = unit(sub(ring[(i + 1) % ring.length], p));
    const m = add([-u[1], u[0]], [-v[1], v[0]]);
    const np = len(m) < 1e-9 ? ([-u[1], u[0]] as Vec2) : unit(m);
    const [cx, cy] = cellOf(p[0], p[1]).split(",").map(Number);
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let y = cy - 1; y <= cy + 1; y++)
        for (const s of grid.get(`${x},${y}`) ?? []) {
          // the other side: facing this one
          if (dot(s.n, np) > -0.5) continue;
          const e = sub(s.b, s.a);
          const t = Math.max(0, Math.min(1, dot(sub(p, s.a), e) / dot(e, e)));
          const q = add(s.a, mul(e, t));
          const d = len(sub(q, p));
          if (d < 1e-9 || d >= w || dot(sub(q, p), np) <= 0) continue;
          if (insideRegion(g, mul(add(p, q), 0.5))) return true;
        }
    return false;
  });
}

/**
 * The way round `ring`, moved inside (`inward`), without the stretches where the shape is narrower
 * than `w`: across each, a straight step where it lies in the shape. Empty: all of it narrow. With
 * nothing narrow, `inward(ring)` as it is.
 */
function keepOutOfNarrow(ring: Vec2[], inward: (r: Vec2[]) => Vec2[], g: Region, w: number, inShape: (p: Vec2, q: Vec2) => boolean): Vec2[] {
  // the outline in steps of at most w/4: where it gets narrow between corners far apart
  const dense: Vec2[] = [];
  const corner: boolean[] = [];
  ring.forEach((p, i) => {
    const d = sub(ring[(i + 1) % ring.length], p);
    const m = Math.max(1, Math.ceil(len(d) / (w / 4)));
    for (let k = 0; k < m; k++) {
      dense.push(k ? add(p, mul(d, k / m)) : p);
      corner.push(!k);
    }
  });
  const narrow = narrowCorners(dense, g, w);
  const n = dense.length;
  if (!narrow.some((x) => x)) return inward(ring);
  // a short stretch between two narrow ones (the blunt end of a thin spike: narrower than w, and a
  // step each side) is narrow too
  const first = narrow.findIndex((x) => x);
  for (let k = 1; k <= n; ) {
    if (narrow[(first + k) % n]) {
      k++;
      continue;
    }
    let j = k;
    let l = 0;
    while (j <= n && !narrow[(first + j) % n]) {
      l += len(sub(dense[(first + j) % n], dense[(first + j - 1) % n]));
      j++;
    }
    l += len(sub(dense[(first + j) % n], dense[(first + j - 1) % n]));
    if (j <= n && l < 1.5 * w) for (let q = k; q < j; q++) narrow[(first + q) % n] = true;
    k = j;
  }
  const s = narrow.findIndex((x) => !x);
  if (s < 0) return [];
  const inner = inward(dense);
  const out: Vec2[] = [];
  for (let k = 0; k < n; ) {
    const i = (s + k) % n;
    if (!narrow[i]) {
      // the corners, and the points where a narrow stretch begins or ends
      if (corner[i] || narrow[(i + 1) % n] || narrow[(i - 1 + n) % n]) out.push(inner[i]);
      k++;
      continue;
    }
    let j = k;
    while (j < n && narrow[(s + j) % n]) j++;
    // the run k..j-1 is narrow: from the point before it to the one after, straight, if that lies in the shape
    if (!inShape(inner[(s + k - 1 + n) % n], inner[(s + j) % n])) for (let q = k; q < j; q++) if (corner[(s + q) % n]) out.push(inner[(s + q) % n]);
    k = j;
  }
  return out;
}

/**
 * From `from` to `to`, both near the outline `ring`: the corners in between, moved inside, the
 * shorter way round. Empty when `to` is less than `w` from `from` (then straight is under the satin).
 */
function alongTip(ring: Vec2[], inward: (r: Vec2[]) => Vec2[], from: Vec2, to: Vec2, w: number): Vec2[] {
  if (w <= 0 || len(sub(to, from)) < w) return [];
  const dense: Vec2[] = [];
  ring.forEach((p, i) => {
    const d = sub(ring[(i + 1) % ring.length], p);
    const m = Math.max(1, Math.ceil(len(d) / 0.25));
    for (let k = 0; k < m; k++) dense.push(k ? add(p, mul(d, k / m)) : p);
  });
  const inner = inward(dense);
  const n = inner.length;
  const near = (q: Vec2) => dense.reduce((k, p, i) => (len(sub(p, q)) < len(sub(dense[k], q)) ? i : k), 0);
  const a = near(from);
  const b = inner.reduce((k, p, i) => (len(sub(p, to)) < len(sub(inner[k], to)) ? i : k), 0);
  const fwd = (b - a + n) % n;
  const way = fwd <= n - fwd ? Array.from({ length: fwd }, (_, j) => inner[(a + 1 + j) % n]) : Array.from({ length: n - fwd }, (_, j) => inner[(a - 1 - j + 2 * n) % n]);
  return way.slice(0, -1).filter((q) => len(sub(q, to)) > 1e-6);
}

function workContour(o: DesignObject, from: Vec2, W: number, before: boolean): Contour {
  const regions = regionsOf(o);
  if (!regions.length) return { path: [], left: [] };
  const g = regions.find((r) => insideRegion(r, from)) ?? regions.reduce((p, r) => (Math.min(...corners(r.outer).map((q) => len(sub(q, from)))) < Math.min(...corners(p.outer).map((q) => len(sub(q, from)))) ? r : p));
  const inset = 0.3;
  // each corner moved inside (to the left of the way round: outlines anticlockwise, counters clockwise)
  const inward = (r: Vec2[]): Vec2[] =>
    r.map((p, i) => {
      const a = r[(i - 1 + r.length) % r.length];
      const b = r[(i + 1) % r.length];
      const u = unit(sub(p, a));
      const v = unit(sub(b, p));
      const n1: Vec2 = [-u[1], u[0]];
      const n2: Vec2 = [-v[1], v[0]];
      const n = unit(add(n1, n2));
      const q = add(p, mul(n, inset / Math.max(0.5, dot(n, n1))));
      return insideRegion(g, q) ? q : p;
    });
  const nearest = (r: Vec2[], q: Vec2) => r.reduce((k, p, i) => (len(sub(p, q)) < len(sub(r[k], q)) ? i : k), 0);
  const loop = (r: Vec2[], k: number) => [...r.slice(k), ...r.slice(0, k), r[k]];
  const inShape = (p: Vec2, q: Vec2) => [0.1, 0.3, 0.5, 0.7, 0.9].every((f) => insideRegion(g, add(p, mul(sub(q, p), f))));
  // not where the shape is narrower than a column with an underlay (07/12)
  const round = (r: Vec2[]) => (W > 0 ? keepOutOfNarrow(r, inward, g, W, inShape) : inward(r));
  const outer = round(corners(g.outer));
  if (outer.length < 2) return { path: [], left: [] };
  // the group starts exactly on S (the human decision-maker, 04/12): from S straight to the
  // nearest corner it sees inside the shape, then round
  const seen = outer.map((_, i) => i).filter((i) => inShape(from, outer[i]));
  const k0 = seen.length ? seen.reduce((k, i) => (len(sub(outer[i], from)) < len(sub(outer[k], from)) ? i : k)) : nearest(outer, from);
  const P0 = outer[k0];
  // from S on a narrow tip (the underlay keeps out of it): along the tip, just inside the outline,
  // the shorter way to P0, not straight across it (08/12)
  const lead = seen.length && len(sub(from, P0)) > 1e-6 ? alongTip(corners(g.outer), inward, from, P0, W) : [];
  const path = lead.length ? [from, ...lead, ...loop(outer, k0)] : seen.length && len(sub(from, P0)) > 1e-6 ? [from, ...loop(outer, k0)] : loop(outer, k0);
  // each counter: where P0 sees it straight, round it from P0 at the end, as before (02/12); the
  // others (rev 2187) hang on the point of the round nearest them that sees them straight, there and
  // back on that point; seen from none, the shortest way inside the shape; reached by none, left (said)
  const pending: { ring: Vec2[]; hole: Vec2[] }[] = [];
  const left: Vec2[][] = [];
  for (const h of g.holes) {
    const ring = round(corners(h));
    if (ring.length < 2) continue;
    const k = nearest(ring, P0);
    if (inShape(P0, ring[k])) path.push(...loop(ring, k), P0);
    else if (!before) pending.push({ ring, hole: corners(h) });
  }
  // the corners a way inside the shape may pass: the outlines' and the counters', moved inside, about 1 mm apart
  const passes = (): Vec2[] => [corners(g.outer), ...g.holes.map(corners)].flatMap((r) => everyStep(inward(r), 1));
  while (pending.length) {
    // the counter nearest the round made so far that some point of it sees straight
    let best: { h: number; i: number; k: number; d: number } | null = null;
    pending.forEach(({ ring }, h) => {
      const tries = path.map((p, i) => ({ i, k: nearest(ring, p), p })).map((x) => ({ ...x, d: len(sub(ring[x.k], x.p)) }));
      tries.sort((x, y) => x.d - y.d);
      const seen = tries.find((x) => inShape(x.p, ring[x.k]));
      if (seen && (!best || seen.d < best.d)) best = { h, i: seen.i, k: seen.k, d: seen.d };
    });
    if (best) {
      const { h, i, k } = best;
      path.splice(i + 1, 0, ...loop(pending[h].ring, k), path[i]);
      pending.splice(h, 1);
      continue;
    }
    // none seen straight: the shortest way inside the shape, there and back
    const { ring, hole } = pending.shift()!;
    const way = wayInside(path, passes(), ring, inShape);
    if (!way) left.push(hole);
    else path.splice(way.i + 1, 0, ...way.via, ...loop(ring, way.k), ...[...way.via].reverse(), path[way.i]);
  }
  return { path: path.map(tidyPoint).filter((q, i, all) => i === 0 || len(sub(q, all[i - 1])) > 1e-6), left };
}

/** A ring's corners, with corners added where two are farther apart than `step` (closed). */
function everyStep(ring: Vec2[], step: number): Vec2[] {
  return ring.flatMap((p, i) => {
    const d = sub(ring[(i + 1) % ring.length], p);
    const m = Math.max(1, Math.ceil(len(d) / step));
    return Array.from({ length: m }, (_, k): Vec2 => add(p, mul(d, k / m)));
  });
}

/**
 * The shortest way inside the shape from a point of `path` to a corner of `ring`, through the
 * points `passes` (each joined to those within 3 mm it sees straight). Null: none.
 * `i`: the point of `path`; `k`: the corner of `ring`; `via`: the points in between.
 */
function wayInside(path: Vec2[], passes: Vec2[], ring: Vec2[], inShape: (p: Vec2, q: Vec2) => boolean): { i: number; k: number; via: Vec2[] } | null {
  // the round in steps of about 1 mm
  const keep: number[] = [];
  path.forEach((p, i) => {
    if (!keep.length || i === path.length - 1 || len(sub(p, path[keep[keep.length - 1]])) >= 1) keep.push(i);
  });
  const nodes: Vec2[] = [...keep.map((i) => path[i]), ...passes, ...ring];
  const np = keep.length;
  const nr = nodes.length - ring.length;
  const near = 3;
  const edges: [number, number][][] = nodes.map(() => []);
  for (let a = 0; a < nodes.length; a++)
    for (let b = a + 1; b < nodes.length; b++) {
      const d = len(sub(nodes[a], nodes[b]));
      if (d <= near && inShape(nodes[a], nodes[b])) {
        edges[a].push([b, d]);
        edges[b].push([a, d]);
      }
    }
  // from every point of the round at once, to the first corner of the counter reached
  const dist = nodes.map((_, a) => (a < np ? 0 : Infinity));
  const prev = nodes.map(() => -1);
  const done = nodes.map(() => false);
  for (;;) {
    let a = -1;
    for (let c = 0; c < nodes.length; c++) if (!done[c] && dist[c] < Infinity && (a < 0 || dist[c] < dist[a])) a = c;
    if (a < 0) return null;
    done[a] = true;
    if (a >= nr) {
      const chain: number[] = [];
      for (let x = a; x >= 0; x = prev[x]) chain.unshift(x);
      return { i: keep[chain[0]], k: a - nr, via: chain.slice(1, -1).map((x) => nodes[x]) };
    }
    for (const [b, d] of edges[a])
      if (!done[b] && dist[a] + d < dist[b]) {
        dist[b] = dist[a] + d;
        prev[b] = a;
      }
  }
}

/** What m.split.apply does, with what the tool needs to tell the user. Null: nothing to split. */
/**
 * The parts with their Overlap corners (the human decision-maker, 03/12): an arm parted from
 * the next at a lap line [inner, outer] goes on along its inner side past the inner
 * vertex, into the next arm, to where that line meets the next arm's outer side
 * (X); its end is the next arm's outline from the outer tip to X. The two arms
 * overlap in the corner, between the inner vertex, X, the tip and the other arm's
 * X. With each part, the lines its outline gained (to find its end and its rail).
 */
function lapped(parts: Region[], laps: Line[]): { region: Region; lines: Line[] }[] {
  const near = (a: Vec2, b: Vec2) => len(sub(a, b)) < 1e-6;
  const rings = parts.map((g) => corners(g.outer));
  return parts.map((g, k) => {
    let ring = rings[k];
    const lines: Line[] = [];
    for (const [I, O] of laps) {
      const n = ring.length;
      const i = ring.findIndex((v, j) => (near(v, I) && near(ring[(j + 1) % n], O)) || (near(v, O) && near(ring[(j + 1) % n], I)));
      if (i < 0) continue;
      const iFirst = near(ring[i], I);
      // the arm's inner side, carried on past the inner vertex
      // (the first vertex that is not the inner vertex again: a cut leaves a copy of it within 1e-6)
      let b = iFirst ? (i - 1 + n) % n : (i + 2) % n;
      for (let c = 0; c < n && len(sub(ring[b], I)) < 1e-3; c++) b = iFirst ? (b - 1 + n) % n : (b + 1) % n;
      const before = ring[b];
      const dir = unit(sub(I, before));
      // the other arm: the other part on this lap line
      const j = rings.findIndex((r, m) => m !== k && r.some((v) => near(v, I)) && r.some((v) => near(v, O)));
      if (j < 0) continue;
      const other = rings[j];
      const m = other.length;
      let hit: { t: number; e: number } | null = null;
      for (let e = 0; e < m; e++) {
        const a = other[e];
        const b = other[(e + 1) % m];
        const d = sub(b, a);
        const den = cross(dir, d);
        if (Math.abs(den) < 1e-12) continue;
        const t = cross(sub(a, I), d) / den;
        const u = cross(sub(a, I), dir) / den;
        if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && (!hit || t < hit.t)) hit = { t, e };
      }
      if (!hit) continue;
      const X = add(I, mul(dir, hit.t));
      // the other arm's outline from the tip to X, the way that does not pass the inner vertex
      const at = other.findIndex((v) => near(v, O));
      const walk = (step: 1 | -1): Vec2[] | null => {
        const path: Vec2[] = [O];
        for (let c = 0, q = at; c < m; c++) {
          // the edge from q towards the next vertex
          const edge = step === 1 ? q : (q - 1 + m) % m;
          if (edge === hit!.e) return [...path, X];
          q = (q + step + m) % m;
          if (near(other[q], I)) return null;
          path.push(other[q]);
        }
        return null;
      };
      const path = walk(1) ?? walk(-1);
      if (!path) continue;
      const tidy = path.filter((v, c) => c === 0 || !near(v, path[c - 1]));
      // the outline: ... I, O ... becomes ... I, X, …, O ... (and the other way round)
      const out = iFirst ? [I, ...[...tidy].reverse()] : [...tidy, I];
      const rest = Array.from({ length: n - 2 }, (_, c) => ring[(i + 2 + c) % n]);
      // (without the copy of the inner vertex the lap's parting leaves beside it, within 1e-3)
      ring = [...out, ...rest].filter((v, c, all) => (v === I || len(sub(v, I)) > 1e-3) && (c === 0 || len(sub(v, all[c - 1])) > 1e-9));
      lines.push([X, I]);
      for (let c = 1; c < tidy.length; c++) lines.push([tidy[c - 1], tidy[c]]);
    }
    return { region: lines.length ? { outer: ring.map((p) => ({ p })), holes: g.holes } : g, lines };
  });
}

/** NOVAstitch (module m, B40): how many plans this thread has made (the tests count the main thread's after Enter). */
let plansMade = 0;
export const splitPlansMade = (): number => plansMade;
/**
 * B213 (the human decision-maker, 31/12): the mouths that can close a zone left bare. Two of the user's cuts meeting at
 * a point V (an end of both, or an end of one on the other) make an end at an angle; the line between their two other
 * ends, inside the shape, is its mouth. A mouth is taken where the middle of a zone left bare lies in its triangle.
 */
interface Mouth {
  /** The cut across the mouth (or the mouth along the outline: no cut, only the rows). */
  m: Line;
  /** The program's direction lines in the triangle. */
  d: Line[];
  /** The triangle's area (mm²) and the mouth's width (mm). */
  area: number;
  wide: number;
  /** The zone's middle lies in the triangle. */
  holds: boolean;
  /** The point the two cuts meet at. */
  v: Vec2;
}
function mouthsFor(shape: DesignObject, cuts: Line[], zones: readonly BareZone[] | null, users: Line[] = []): { mouths: Line[]; dirs: Line[]; tris: Mouth[] } {
  const rings = regionsOf(shape).flatMap((g) => [pts(g.outer), ...g.holes.map(pts)]);
  const onSeg = (q: Vec2, c: Line) => {
    const ab = sub(c[1], c[0]);
    const L2 = dot(ab, ab);
    const t = L2 < 1e-12 ? 0 : Math.max(0, Math.min(1, dot(sub(q, c[0]), ab) / L2));
    return len(sub(add(c[0], mul(ab, t)), q)) < 0.05;
  };
  const inTri = (q: Vec2, a: Vec2, b: Vec2, c: Vec2) => {
    const s1 = cross(sub(b, a), sub(q, a)), s2 = cross(sub(c, b), sub(q, b)), s3 = cross(sub(a, c), sub(q, c));
    return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
  };
  // the chord inside the shape; or, through a corner of the outline, inside or on it (the «k»'s leg, B214)
  const inside = (a: Vec2, b: Vec2) => {
    const qs = [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9].map((t) => add(a, mul(sub(b, a), t)));
    const on = (q: Vec2) => rings.some((r) => r.some((p, i) => onSeg(q, [p, r[(i + 1) % r.length]])));
    if ([0.1, 0.25, 0.5, 0.75, 0.9].every((t) => insideRings(rings, add(a, mul(sub(b, a), t))))) return true;
    // only a chord through a corner of the outline is taken with its points on it (the others are as they were)
    const corner = rings.flat().some((p) => onSeg(p, [a, b]) && len(sub(p, a)) > 0.05 && len(sub(p, b)) > 0.05);
    return corner && qs.every((q) => insideRings(rings, q) || on(q));
  };
  // where the chord runs along the outline (through a corner of it), the cut is its stretch inside, the longest
  const innerStretch = (a: Vec2, b: Vec2): Line => {
    const corners = rings.flat().filter((p) => onSeg(p, [a, b]) && len(sub(p, a)) > 0.05 && len(sub(p, b)) > 0.05);
    const ts = [0, ...corners.map((p) => dot(sub(p, a), sub(b, a)) / dot(sub(b, a), sub(b, a))), 1].sort((x, y) => x - y);
    let best: Line = [a, b];
    let most = -1;
    for (let i = 1; i < ts.length; i++) {
      const p = add(a, mul(sub(b, a), ts[i - 1])), q = add(a, mul(sub(b, a), ts[i]));
      const m = mul(add(p, q), 0.5);
      if (rings.some((r) => r.some((x, k) => onSeg(m, [x, r[(k + 1) % r.length]])))) continue;
      if (len(sub(q, p)) > most) (most = len(sub(q, p))), (best = [p, q]);
    }
    return best;
  };
  const out: Line[] = [];
  const dirs: Line[] = [];
  const tris: Mouth[] = [];
  const points = cuts.flatMap((c) => [c[0], c[1]]);
  for (const V of points) {
    const rays: { to: Vec2; k: number }[] = [];
    cuts.forEach((c, k) => {
      if (!onSeg(V, c)) return;
      for (const e of c) if (len(sub(e, V)) > 0.3) rays.push({ to: e, k });
    });
    for (let i = 0; i < rays.length; i++)
      for (let j = i + 1; j < rays.length; j++) {
        const [a, b] = [rays[i].to, rays[j].to];
        if (rays[i].k === rays[j].k) continue;
        // an end at an angle, not a straight line through V
        if (Math.abs(cross(unit(sub(a, V)), unit(sub(b, V)))) < Math.sin((10 * Math.PI) / 180)) continue;
        if (!inside(a, b) || out.some((m) => sameChord(m, [a, b]))) continue;
        const cut = innerStretch(a, b);
        if (out.some((m) => sameChord(m, cut))) continue;
        // the zone's middle in the triangle, or the triangle's middle in the zone's box (a zone over both sides of a cut)
        const tc = mul(add(add(a, b), V), 1 / 3);
        const inBox = (z: BareZone) => tc[0] >= z.box[0] - 0.25 && tc[0] <= z.box[2] + 0.25 && tc[1] >= z.box[1] - 0.25 && tc[1] <= z.box[3] + 0.25;
        if (zones && !zones.some((z) => inTri(z.at, a, V, b) || inBox(z))) continue;
        out.push(cut);
        // the triangle's rows: parallel to the mouth, or to the user's line nearest beyond it (the column it closes)
        const mid = mul(add(a, b), 0.5);
        const away = sub(mid, V);
        const beyond = users
          .filter((l) => dot(sub(mul(add(l[0], l[1]), 0.5), mid), away) > 0)
          .sort((x, y) => len(sub(mul(add(x[0], x[1]), 0.5), mid)) - len(sub(mul(add(y[0], y[1]), 0.5), mid)))[0];
        const u = unit(beyond ? sub(beyond[1], beyond[0]) : sub(b, a));
        // two, near the mouth and two thirds of the way to the point: the rows the same way all along
        for (const f of [0.12, 0.6]) {
          const c = add(mid, mul(sub(V, mid), f));
          const h = 0.3 * (1 - f) * len(sub(b, a));
          dirs.push([sub(c, mul(u, h)), add(c, mul(u, h))]);
        }
        tris.push({ m: cut, d: dirs.slice(-2), area: Math.abs(cross(sub(a, V), sub(b, V))) / 2, wide: len(sub(cut[1], cut[0])), holds: !!zones && zones.some((z) => inTri(z.at, a, V, b)), v: V });
      }
  }
  return { mouths: out, dirs, tris };
}

export function planSplit(doc: StitchDocument, raw: SplitParams): SplitPlan | null {
  // B213: the mouths are this making's own (a plan inside it, to offer a cut, works out its own)
  const was = { m: mouthsNow, d: mouthDirsNow, p: pointsOn };
  mouthsNow = [];
  mouthDirsNow = [];
  pointsOn = false;
  try {
    return planSplitNow(doc, raw);
  } finally {
    (mouthsNow = was.m), (mouthDirsNow = was.d), (pointsOn = was.p);
  }
}

function planSplitNow(doc: StitchDocument, raw: SplitParams): SplitPlan | null {
  plansMade++;
  if (raw.asFill) {
    const { asFill: _a, ...rest } = raw;
    void _a;
    const filled = asFillDoc(doc, raw.id);
    return filled ? planSplitNow(filled, rest) : null;
  }
  // the branches (the human decision-maker, 04/12): where a piece is joined to the side of a column
  // and, in the sewing order, a link would have to cross a satin already sewn, the
  // column is parted there by a T (the one offered in grey before), so every branch
  // hangs at a junction: reached with running stitches along its middle, sewn coming
  // back. The T's are the program's: worked out again at every making, not the group's lines.
  let tees: Line[] = [];
  let best = planOnce(doc, raw, tees);
  if (raw.piecesOnly) return best;
  const shape = doc.objects.find((x) => x.id === raw.id);
  // E in the middle of a piece (the human decision-maker, 04/12): the piece is cut at E's height, unseen
  // like the T's, so E is at a testata of the part sewn last
  const atE = shape && best && !best.blocked.length && raw.end ? cutAtE(shape, best, tidyPoint(raw.end)) : null;
  if (atE) {
    const cut = planOnce(doc, raw, [atE]);
    if (cut && !cut.blocked.length) (tees = [atE]), (best = cut);
  }
  const same = (a: Line, b: Line) => (len(sub(a[0], b[0])) < 1e-6 && len(sub(a[1], b[1])) < 1e-6) || (len(sub(a[0], b[1])) < 1e-6 && len(sub(a[1], b[0])) < 1e-6);
  for (let round = 0; shape && best && !best.blocked.length && round < 8; round++) {
    const ordered = groupObjects(best);
    const stretches = uncoveredStretches(ordered);
    if (!stretches.length) break;
    const cuts = [...(best.cuts ?? []), ...tees];
    // the T's that could solve each stretch: at the height of the joint, or from either end of its base
    const cands: Line[] = [];
    for (const st of stretches)
      for (const place of ["joint", 0, 1] as const) {
        const tee = teeFor(shape, ordered, st, cuts, place);
        if (tee && !cands.some((x) => same(x, tee))) cands.push(tee);
      }
    if (!cands.length) break;
    // the one that leaves the fewest stretches (then the fewest pieces); all of them together too
    type Pick = { plan: SplitPlan; tees: Line[]; left: number };
    const choose = (sets: Line[][], from: Pick | null): Pick | null => {
      let pick = from;
      for (const more of sets) {
        const next = planOnce(doc, raw, [...tees, ...more]);
        if (!next || next.blocked.length) continue;
        const left = uncoveredStretches(groupObjects(next)).length;
        if (!pick || left < pick.left || (left === pick.left && next.parts < pick.plan.parts)) pick = { plan: next, tees: [...tees, ...more], left };
      }
      return pick;
    };
    let pick = choose([...cands.map((c) => [c]), cands], null);
    // where one T alone does not help, two together (a branch joined on both sides)
    if ((!pick || pick.left >= stretches.length) && cands.length <= 8) pick = choose(cands.flatMap((a, i) => cands.slice(i + 1).map((b) => [a, b])), pick);
    if (!pick || pick.left >= stretches.length) break;
    tees = pick.tees;
    best = pick.plan;
  }
  // B219 (b): two cuts of the user meeting at a point on top of a trunk are the sides of a triangle, even where they turn
  // less than SIDE_DEG from the trunk's flanks: the trunk stops at the mouth, straight, and the triangle is a piece of
  // its own, sewn from the mouth to the point (as B216 makes it). Whether or not anything is left bare: the rows of the
  // trunk are slanted otherwise. Only where the triangle is still one piece with what lies beyond its mouth; kept only
  // if nothing is blocked and no column gets narrower than SATIN_MIN for it.
  if (!pointsOn && shape && best && !best.blocked.length) {
    const narrow = (p: SplitPlan) =>
      p.doc.objects.filter((o) => p.made.includes(o.id) && o.stitch.type === "satin" && (columnWidth(o)?.width ?? SATIN_MIN) < SATIN_MIN - 1e-6).length;
    const pieceAt = (p: SplitPlan, q: Vec2) =>
      p.doc.objects.find((o) => p.made.includes(o.id) && o.stitch.type === "satin" && (() => {
        const r = satinOutline(o);
        return !!r && insideRings([r], q);
      })());
    const rings = regionsOf(shape).flatMap((g) => [pts(g.outer), ...g.holes.map(pts)]);
    // the point on the outline: the top of the letter, not where cuts cross inside it (the middle of an X)
    const onOutline = (q: Vec2) =>
      rings.some((r) =>
        r.some((p, i) => {
          const e = sub(r[(i + 1) % r.length], p);
          const t = Math.max(0, Math.min(1, dot(sub(q, p), e) / Math.max(dot(e, e), 1e-12)));
          return len(sub(q, add(p, mul(e, t)))) < 0.05;
        }),
      );
    // the ways the outline goes on from `e` (on it), each a unit vector
    const ways = (e: Vec2) => {
      const out: Vec2[] = [];
      for (const r of rings)
        r.forEach((p, i) => {
          const q = r[(i + 1) % r.length];
          const ed = sub(q, p);
          const t = Math.max(0, Math.min(1, dot(sub(e, p), ed) / Math.max(dot(ed, ed), 1e-12)));
          if (len(sub(e, add(p, mul(ed, t)))) >= 0.05) return;
          for (const w of [p, q]) if (len(sub(w, e)) > 1e-3 && !out.some((o) => dot(o, unit(sub(w, e))) > 1 - 1e-9)) out.push(unit(sub(w, e)));
        });
      return out;
    };
    // the trunk's flanks at the two ends of the mouth: of the ways on from each, the two that run alongside each other
    // (the trunk), not the arms that part; how far each cut from the point turns from its flank (degrees)
    const flankTurns = (a: Vec2, b: Vec2, v: Vec2): number[] => {
      const [wa, wb] = [ways(a), ways(b)];
      let pick: [Vec2, Vec2] | null = null;
      let most = -Infinity;
      for (const x of wa)
        for (const y of wb)
          if (dot(x, y) > most) (most = dot(x, y)), (pick = [x, y]);
      if (!pick) return [Infinity, Infinity];
      const deg = (u: Vec2, f: Vec2) => (Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) * 180) / Math.PI;
      return [deg(unit(sub(a, v)), pick[0]), deg(unit(sub(b, v)), pick[1])];
    };
    const fused = mouthsFor(shape, raw.cuts ?? [], null, raw.directions ?? []).tris.filter((c) => {
      if (c.wide < SATIN_MIN || c.area < BARE_MIN_MM2 || !onOutline(c.v)) return false;
      // B221 (the human decision-maker, the two K's): only where both cuts turn less than SIDE_DEG from the trunk's
      // flanks they run into (the T, a bent Y); a cut at a wider angle (the K's leg) leaves the making as it was
      const [a, b] = c.m;
      const mid = mul(add(a, b), 0.5);
      const away = unit(sub(mid, c.v));
      const inner = pieceAt(best!, add(mid, mul(away, -0.3)));
      if (!inner || inner !== pieceAt(best!, add(mid, mul(away, 0.3)))) return false;
      return flankTurns(a, b, c.v).every((d) => d < SIDE_DEG);
    });
    if (fused.length) {
      try {
        pointsOn = true;
        mouthsNow = fused.map((m) => m.m);
        mouthDirsNow = fused.flatMap((m) => m.d);
        const again = planSplitNow(doc, raw);
        const bare = (p: SplitPlan) => (p.bare ?? []).reduce((t, z) => t + z.area, 0);
        if (again && !again.blocked.length && narrow(again) <= narrow(best) && bare(again) <= bare(best) + 0.05) best = again;
      } finally {
        pointsOn = false;
        mouthsNow = [];
        mouthDirsNow = [];
      }
    }
  }
  // B213/B216: a zone the making as before leaves bare, in the triangle of an end of two cuts at an angle: that triangle
  // becomes a piece of its own, parted by a cut of the program across its mouth (none where the outline closes it), sewn
  // from the mouth to the point. One
  // triangle for each zone, tried one at a time, the whole making again with it (the T's worked out anew): kept only if
  // its mouth is at least SATIN_MIN wide, it covers at least BARE_MIN_MM2, the bare area shrinks and no column gets
  // narrower than SATIN_MIN for it; otherwise that zone stays as it was, said in purple. Never a triangle out of a piece
  // of this making (the mouths come from the user's cuts only). Where no zone is bare nothing changes.
  if (!pointsOn && shape && best && !best.blocked.length && best.bare?.length) {
    const area = (p: SplitPlan) => (p.bare ?? []).reduce((a, z) => a + z.area, 0);
    const narrow = (p: SplitPlan) =>
      p.doc.objects.filter((o) => p.made.includes(o.id) && o.stitch.type === "satin" && (columnWidth(o)?.width ?? SATIN_MIN) < SATIN_MIN - 1e-6).length;
    let now = best;
    const taken: Mouth[] = [];
    const tried = new Set<string>();
    try {
      pointsOn = true;
      for (let round = 0; round < 8; round++) {
        const zone = [...(now.bare ?? [])].filter((z) => z.area >= BARE_MIN_MM2).sort((x, y) => y.area - x.area).find((z) => !tried.has(JSON.stringify(z.at)));
        if (!zone) break;
        tried.add(JSON.stringify(zone.at));
        const near = mouthsFor(shape, raw.cuts ?? [], [zone], raw.directions ?? []).tris
          .filter((c) => c.wide >= SATIN_MIN && c.area >= BARE_MIN_MM2 && !taken.some((m) => sameChord(m.m, c.m)))
          .sort((x, y) => Number(y.holds) - Number(x.holds) || Math.abs(x.area - zone.area) - Math.abs(y.area - zone.area));
        // no mouth for it: a triangle the outline closes (a V's notch), to a point, no cut
        const tries: (Mouth | null)[] = near.length ? near : [null];
        for (const c of tries) {
          const use = c ? [...taken, c] : taken;
          mouthsNow = use.map((m) => m.m);
          mouthDirsNow = use.flatMap((m) => m.d);
          const again = planSplitNow(doc, raw);
          if (again && !again.blocked.length && area(again) < area(now) - 0.05 && narrow(again) <= narrow(now)) {
            if (c) taken.push(c);
            now = again;
            break;
          }
        }
      }
    } finally {
      pointsOn = false;
      mouthsNow = [];
      mouthDirsNow = [];
    }
    if (now !== best) return now;
  }
  if (!best || best.blocked.length || raw.offers === false) return best;
  // where a link still stays uncovered: the warning, and a T offered in grey when one solves it
  const solves = (more: Line[]) => {
    const again = planSplit(doc, { ...raw, cuts: more, offers: false, group: best!.record });
    return !!again && uncoveredStretches(groupObjects(again)).length === 0;
  };
  const o = doc.objects.find((x) => x.id === raw.id)!;
  const offers = offeredCuts(o, groupObjects(best), best.cuts ?? [], solves);
  return { ...best, proposals: offers.proposals, uncovered: offers.uncovered };
}

/**
 * The cut through E across the piece E lies in, square to its middle line, from
 * the shape's outline (or a cut) to the outline (or a cut); null where E is at a
 * testata of its piece already (within half a millimetre: a last short stitch
 * reaches it) or no cut fits.
 */
function cutAtE(shape: DesignObject, plan: SplitPlan, E: Vec2): Line | null {
  const regions = regionsOf(shape);
  const cuts = countingCuts(regions, plan.cuts ?? []);
  const pieces = groupObjects(plan).filter((x) => x.stitch.type === "satin");
  if (!pieces.length) return null;
  const distTo = (x: DesignObject) => (nearOutline(pieceOutline(x), E, 0) ? 0 : Math.min(...pieceOutline(x).map((v) => len(sub(v, E)))));
  const piece = pieces.reduce((p, x) => (distTo(x) < distTo(p) ? x : p));
  if (distTo(piece) > 0.5) return null;
  const a = piece.paths[0].nodes.map((n) => n.p);
  const b = piece.paths[1].nodes.map((n) => n.p);
  const mids = a.slice(0, Math.min(a.length, b.length)).map((p, i) => midOf(p, b[i])).filter((q, i, arr) => i === 0 || len(sub(q, arr[i - 1])) > 1e-9);
  if (mids.length < 2) return null;
  const mc = cumulative(mids);
  const L = mc[mc.length - 1];
  let at = 0;
  let best = Infinity;
  for (let i = 1; i < mids.length; i++) {
    const s2 = sub(mids[i], mids[i - 1]);
    const l2 = dot(s2, s2);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(E, mids[i - 1]), s2) / l2));
    const d = len(sub(E, add(mids[i - 1], mul(s2, t))));
    if (d < best) (best = d), (at = mc[i - 1] + t * (mc[i] - mc[i - 1]));
  }
  const M = pointAt(mids, mc, at);
  // at a testata, or on a cut already: nothing to cut
  const ends = [0, a.length - 1].map((k) => [a[Math.min(k, a.length - 1)], b[Math.min(k, b.length - 1)]] as Line);
  const toLine = (l: Line, q: Vec2) => {
    const e = sub(l[1], l[0]);
    const l2 = dot(e, e);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, l[0]), e) / l2));
    return len(sub(q, add(l[0], mul(e, t))));
  };
  if ([...ends, ...cuts].some((l) => toLine(l, M) <= 0.5)) return null;
  const tg = unit(sub(pointAt(mids, mc, Math.min(L, at + 1)), pointAt(mids, mc, Math.max(0, at - 1))));
  if (!tg[0] && !tg[1]) return null;
  const n: Vec2 = [-tg[1], tg[0]];
  // each way across: the nearest crossing of the shape's outlines and the cuts
  const edges: Line[] = [...regions.flatMap((r) => [r.outer.map((v) => v.p), ...r.holes.map((h) => h.map((v) => v.p))]).flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]] as Line)), ...cuts];
  const side = (dir: Vec2): Vec2 | null => {
    let hit = Infinity;
    for (const [q0, q1] of edges) {
      const ed = sub(q1, q0);
      const den = cross(dir, ed);
      if (Math.abs(den) < 1e-12) continue;
      const w = sub(q0, M);
      const s = cross(w, ed) / den;
      const u = cross(w, dir) / den;
      if (u >= -1e-9 && u <= 1 + 1e-9 && s > 1e-6) hit = Math.min(hit, s);
    }
    return Number.isFinite(hit) ? add(M, mul(dir, hit)) : null;
  };
  const p0 = side(n);
  const p1 = side(mul(n, -1));
  if (!p0 || !p1) return null;
  const line: Line = [tidyPoint(p0), tidyPoint(p1)];
  return cutKinds(regions, [...cuts, line]).counts[cuts.length] ? line : null;
}

/** The group's objects in their order (pieces and links) in a plan's document. */
function groupObjects(p: SplitPlan): DesignObject[] {
  const g = p.doc.nova?.splitGroups?.find((x) => x.id === p.record);
  const ids = new Set(g ? groupIds(g) : []);
  return p.doc.objects.filter((x) => ids.has(x.id));
}

/**
 * B189.1: where `q` lies on a testata of one of `pieces` (the segment between its two rails' first, or last, points,
 * within 0.05 mm) and not on one of its corners: the testata's corners, the nearer and the other; at the same distance
 * (within 0.01 mm) `tie`, the nearer the first rail's. Else null.
 */
export function testataCorners(pieces: readonly { rails: [Vec2[], Vec2[]] }[], q: Vec2): { near: Vec2; far: Vec2; tie: boolean } | null {
  for (const { rails: [a, b] } of pieces) {
    if (a.length < 2 || b.length < 2) continue;
    for (const [p, r] of [[a[0], b[0]], [a[a.length - 1], b[b.length - 1]]] as [Vec2, Vec2][]) {
      const dp = len(sub(q, p)), dr = len(sub(q, r));
      const e = sub(r, p), l2 = dot(e, e);
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, p), e) / l2));
      if (len(sub(q, add(p, mul(e, t)))) > 0.05) continue;
      if (dp <= 0.05 || dr <= 0.05) return null;
      const tie = Math.abs(dp - dr) <= 0.01;
      return tie || dp < dr ? { near: p, far: r, tie } : { near: r, far: p, tie };
    }
  }
  return null;
}

/** B189.1: the testata `q` lies on among `objects`' satins (testataCorners), or null. */
export function cornerChoice(objects: readonly DesignObject[], q: Vec2): { near: Vec2; far: Vec2; tie: boolean } | null {
  const pieces = objects.filter((x) => x.stitch.type === "satin" && x.paths.length === 2).map((x) => ({ rails: [x.paths[0].nodes.map((n) => n.p as Vec2), x.paths[1].nodes.map((n) => n.p as Vec2)] as [Vec2[], Vec2[]] }));
  return testataCorners(pieces, q);
}

/** B189.1, B190.2: the corners the needle may start or end on for a point `q` on a testata (both), or null. */
export function cornersOf(objects: readonly DesignObject[], q: Vec2): Vec2[] | null {
  const c = cornerChoice(objects, q);
  return c ? [c.near, c.far] : null;
}

/** B208 (the human decision-maker, looking at the cells at true size): a zone left bare of 1.5 mm² or more is said
 *  and marked, below that not; each zone on its own, never the sum of the crumbs. */
export const BARE_MIN_MM2 = 1.5;
/** The bare zones that are said and marked (B208). */
export const bareToSay = <Z extends { area: number }>(zones: readonly Z[]): Z[] => zones.filter((z) => z.area >= BARE_MIN_MM2);
/** B205: the zones of the shape the pieces made leave bare (the shape's own outline and counters, as split). */
function bareOf(o: DesignObject, made: readonly DesignObject[]): BareZone[] {
  const rings = regionsOf(o).flatMap((g) => [pts(g.outer), ...g.holes.map(pts)]);
  const all = rings.flat();
  const w = Math.max(...all.map((q) => q[0])) - Math.min(...all.map((q) => q[0]));
  const h = Math.max(...all.map((q) => q[1])) - Math.min(...all.map((q) => q[1]));
  // about 60 000 samples at most: a big shape is looked at on a coarser grid
  const step = Math.max(0.25, Math.sqrt((w * h) / 60000));
  return bareToSay(bareZones(rings, made, step));
}

function planOnce(doc: StitchDocument, raw: SplitParams, tees: Line[]): SplitPlan | null {
  // the lines as the group keeps them (6 decimals, as in the .nsd): made again from
  // the record, the satins come out exactly the same
  const tidyLine = (l: Line): Line => [tidyPoint(l[0]), tidyPoint(l[1])];
  const params: SplitParams = {
    ...raw,
    cuts: (raw.cuts ?? []).map(tidyLine),
    directions: (raw.directions ?? []).map(tidyLine),
    start: raw.start ? tidyPoint(raw.start) : (raw.start ?? null),
    end: raw.end ? tidyPoint(raw.end) : (raw.end ?? null),
    laps: (raw.laps ?? []).map(tidyLine),
  };
  const o = doc.objects.find((x) => x.id === params.id);
  if (!o || o.text) return null;
  let parts = regionsOf(o);
  if (!parts.length) return null;
  const overlap = params.overlap ?? overlapFor(doc);
  // grey lines (a cut not crossing the shape, a rung outside a piece) count for nothing
  const status = lineStatus(o, { cuts: params.cuts ?? [], directions: params.directions ?? [] });
  // ordinary cuts first, T's after their bases; the pieces meet on the cut, the
  // overlap is added at the columns' ends
  const cuts = countingCuts(regionsOf(o), [...(params.cuts ?? []), ...mouthsNow, ...tees]);
  const directions = (params.directions ?? []).filter((_, k) => status.directions[k]);
  for (const cut of cuts) parts = cutParts(parts, cut, 0);
  // an Overlap corner parts the arms where a Mitred corner would cut them; each arm then goes on to the outer tip
  const laps = countingCuts(regionsOf(o), params.laps ?? []);
  for (const lap of laps) parts = cutParts(parts, lap, 0);
  const extended = lapped(parts, laps);
  const dirs: Line[][] = parts.map(() => []);
  for (const l of directions) {
    const k = partOfLine(parts, l);
    if (k >= 0) dirs[k].push(l);
  }
  const userDirs = dirs.map((d) => d.length);
  for (const l of mouthDirsNow) {
    const k = partOfLine(parts, l);
    if (k >= 0 && !userDirs[k]) dirs[k].push(l);
  }
  // how far each end goes into the piece beyond its cut (the human decision-maker, 02/12): the
  // whole overlap into a piece the cut runs along the flank of, half into a piece
  // the cut is an end of too
  const runsOf = parts.map((g, k) => {
    const ol = new Outline(corners(g.outer));
    return cuts.length && ol.L > 1e-6 ? cutRuns(ol, cuts, dirs[k]).map((r) => ({ ...r, poly: ol.arc(r.s, r.e) })) : [];
  });
  const onPoly = (m: Vec2, poly: Vec2[]) => poly.some((v, i) => i > 0 && onSegment(m, [poly[i - 1], v]));
  const reachOf = (k: number, x: Vec2, y: Vec2, kind: Run["kind"]): number => {
    const m = midOf(x, y);
    const own = runsOf[k].filter((r) => onPoly(m, r.poly)).length;
    // a slit inside the piece (a T from a counter): its two sides are the same piece
    if (own > 1) return 0;
    const other = runsOf.flatMap((rs, j) => (j === k ? [] : rs.filter((r) => onPoly(m, r.poly))))[0];
    // a stretch of rail on the cut goes over it only when the other piece's does too: half each
    if (kind === "side") return other?.kind === "side" ? overlap / 2 : 0;
    return other?.kind === "side" ? overlap : overlap / 2;
  };
  const autoDir: number[] = [];
  const blocked: { outline: Vec2[]; cut: Line | null }[] = [];
  const candidates: Line[][] = [];
  const base = { ...defaultStitch("satin"), ...objectDefaults(doc).satin, ...params.stitch, type: "satin", reverse: false, multi: false, guides: undefined, reverseRails: "none" } as StitchParams & SatinParams;
  const group = parts.length > 1 ? uid("g") : undefined;
  const hand = (params.handUnderlay ?? []).filter((k) => UNDERLAY_PARAMS.includes(k));
  const made: DesignObject[] = [];
  parts.forEach((g, k) => {
    const ls = dirs[k];
    if (!ls.length) autoDir.push(k);
    // an arm of an Overlap corner: its outline goes on to the outer tip; there the group's overlap is not added
    const ext = extended[k];
    const onLap = (m: Vec2) => ext.lines.some((l) => onSegment(m, l));
    const col = columnOf(ext.region, [...cuts, ...ext.lines], ls, (x, y, kind) => (onLap(midOf(x, y)) ? 0 : reachOf(k, x, y, kind)));
    if ("blocked" in col) {
      const cands = proposedCuts(g, runsOf[k], tryingCut ? 1 : CUT_TRIES);
      blocked.push({ outline: pts(g.outer), cut: cands[0] ?? null });
      candidates.push(cands);
      return;
    }
    const rails = col.rails;
    made.push({
      id: uid(),
      name: parts.length > 1 ? derivedName(o.name, `${o.name} ${k + 1}`) : o.name,
      thread: o.thread,
      visible: o.visible,
      locked: false,
      paths: [path(rails[0]), path(rails[1])],
      stitch: { ...base },
      trimAfter: false,
      stopAfter: false,
      ...(group ? { group } : o.group ? { group: o.group } : {}),
      // the underlay chosen by hand stays recorded on the pieces made again (the human decision-maker, 08/12)
      ...(hand.length ? { nova: { edited: [...hand] } } : {}),
    });
  });
  // NOVAstitch (module m, B189.4, the human decision-maker): the cut offered for a blocked piece is the shortest after which
  // that piece is no longer blocked (the pieces made with it: fewer red ones); one click. None such (a piece one cut
  // can't solve, an A with its counter): the first tried, a step (module t's k.62: offered, written back, the next one)
  if (!tryingCut)
    blocked.forEach((b, k) => {
      for (const c of candidates[k]) {
        tryingCut = true;
        let p: SplitPlan | null = null;
        try {
          p = planOnce(doc, { ...raw, cuts: [...(raw.cuts ?? []), c], piecesOnly: true }, tees);
        } finally {
          tryingCut = false;
        }
        if (p && p.blocked.length < blocked.length) {
          b.cut = c;
          return;
        }
      }
    });
  if (blocked.length) return { doc, parts: made.length, auto: autoDir, blocked, overlap, made: [], proposals: [], uncovered: 0, cuts: params.cuts ?? [] };
  if (!made.length) return null;
  const bare = tryingCut ? [] : bareOf(o, made);
  if (params.piecesOnly) return { doc, parts: made.length, auto: autoDir, blocked, overlap, made: made.map((m) => m.id), proposals: [], uncovered: 0, cuts: params.cuts ?? [], ...(bare.length ? { bare } : {}) };
  // the sewing order: satins in the order and way the sequence gives, running links between
  const pieces = made.map((m) => ({ id: m.id, rails: [m.paths[0].nodes.map((x) => x.p), m.paths[1].nodes.map((x) => x.p)] as [Vec2[], Vec2[]] }));
  const auto = autoEnds(doc, o, pieces);
  // NOVAstitch (module m, B189.1, the human decision-maker): a start or an end set on a column's testata, not on a corner,
  // is that testata's nearest corner, where a column's rows end (the rule of the exact end stays); at the same distance
  // from both the first rail's here, and the brother takes the corner whose route is better (fratello.ts; B190.2: the
  // other corner of the same testata too, where the nearer leaves thread in sight). The group keeps the point as set
  // B194.1 (the human decision-maker): in a font's letter it stays, unless the brother finds thread in sight from there
  const toCorner = params.cornerEnds ?? !(params.keepJumps ?? letterCellOpen());
  const atCorner = (q: Vec2 | null | undefined) => (q && toCorner ? (testataCorners(pieces, q)?.near ?? q) : q);
  const S = atCorner(params.start) ?? auto.start;
  const E = atCorner(params.end) ?? auto.end;
  // first the contour underlay of the whole shape, from the outline's point nearest the start
  // (one object, the human decision-maker 02/12), then the columns in a row
  const W = contourWidth(base, params.handUnderlay, doc.fabric);
  const contour = W === null ? [] : contourOf(o, S, W);
  const countersLeft = W === null ? [] : [...workedContour(o, S, W).left];
  const steps = sequence(pieces, S, E, { exactEnd: !!params.end });
  // back to S the way the contour left it, along the tip when S is on one; then it ends on the
  // tip's last corner before S, so S stays the first stitch of the satin (08/12)
  const P0 = contour[contour.length - 1];
  const back = contour.length > 1 && len(sub(contour[0], P0)) > 1e-6 ? contour.findIndex((q, i) => i > 0 && len(sub(q, P0)) < 1e-6) : -1;
  if (contour.length > 1) steps.unshift({ kind: "run", path: back > 1 ? contour.slice(1, back + 1).reverse() : [P0, S] });
  const byId = new Map(made.map((m) => [m.id, m]));
  const ordered: DesignObject[] = [];
  // the group's contour underlays, in sewing order (contourUnderlayIds, rev 2187-2188)
  const underlayIds: string[] = [];
  const underlayOf = (path: Vec2[]): DesignObject => ({
    id: underlayIds[underlayIds.push(uid()) - 1],
    name: derivedName(o.name, `${o.name} – ${t("m.split.contour")}`),
    thread: o.thread,
    visible: o.visible,
    locked: false,
    paths: [{ closed: false, nodes: path.map((p) => ({ p })) }],
    stitch: { ...defaultStitch("running"), length: 2 } as StitchParams,
    trimAfter: false,
    stopAfter: false,
  });
  if (contour.length > 1) ordered.push(underlayOf(contour));
  // a part apart (the dot of the i): its own contour underlay, from where the jump lands, before its
  // pieces (rev 2187); then back there the way it left, and on
  const regionAt = (q: Vec2) => partAt(o, q);
  const underlaid = new Set([regionAt(S)]);
  let run: Vec2[] = [];
  let links = 0;
  // NOVAstitch (module m, B167; the human decision-maker's rule, rev 2893–2896): beyond «Cucitura dritta fino a» the thread is
  // cut, always. A run left uncovered on the cloth, outside the shape, longer than that (core/trattoScoperto's isOver) is not
  // sewn: the piece before it is trimmed and the run starts again where the stretch ends, back on the shape (inside it the
  // pieces sewn after cover it). In a font's letter too: there a run is sewn as it is, at every size.
  const limit = limitOf(doc);
  const cutAfter = new Set<string>();
  // on the shape (its edge within 0.05 mm counts as on it, as in optimizer/planMeasure): what the group's pieces cover
  const shapeRegions = regionsOf(o);
  const rings = shapeRegions.flatMap((r) => [r.outer, ...r.holes].map((ring) => corners(ring)));
  const nearEdge = (q: Vec2) =>
    rings.some((c) =>
      c.some((p, i) => {
        const d = sub(c[(i + 1) % c.length], p), L2 = dot(d, d);
        const u = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(q, p), d) / L2)) : 0;
        return len(sub(q, add(p, mul(d, u)))) <= 0.05;
      }),
    );
  const inShape = (q: Vec2) => shapeRegions.some((r) => insideRegion(r, q)) || nearEdge(q);
  const afterLongStretch = (pts: Vec2[]): Vec2[] | null => {
    let from: Vec2[] | null = null, out = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(len(sub(b, a)) / 0.1));
      for (let k = 1; k <= n; k++) {
        const q = add(a, mul(sub(b, a), k / n));
        if (!inShape(q)) out += len(sub(b, a)) / n;
        else {
          if (isOver(out, limit)) from = [q, ...pts.slice(k === n ? i + 1 : i)];
          out = 0;
        }
      }
    }
    return isOver(out, limit) ? [] : from;
  };
  // (the last run, to E, is kept however short: the group ends on E)
  const flush = (last = false) => {
    let pts = run.filter((q, i) => i === 0 || len(sub(q, run[i - 1])) > 1e-6);
    run = [];
    const rest = params.net !== false && pts.length > 1 ? afterLongStretch(pts) : null;
    // after the trim the run is sewn from where the stretch ends, its own way (not the nearer end to the trim)
    const fixed = !!rest && rest.length > 1;
    if (rest) {
      if (ordered.length) cutAfter.add(ordered[ordered.length - 1].id);
      pts = rest;
    }
    if (pts.length < 2 || (!last && pts.slice(1).reduce((l, q, i) => l + len(sub(q, pts[i])), 0) < 0.3)) return;
    links++;
    ordered.push({
      id: uid(),
      name: derivedName(o.name, `${o.name} – ${t("m.split.link")} ${links}`),
      thread: o.thread,
      visible: o.visible,
      locked: false,
      paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
      stitch: { ...defaultStitch("running"), length: 2 } as StitchParams,
      trimAfter: false,
      stopAfter: false,
      // the last run is sewn towards E, wherever the satin before it ended
      ...(last || fixed ? { start: pts[0], end: pts[pts.length - 1] } : {}),
    });
  };
  for (const st of steps) {
    if (st.kind === "run") run.push(...(run.length ? st.path.slice(1) : st.path));
    else if (st.kind === "jump") {
      flush();
      // the object before a jump: locked, a jump, locked (a trim only if the machine cuts its jumps)
      if (ordered.length) ordered[ordered.length - 1] = { ...ordered[ordered.length - 1], link: "jump" };
      const r = regionAt(st.to);
      if (W === null || r < 0 || underlaid.has(r)) continue;
      underlaid.add(r);
      const part = contourOf(o, st.to, W);
      countersLeft.push(...workedContour(o, st.to, W).left);
      if (part.length < 2) continue;
      ordered.push(underlayOf(part));
      const end = part[part.length - 1];
      const at = len(sub(part[0], end)) > 1e-6 ? part.findIndex((q, i) => i > 0 && len(sub(q, end)) < 1e-6) : -1;
      run = [...(at > 1 ? part.slice(0, at + 1).reverse() : [end, st.to])];
    } else {
      flush();
      const m = byId.get(st.id)!;
      byId.delete(st.id);
      ordered.push({ ...m, stitch: { ...m.stitch, reverse: st.reverse } as StitchParams });
    }
  }
  flush(!!params.end);
  ordered.push(...byId.values());
  // inside the group the thread is never cut: each object joins the next (sewn through,
  // no locks), but where the sequence jumps; after the last one Filum decides as usual
  // NOVAstitch (module m, B127, rev 2905; the human decision-maker's rule, rev 2896): a jump to a part standing apart up
  // to «Cucitura dritta fino a» stays a jump (locked, no trim); beyond it the thread is cut. The length is
  // core/trattoScoperto's, as after «Ottimizza» (optimizer/gruppo.ts partJumps)
  // in a font's letter the jump stays a jump: the lettering cuts it at its real size
  const keepJumps = params.keepJumps ?? letterCellOpen();
  ordered.forEach((x, k) => {
    if (k === ordered.length - 1) {
      const { link: _drop, ...rest } = x;
      void _drop;
      ordered[k] = rest;
    } else if (cutAfter.has(x.id) || (!keepJumps && x.link === "jump" && tooFar(endsOfObject(x)[1], endsOfObject(ordered[k + 1])[0], limit))) {
      const { link: _drop, ...rest } = x;
      void _drop;
      ordered[k] = { ...rest, trimAfter: true };
    } else if (x.link !== "jump") ordered[k] = { ...x, link: "join" };
  });
  // the satins and their links are one group (in the shape's group, if it had one)
  const gid = params.group ?? (ordered.length > 1 ? (group ?? uid("g")) : undefined);
  const final = gid ? ordered.map((x) => ({ ...x, group: gid })) : ordered;
  const out = applyPlan(doc, { replace: { [o.id]: final }, select: final.map((m) => m.id), summary: "" });
  // the group stays editable: what it was made from, in nova.splitGroups (module m, «m parte 2»)
  const { type: _type, reverse: _reverse, ...settings } = base as StitchParams & SatinParams & { type: string };
  void _type;
  void _reverse;
  const record: SplitGroup = {
    id: gid ?? uid("g"),
    source: o,
    cuts: params.cuts,
    rungs: params.directions,
    start: params.start ?? null,
    end: params.end ?? null,
    stitch: { ...(settings as SatinParams), reverse: false },
    pieceIds: final.filter((x) => x.stitch.type === "satin").map((x) => x.id),
    linkIds: final.filter((x) => x.stitch.type !== "satin").map((x) => x.id),
    overlap: tidyNumber(overlap),
    ...(params.laps?.length ? { laps: params.laps } : {}),
    ...(params.underlay ? { underlay: params.underlay } : {}),
    // which objects are its contour underlays (rev 2150-2151, 2187-2188): found by this, not by their shape, whatever
    // the fabric; the first in the old field too (the 0.7.0-ottimizza.1 reads only that), and all of them still in
    // linkIds during the passage (a program that does not know the list makes the group again without leaving them)
    ...(underlayIds.length ? { contourUnderlayId: underlayIds[0], contourUnderlayIds: [...underlayIds] } : {}),
  };
  const others = out.nova?.splitGroups ?? [];
  const at = others.findIndex((x) => x.id === record.id);
  const splitGroups = at >= 0 ? others.map((x, k) => (k === at ? record : x)) : [...others, record];
  const withGroup: StitchDocument = { ...out, nova: { schemaVersion: out.nova?.schemaVersion ?? 1, ...out.nova, splitGroups } };
  return { doc: withGroup, parts: made.length, auto: autoDir, blocked, overlap, made: made.map((m) => m.id), proposals: [], uncovered: 0, ends: { start: S, end: E }, record: record.id, cuts: params.cuts ?? [], ...(countersLeft.length ? { countersLeft } : {}), ...(bare.length ? { bare } : {}) };
}

/** Where an object of a group starts and ends being sewn (as group.ts reads it). */
function endsOfObject(o: DesignObject): [Vec2, Vec2] {
  if (o.stitch.type === "satin" && o.paths.length >= 2) {
    const a = o.paths[0].nodes.map((n) => n.p), b = o.paths[1].nodes.map((n) => n.p);
    const k = Math.min(a.length, b.length) - 1;
    const mid = (p: Vec2, q: Vec2): Vec2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const e: [Vec2, Vec2] = [mid(a[0], b[0]), mid(a[k], b[k])];
    return (o.stitch as SatinParams).reverse ? [e[1], e[0]] : e;
  }
  const n = o.paths[0]?.nodes ?? [];
  return [o.start ?? n[0]?.p ?? [0, 0], o.end ?? n[n.length - 1]?.p ?? [0, 0]];
}

/**
 * Whether a run is the contour underlay m.split.apply makes for the shape `o` (its first object):
 * the same path from the same point, within 0.001 mm (a group moved as a whole: rounded again).
 * `W`: the width the underlay keeps out of (contourWidth); null: no contour underlay.
 */
export function isContourOf(o: DesignObject, path: Vec2[], W: number | null): boolean {
  if (path.length < 2 || W === null) return false;
  // (or as it was made before the counters seen from nowhere near got their round, rev 2187)
  const same = (c: Vec2[]) => c.length === path.length && c.every((q, i) => len(sub(q, path[i])) <= 1e-3);
  return same(contourOf(o, path[0], W)) || same(contourOf(o, path[0], W, true));
}

/** Ends nearer than this (mm) close an outline (asFill). */
const CLOSE_TOL = 0.01;

/**
 * The design with the shape `id` given the fill a new object gets (asFill); itself when it is a
 * fill already, null when it is no shape (a text, or nothing closed).
 */
export function asFillDoc(doc: StitchDocument, id: string): StitchDocument | null {
  const o = doc.objects.find((x) => x.id === id);
  if (!o || o.text) return null;
  if (o.stitch.type === "fill") return doc;
  const paths = o.paths.map((sp) => {
    const n = sp.nodes;
    if (sp.closed || n.length < 4 || len(sub(n[0].p, n[n.length - 1].p)) > CLOSE_TOL) return sp;
    // the last node on the first: one node, the first's way in from the last
    const last = n[n.length - 1];
    return { ...sp, closed: true, nodes: [{ ...n[0], ...(last.i ? { i: last.i } : {}) }, ...n.slice(1, -1)] };
  });
  if (!paths.some((sp) => sp.closed && sp.nodes.length >= 3)) return null;
  const stitch = { ...defaultStitch("fill"), ...objectDefaults(doc).fill, type: "fill" } as StitchParams;
  const filled: DesignObject = { ...o, paths, stitch };
  return { ...doc, objects: doc.objects.map((x) => (x === o ? filled : x)) };
}

/** m.split.apply: the shape replaced by its satins (one undo step through runCommand). */
export function applySplit(doc: StitchDocument, params: SplitParams): StitchDocument {
  return planSplit(doc, params)?.doc ?? doc;
}

// ---------------------------------------------------------------------------
// Stretches of link left uncovered, and the cut that solves each (01/12)

/** A satin piece's outline: rail 1, then rail 2 backwards. */
/** A polygon's box, grown by m on every side; whether q is in it. */
function boxOf(poly: Vec2[], m: number): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of poly) (x0 = Math.min(x0, p[0])), (y0 = Math.min(y0, p[1])), (x1 = Math.max(x1, p[0])), (y1 = Math.max(y1, p[1]));
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}
const inBox = (b: [number, number, number, number], q: Vec2) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3];
const pieceOutline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...[...o.paths[1].nodes].reverse().map((n) => n.p)];
/**
 * nearOutline along a line of points close together: a point inside the polygon at D from
 * its edges has every point nearer than D inside too; a point outside at D has every point
 * nearer than D - tol out of reach. Those points take its answer without working it out.
 */
/** A piece's outline as a region, with its box grown by 0.05: worked out once per piece (every link before it asks). */
const outlines = new WeakMap<DesignObject, { box: [number, number, number, number]; region: Region }>();
function outlineOf(o: DesignObject): { box: [number, number, number, number]; region: Region } {
  const known = outlines.get(o);
  if (known) return known;
  const poly = pieceOutline(o);
  const made = { box: boxOf(poly, 0.05), region: { outer: poly.map((p) => ({ p })), holes: [] } };
  outlines.set(o, made);
  return made;
}
function nearOutlineAlong(g: Region, tol: number): (q: Vec2) => boolean {
  let last: { q: Vec2; r: number; near: boolean } | null = null;
  // how far q is from the edges, up to R (more than tol, so the answer stays exact): only the
  // edges of the bands within R of its height
  const R = 0.3;
  const near = (q: Vec2): number => {
    const b = bands(g);
    const n = b.rows.length;
    const k0 = Math.max(0, Math.floor((q[1] - R - b.y0) / b.h));
    const k1 = Math.min(n - 1, Math.floor((q[1] + R - b.y0) / b.h));
    let best = Infinity;
    for (let k = k0; k <= k1; k++)
      for (const [a, e] of b.rows[k]) {
        const ex = e[0] - a[0];
        const ey = e[1] - a[1];
        const l2 = ex * ex + ey * ey;
        const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2));
        best = Math.min(best, Math.hypot(q[0] - (a[0] + ex * t), q[1] - (a[1] + ey * t)));
      }
    return Math.min(best, R);
  };
  return (q) => {
    if (last && Math.hypot(q[0] - last.q[0], q[1] - last.q[1]) < last.r) return last.near;
    const inside = insideRegion(g, q);
    const d = near(q);
    last = { q, r: (inside ? d : d - tol) - 1e-6, near: inside || d <= tol };
    return last.near;
  };
}
function nearOutline(poly: Vec2[], q: Vec2, tol: number): boolean {
  if (insideRings([poly], q)) return true;
  // the same sums as with sub/dot/len, written out (no small arrays: it runs for every point of every link)
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const l2 = ex * ex + ey * ey;
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2));
    if (Math.hypot(q[0] - (a[0] + ex * t), q[1] - (a[1] + ey * t)) <= tol) return true;
  }
  return false;
}

/** The last stitch of a satin: its last rung (the first one when sewn backwards). */
function lastRung(o: DesignObject): Line | null {
  if (o.stitch.type !== "satin") return null;
  const a = o.paths[0].nodes;
  const b = o.paths[1].nodes;
  const k = (o.stitch as SatinParams).reverse ? 0 : Math.min(a.length, b.length) - 1;
  return k >= 0 ? [a[k].p, b[k].p] : null;
}

/**
 * The stretches of link left uncovered: outside every piece sewn after the
 * link, and not along the last stitch of the satin sewn just before it (decision
 * of 01/12, (c)). Longer than 0.3 mm each; `k`: the link's place in the order.
 */
export function uncoveredStretches(ordered: DesignObject[]): { k: number; points: Vec2[] }[] {
  const out: { k: number; points: Vec2[] }[] = [];
  const step = 0.05;
  ordered.forEach((link, k) => {
    if (link.stitch.type !== "running") return;
    // each later piece with its box: a point outside the box (grown by the tolerance) is not near it
    const later = ordered
      .slice(k + 1)
      .filter((x) => x.stitch.type === "satin")
      .map((x) => {
        const { box, region } = outlineOf(x);
        return { box, near: nearOutlineAlong(region, 0.05) };
      });
    const before = k > 0 ? lastRung(ordered[k - 1]) : null;
    const alongLast = (q: Vec2) => {
      if (!before) return false;
      const e = sub(before[1], before[0]);
      const l2 = dot(e, e);
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, before[0]), e) / l2));
      return len(sub(q, add(before[0], mul(e, t)))) <= 0.1;
    };
    const pts = link.paths[0].nodes.map((n) => n.p);
    const samples: { q: Vec2; open: boolean }[] = [];
    for (let i = 1; i < pts.length; i++) {
      const n = Math.max(1, Math.ceil(len(sub(pts[i], pts[i - 1])) / step));
      for (let j = 0; j < n; j++) {
        const q = add(pts[i - 1], mul(sub(pts[i], pts[i - 1]), (j + 0.5) / n));
        samples.push({ q, open: !later.some(({ box, near }) => inBox(box, q) && near(q)) && !alongLast(q) });
      }
    }
    for (let i = 0; i < samples.length; ) {
      if (!samples[i].open) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < samples.length && samples[j + 1].open) j++;
      if ((j - i + 1) * step >= 0.3) out.push({ k, points: samples.slice(i, j + 1).map((x) => x.q) });
      i = j + 1;
    }
  });
  return out;
}

/**
 * Where a link stays uncovered, the cut that solves it (decision of 01/12, (a)):
 * a T across the piece the link runs over, from the piece's edge to the cut
 * towards the piece joined at its side, at the height of the joint. Offered only
 * when `solves` finds that with it nothing is left uncovered; else none, only
 * the warning ((b)). The program never adds it by itself.
 */
function offeredCuts(shape: DesignObject, ordered: DesignObject[], cuts: Line[], solves: (cuts: Line[]) => boolean): { proposals: Line[]; uncovered: number } {
  const stretches = uncoveredStretches(ordered);
  const proposals: Line[] = [];
  for (const st of stretches) {
    const tee = teeFor(shape, ordered, st, [...cuts, ...proposals]);
    if (tee && solves([...cuts, ...proposals, tee])) proposals.push(tee);
  }
  return { proposals, uncovered: stretches.length };
}

/** The T across the satin an uncovered stretch runs over, at the height of the joint (null: none). */
function teeFor(shape: DesignObject, ordered: DesignObject[], st: { k: number; points: Vec2[] }, cuts: Line[], place: "joint" | 0 | 1 = "joint"): Line | null {
  const later = ordered.slice(st.k + 1).filter((x) => x.stitch.type === "satin").map(pieceOutline);
  const earlier = ordered.slice(0, st.k).filter((x) => x.stitch.type === "satin");
  const middle = st.points[Math.floor(st.points.length / 2)];
  const over = earlier.find((x) => nearOutline(pieceOutline(x), middle, 0.05));
  if (!over) return null;
  // the joint: the stretch's end nearest a piece sewn after
  const toLater = (q: Vec2) => Math.min(...later.map((poly) => (nearOutline(poly, q, 0) ? 0 : Math.min(...poly.map((v) => len(sub(v, q)))))));
  const [p0, p1] = [st.points[0], st.points[st.points.length - 1]];
  const joint = toLater(p0) < toLater(p1) ? p0 : p1;
  return teeAcross(shape, over, joint, cuts, place);
}

/** A T across `piece` at the joint: from the cut nearest the joint, across the column, to the shape's own outline. */
function teeAcross(shape: DesignObject, piece: DesignObject, joint: Vec2, cuts: Line[], place: "joint" | 0 | 1 = "joint"): Line | null {
  const regions = regionsOf(shape);
  const { counts } = cutKinds(regions, cuts);
  // the base: the counting cut nearest the joint (the cut towards the piece joined at the side)
  let base: Line | null = null;
  let bd = Infinity;
  cuts.forEach((c, k) => {
    if (!counts[k]) return;
    const e = sub(c[1], c[0]);
    const l2 = dot(e, e);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(joint, c[0]), e) / l2));
    const d = len(sub(joint, add(c[0], mul(e, t))));
    if (d < bd) (bd = d), (base = c);
  });
  if (!base || bd > 1.5) return null;
  const c: Line = base;
  const e = sub(c[1], c[0]);
  // at the height of the joint; right at an end of the base on the shape's outline, from there
  // (no sliver of a piece between the T and the corner)
  const tj = dot(sub(joint, c[0]), e) / dot(e, e);
  const L = len(e);
  const onEdge = (q: Vec2) => len(sub(snapToOutline(shape, q), q)) < 1e-6;
  if (place !== "joint" && !onEdge(c[place])) return null;
  const B = place !== "joint" ? c[place] : tj * L < 0.3 && onEdge(c[0]) ? c[0] : (1 - tj) * L < 0.3 && onEdge(c[1]) ? c[1] : add(c[0], mul(e, Math.max(0.02, Math.min(0.98, tj))));
  // the column's direction near B (over a few millimetres), and the way across it into the piece
  const a = piece.paths[0].nodes.map((n) => n.p);
  const b = piece.paths[1].nodes.map((n) => n.p);
  const mids = a.slice(0, Math.min(a.length, b.length)).map((p, i) => midOf(p, b[i])).filter((q, i, arr) => i === 0 || len(sub(q, arr[i - 1])) > 1e-9);
  if (mids.length < 2) return null;
  const mc = cumulative(mids);
  let at = 0;
  let best = Infinity;
  for (let i = 1; i < mids.length; i++) {
    const s2 = sub(mids[i], mids[i - 1]);
    const l2 = dot(s2, s2);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(B, mids[i - 1]), s2) / l2));
    const d = len(sub(B, add(mids[i - 1], mul(s2, t))));
    if (d < best) (best = d), (at = mc[i - 1] + t * (mc[i] - mc[i - 1]));
  }
  const tg = unit(sub(pointAt(mids, mc, at + 2), pointAt(mids, mc, at - 2)));
  if (!tg[0] && !tg[1]) return null;
  const poly = pieceOutline(piece);
  for (const sign of [1, -1]) {
    const n: Vec2 = mul([-tg[1], tg[0]], sign);
    if (!nearOutline(poly, add(B, mul(n, 0.3)), 0)) continue;
    // the far side of the piece along the way across
    let hit = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const q0 = poly[i];
      const ed = sub(poly[(i + 1) % poly.length], q0);
      const den = cross(n, ed);
      if (Math.abs(den) < 1e-12) continue;
      const w = sub(q0, B);
      const sAt = cross(w, ed) / den;
      const u = cross(w, n) / den;
      if (u >= -1e-9 && u <= 1 + 1e-9 && sAt > 0.2) hit = Math.min(hit, sAt);
    }
    if (!Number.isFinite(hit)) continue;
    const E = add(B, mul(n, hit));
    const edge = snapToOutline(shape, E);
    if (len(sub(edge, E)) > 0.02) continue;
    const tee: Line = [tidyPoint(edge), tidyPoint(B)];
    if (cutKinds(regions, [...cuts, tee]).counts[cuts.length]) return tee;
  }
  return null;
}
