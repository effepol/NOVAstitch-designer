// Module m — the satin's corners: Normale, Mitred, Capped (0.3, the human decision-maker's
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
//   Overlap  no cut (the human decision-maker, 03/12): each arm goes on to the corner's outer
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

// ---- angoli come campo (contract rev 2205) ------------------------------------------------------------
//
// The field is the source: SatinParams.cornerStyle (all the corners) and Node.corner (one corner, where it
// differs; "free": its lines are the user's own). It sits on the satin, or on the group's source. The
// lines are generated from it when a type is chosen; they are never made again by themselves. Reading:
//   - a corner whose field is a type and whose lines are that type's: that type;
//   - a field that does not match the lines (or no lines at all): the lines win, the corner is "free";
//   - no field (a file from before): recognised from the lines; lines near it that are no type's: "free";
//     no line near it at all: no type (null).
// The field is written only by the corner commands (the first change of the satin): opening writes nothing.

export type CornerKind = CornerStyle | "free";

/** One sharp corner of the satin (or group) with its type. */
export interface CornerType {
  /** Its place in the list: the order of the source's nodes. */
  index: number;
  ring: Vec2[];
  c: Corner;
  /** The source's node the corner sits on (its Node.corner). */
  node: { path: number; node: number } | null;
  /** What the field says (Node.corner, else the satin's cornerStyle); undefined: no field. */
  field: CornerKind | undefined;
  /** The type its lines have, null: none. */
  lines: CornerStyle | null;
  /** The type it has: field and lines together (see above). */
  kind: CornerKind | null;
}

/** The object holding the field: the group's source, or the satin. */
function fieldHolder(doc: StitchDocument, id: string): DesignObject | null {
  const g = splitGroupOf(doc, id);
  if (g) return g.source;
  const o = doc.objects.find((x) => x.id === id);
  return o && isSatin(o) ? o : null;
}

/** The lines the satin (or its group) has now. */
function currentLines(doc: StitchDocument, id: string): { cuts: Line[]; rungs: Line[]; laps: Line[] } {
  const g = splitGroupOf(doc, id);
  if (g) return { cuts: g.cuts, rungs: g.rungs, laps: g.laps ?? [] };
  const o = doc.objects.find((x) => x.id === id);
  return { cuts: [], rungs: o && isSatin(o) ? ((o.stitch.guides ?? []) as Line[]) : [], laps: [] };
}

/** The source's node nearest the corner's inner vertex. */
function nodeOf(o: DesignObject, c: Corner): { path: number; node: number } | null {
  let best: { path: number; node: number } | null = null;
  let bestD = Infinity;
  o.paths.forEach((sp, i) =>
    sp.nodes.forEach((n, j) => {
      const d = len(sub(n.p, c.inner));
      if (d < bestD) (bestD = d), (best = { path: i, node: j });
    }),
  );
  return best;
}

/** Whether a line belongs near the corner (its middle within ¾ of the corner's depth of the corner's middle). */
const nearCorner = (c: Corner, l: Line) => len(sub(lerp(l[0], l[1], 0.5), lerp(c.inner, c.outer, 0.5))) < 0.75 * len(sub(c.outer, c.inner)) + 1e-9;

const hasLine = (ls: Line[], l: Line) => ls.some((x) => sameLine(x, l));
/** The type whose lines the corner has, if any. */
function linesStyle(ring: Vec2[], c: Corner, now: { cuts: Line[]; rungs: Line[]; laps: Line[] }): CornerStyle | null {
  for (const style of ["overlap", "mitred", "capped", "normal"] as const) {
    const m = cornerLines(ring, c, style);
    if (m.cuts.every((l) => hasLine(now.cuts, l)) && m.rungs.every((l) => hasLine(now.rungs, l)) && m.laps.every((l) => hasLine(now.laps, l))) return style;
  }
  return null;
}

// NOVAstitch (module m, B65): the corners and their types depend only on the holder (the satin, or the group's source)
// and on the lines; not on the pieces, nor on the other objects. The buttons and the preview asked for them at every
// change of the design (2.45 s and 0.8 s after a line of a tribal changed, the same corners each time): kept by what
// they depend on, so a design where only the pieces changed (the brother's route) gives them again at once.
const cornerMemory = new Map<string, CornerType[]>();
let cornersMade = 0;
/** How many times the corners were worked out (for the tests). */
export const cornerTypesMade = () => cornersMade;
/** Forget the corners kept (for the tests). */
export function clearCornerMemory(): void {
  cornerMemory.clear();
  lastByHolder = new WeakMap();
}
let lastByHolder = new WeakMap<DesignObject, { group: boolean; cuts: Line[]; rungs: Line[]; laps: Line[]; stitch: unknown; made: CornerType[] }>();

/** The satin's (or group's) sharp corners with their types, in the order of the source's nodes (kept: do not change them). */
export function cornerTypes(doc: StitchDocument, id: string): CornerType[] {
  const holder = fieldHolder(doc, id);
  if (!holder) return [];
  const now = currentLines(doc, id);
  const group = !!splitGroupOf(doc, id);
  // the same objects as the last time: no key to make
  const last = lastByHolder.get(holder);
  if (last && last.group === group && last.laps.length === now.laps.length && last.laps.every((l, i) => l === now.laps[i]) && (group ? last.cuts === now.cuts && last.rungs === now.rungs : last.stitch === holder.stitch)) return last.made;
  const key = JSON.stringify([group, holder.paths, holder.stitch, now]);
  const remember = (made: CornerType[]) => (lastByHolder.set(holder, { group, cuts: now.cuts, rungs: now.rungs, laps: now.laps, stitch: holder.stitch, made }), made);
  const kept = cornerMemory.get(key);
  if (kept) {
    // the most recent last
    cornerMemory.delete(key);
    cornerMemory.set(key, kept);
    return remember(kept);
  }
  const made = workCornerTypes(doc, id, holder, now);
  cornersMade++;
  cornerMemory.set(key, made);
  if (cornerMemory.size > 16) cornerMemory.delete(cornerMemory.keys().next().value!);
  return remember(made);
}

function workCornerTypes(doc: StitchDocument, id: string, holder: DesignObject, now: { cuts: Line[]; rungs: Line[]; laps: Line[] }): CornerType[] {
  const rings = cornerRings(doc, id);
  const all = [...now.cuts, ...now.rungs, ...now.laps];
  const base = isSatin(holder) ? (holder.stitch as SatinParams).cornerStyle : undefined;
  const bare = !all.length && !splitGroupOf(doc, id);
  const list = cornersIn(rings).map(({ ring, c }) => {
    const node = nodeOf(holder, c);
    const own = node ? holder.paths[node.path]?.nodes[node.node]?.corner : undefined;
    const field: CornerKind | undefined = own ?? base;
    const lines = linesStyle(ring, c, now);
    let kind: CornerKind | null;
    if (field === "free") kind = "free";
    else if (field) kind = lines === field || (bare && field === "normal") ? field : "free";
    // no line at all on a satin alone: the corner is sewn exactly as Normale (rev 2270), so it is Normale
    else kind = lines ?? (all.some((l) => nearCorner(c, l)) ? "free" : bare ? "normal" : null);
    return { index: 0, ring, c, node, field, lines, kind };
  });
  list.sort((a, b) => (a.node && b.node ? a.node.path - b.node.path || a.node.node - b.node.node : 0));
  list.forEach((x, i) => (x.index = i));
  return list;
}

/** The lines generated by the corners' types (not "free"): they cannot be dragged. */
export function generatedLines(doc: StitchDocument, id: string): Line[] {
  const now = currentLines(doc, id);
  const all = [...now.cuts, ...now.rungs, ...now.laps];
  const out: Line[] = [];
  for (const t of cornerTypes(doc, id)) {
    if (!t.kind || t.kind === "free") continue;
    const m = cornerLines(t.ring, t.c, t.kind);
    for (const l of [...m.cuts, ...m.rungs, ...m.laps]) {
      const have = all.find((x) => sameLine(x, l));
      if (have && !out.includes(have)) out.push(have);
    }
  }
  return out;
}

/** The field written on the holder for the corners' new kinds (cornerStyle where all have one, Node.corner where they differ). */
function withField(o: DesignObject, types: CornerType[], kinds: (CornerKind | null)[]): DesignObject {
  const styled = kinds.filter((k): k is CornerStyle => !!k && k !== "free");
  const satin = isSatin(o);
  const old = satin ? (o.stitch as SatinParams).cornerStyle : undefined;
  // the satin's style: kept, or the commonest of the corners' when every corner has a type
  let base: CornerStyle | undefined = old;
  if (satin && kinds.every((k) => !!k) && styled.length) {
    const count = new Map<CornerStyle, number>();
    for (const k of styled) count.set(k, (count.get(k) ?? 0) + 1);
    base = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }
  const paths = o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n })) }));
  types.forEach((t, i) => {
    if (!t.node) return;
    const n = paths[t.node.path].nodes[t.node.node];
    const k = kinds[i];
    if (k === "free" || (k && k !== base)) n.corner = k;
    else if (!k && base) n.corner = "free";
    else delete n.corner;
  });
  const stitch = satin && base ? ({ ...o.stitch, cornerStyle: base } as StitchParams) : o.stitch;
  return { ...o, paths, stitch };
}

/** The settings the pieces get: the satin's, without its guides and its corner field. */
function pieceSettings(o: DesignObject): SatinParams {
  const { guides: _g, type: _t, cornerStyle: _c, ...settings } = o.stitch as StitchParams & SatinParams & { type: string };
  void _g;
  void _t;
  void _c;
  return settings as SatinParams;
}

/** The new lines for a type on the corners chosen: theirs replaced, all the others (and those by hand) kept. */
export function cornerPlan(doc: StitchDocument, p: { id: string; style: CornerStyle; corner?: number }): { cuts: Line[]; rungs: Line[]; laps: Line[]; kinds: (CornerKind | null)[]; types: CornerType[] } | null {
  const types = cornerTypes(doc, p.id);
  const targets = types.filter((t) => (p.corner === undefined ? t.kind !== "free" : t.index === p.corner));
  if (!targets.length) return null;
  const now = currentLines(doc, p.id);
  // the chosen corners' lines go: those of the type they have, and (a corner taken back from "free") all near it
  const goes = (l: Line) =>
    targets.some((t) => {
      if (t.kind === "free") return nearCorner(t.c, l);
      if (!t.lines) return false;
      const m = cornerLines(t.ring, t.c, t.lines);
      return [...m.cuts, ...m.rungs, ...m.laps].some((x) => sameLine(x, l));
    });
  // the other corners that are Normale without their lines (a satin with none, rev 2270): their lines made too, so
  // they are sewn as before and not by the new lines of the corner chosen
  const bareNormal = types.filter((t) => !targets.includes(t) && t.kind === "normal" && !t.lines);
  const made = [...targets.map((t) => cornerLines(t.ring, t.c, p.style)), ...bareNormal.map((t) => cornerLines(t.ring, t.c, "normal"))];
  return {
    cuts: [...now.cuts.filter((l) => !goes(l)), ...made.flatMap((m) => m.cuts)],
    rungs: [...now.rungs.filter((l) => !goes(l)), ...made.flatMap((m) => m.rungs)],
    laps: [...now.laps.filter((l) => !goes(l)), ...made.flatMap((m) => m.laps)],
    kinds: types.map((t) => (targets.includes(t) ? p.style : t.kind)),
    types,
  };
}

/** The group's record with its source carrying the field. */
const withGroupSource = (doc: StitchDocument, groupId: string, source: DesignObject): StitchDocument => ({
  ...doc,
  nova: { ...doc.nova!, splitGroups: (doc.nova?.splitGroups ?? []).map((g) => (g.id === groupId ? { ...g, source } : g)) },
});

/**
 * m.corners.apply: a type on the corner chosen (`corner`, its index) or, with none, on every corner that is
 * not "free". The field is written; the lines of the corners chosen are made from it. One undo step.
 */
export function applyCorners(doc: StitchDocument, p: { id: string; style: CornerStyle; corner?: number }): StitchDocument {
  const plan = cornerPlan(doc, p);
  const holder = fieldHolder(doc, p.id);
  if (!plan || !holder) return doc;
  const source = withField(holder, plan.types, plan.kinds);
  const g = splitGroupOf(doc, p.id);
  if (g) return editGroup(withGroupSource(doc, g.id, source), { group: g.id, cuts: plan.cuts, rungs: plan.rungs, laps: plan.laps });
  const ring = plan.types[0].ring;
  // no cut and no lap: the satin stays one, its lines as guides
  if (!plan.cuts.length && !plan.laps.length) {
    const stitch = { ...source.stitch, guides: plan.rungs } as StitchParams;
    return { ...doc, objects: doc.objects.map((x) => (x.id === holder.id ? { ...source, stitch } : x)) };
  }
  // a group: the satin's own guides as direction lines, cut to its outline
  const rungs = plan.rungs.map((l) => (hasLine(((holder.stitch as SatinParams).guides ?? []) as Line[], l) ? clipToRing(ring, l) : l)).filter((l): l is Line => !!l);
  const { guides: _g, ...rest } = source.stitch as StitchParams & SatinParams;
  void _g;
  const withSatin = { ...doc, objects: doc.objects.map((x) => (x.id === holder.id ? { ...source, stitch: rest as StitchParams } : x)) };
  const made = planSplit(withSatin, { id: holder.id, cuts: plan.cuts, directions: rungs, laps: plan.laps, stitch: pieceSettings(holder) });
  // a piece that would be no column: nothing changes
  return made && !made.blocked.length ? made.doc : doc;
}

/** m.corners.free («Rendi modificabile»): the corner chosen (or every corner with a type) "free"; its lines stay, ordinary. */
export function makeFree(doc: StitchDocument, p: { id: string; corner?: number }): StitchDocument {
  const types = cornerTypes(doc, p.id);
  const holder = fieldHolder(doc, p.id);
  const targets = types.filter((t) => (p.corner === undefined ? t.kind && t.kind !== "free" : t.index === p.corner));
  if (!holder || !targets.length) return doc;
  const kinds = types.map((t) => (targets.includes(t) ? "free" : t.kind));
  const source = withField(holder, types, kinds);
  const g = splitGroupOf(doc, p.id);
  if (g) return withGroupSource(doc, g.id, source);
  return { ...doc, objects: doc.objects.map((x) => (x.id === holder.id ? source : x)) };
}

/** The type the satin's corners have now (for the buttons), null when none, mixed or "free". */
export function cornerStyleOf(doc: StitchDocument, id: string): CornerStyle | null {
  const kinds = cornerTypes(doc, id).map((t) => t.kind);
  const k = kinds[0];
  return k && k !== "free" && kinds.every((x) => x === k) ? k : null;
}
