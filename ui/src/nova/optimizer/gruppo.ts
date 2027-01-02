// Module r for module m: the «fratello minore» on strada A (contract rev 2221–2222).
// - Strada A limited to the group: its pieces (columns) cut only where they may be (the map reduced: ends, contacts,
//   joints, start and end), at most `passes` visits per column (2), entering and leaving in the middle of a column at
//   those cuts; no sparse satin.
// - A column's free end where the engine really starts (ends) sewing it (rowEnds): at a pointed end the top stitches
//   start inside the rails.
// - `start` and `end` are constraints (the user's E: the route adapts): the route begins at `start` and ends at `end`.
// - The rule of zero: no trim but the last (a spare one only with `spare`, rev 2231), no jump but between parts of
//   the group that do not touch (a jump with the ties, as today, rev 2233), no thread in sight, nothing over the
//   sewing (rev 3025, 3030: along the satin under it neither);
//   trims and jumps never more than `before`'s; the answer given at zero or not (`zero`, rev 2226); on the engine's
//   real plan of the group alone (`fixed` first), within ZERO_TOL. Then never worse than `before`.
// - The answer: the visits (column, from, to), the links before each visit, the objects as «Ottimizza disegno» makes
//   them, and the two measures. visitObjects makes the objects again from visits and links.

import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import { withoutEmptyPassages } from "./passaggiVuoti";
import { optimizeDesignA, routeTrims, CANDIDATES_BASE, ROUNDS_BASE, TRIES_BASE } from "./stradaA";
import { measurePlan } from "./planMeasure";
import { netSide, neverWorse, type NetSide } from "./maiPeggio";
import { drawnLines, noLetterPiece, overMaxOf } from "./doc";
import { limitOf, tooFar } from "../core/trattoScoperto";
import { engineCentres, passageStitch, rails } from "./postman";
import { engineCalls, planWith, type StradaAEngine } from "./stradaAEngine";
import { ZERO_TOL } from "./pezziInteri";
// r's texts as `text` (here `t` is a local name in places, which would hide the import)
import { t as text } from "./texts";
import { derivedName } from "../../lib/objectName"; // NOVAstitch (module m, B14): a name made from an object with no name stays none (rev 2385)

export interface GroupRouteParams {
  /** Where the route must begin (absent: where the group's contour underlay ends, as «Ottimizza disegno»). */
  start?: Vec2;
  /** Where the route must end (the user's E). */
  end?: Vec2;
  /** The judge's reference (the group as made today); absent: `fixed` and the pieces as drawn. */
  before?: DesignObject[];
  /** Objects sewn before the pieces (m: the contour underlay), in front of the route; not in the answer's visits. */
  fixed?: DesignObject[];
  /** Rounds, walks per round, candidates checked on the real plan (absent: stradaA's). */
  rounds?: number;
  tries?: number;
  candidates?: number;
  /** At most this many visits per column (absent: 2). */
  passes?: number;
  /** Over the sewing allowed up to this per piece (mm); absent: the design's thresholds.overMax. */
  overMax?: number;
  /** The columns' real cover (the trifilo of the engine's top stitches) in the model, as optimizeDesignA's realCover. */
  realCover?: boolean;
  /** The map: reduced (true) or full (false); absent: reduced, full, full every BIG_STEP (a big group: the last only). */
  reduced?: boolean;
  /** The full map's mm between nodes along a column (absent: 1; BIG_STEP in the last try). */
  step?: number;
  /** Rev 2224 spare trims between parts of the group apart. Rev 2231 (m's rule, accepted): the brother never takes more
   *  trims than today's, so absent (false) none; true: allowed, as before. */
  spare?: boolean;
  /** `end` set by the user (m's g.end): the needle's last point there within 0.05 mm, with a last passage when the
   *  route's last visit does not end there (f.10). Absent: the route ends at the node nearest `end`. */
  endExact?: boolean;
  /** With `endExact`, board m B200: where to end and from which side the last visit comes are looked for (an E the user set).
   *  «Ottimizza disegno», which tries many ends of its own and keeps the best, does without. */
  aimed?: boolean;
  /** Rev 2229 (m): the objects sewn just before a part of the group (its contour underlay): `part` the id of one of its
   *  columns. They go right before the first visit of that part (`objects` holds them there; `GroupVisit.before`
   *  names them); `fixed` stays the first part's only. */
  partFixed?: { part: string; objects: DesignObject[] }[];
  /** Rev 2227: the reference already measured (groupMeasure of `before`, same overMax): not measured again
   *  (today's route of a tribal took 2 s of the metro). */
  beforeMeasure?: GroupMeasure;
  /** Rev 2226: the answer is always given (`zero` tells whether it keeps to the rule); kept for the callers of before. */
  always?: boolean;
}

/** A visit: column `id` sewn from `from` to `to` (points on its centre, as span), `underlay` as the engine reads it. */
export interface GroupVisit {
  id: string; from: Vec2; to: Vec2; underlay: "own" | "none" | "column";
  /** Rev 2224: a spare trim after this visit (between parts of the group that do not touch). */
  trim?: boolean;
  /** Rev 2233: a jump with the ties after this visit (between parts of the group that do not touch). */
  jump?: boolean;
  /** Rev 2229: the ids of the objects of `partFixed` sewn right before this visit (after its links), as they are. */
  before?: string[];
}

export interface GroupRouteResult {
  /** The visits in the order sewn. */
  visits: GroupVisit[];
  /** links[k]: the passages before visit k, in order, each a line as the route writes it (none: empty). After a visit
   *  the engine starts a passage at its second node (the visit ends on its last row, toward it). */
  links: Vec2[][][];
  /** The route's objects (passages and visits), as «Ottimizza disegno» makes them, without `fixed`. */
  objects: DesignObject[];
  /** The group alone on the real plan, `fixed` first (the net's numbers), its over the sewing in `other`. */
  measure: GroupMeasure;
  /** The reference, the same way (rev 2227: measured when first read, unless given as `beforeMeasure`). */
  readonly before: GroupMeasure;
  /** The rule of zero kept and not worse than `before`. */
  zero: boolean;
  /**
   * Rev 2224 (the human decision-maker): the trims beyond the last, each where a crossing between two columns cannot be hidden
   * under any piece: `from` and `to` in parts of the group that do not touch (groupParts). The rule of zero allows
   * these and no other trim.
   */
  spareTrims: SpareTrim[];
  /** Rev 2233: the jumps with the ties between parts of the group that do not touch (`link: "jump"`, as today's). */
  partJumps: number;
  /** The calculation (ms). */
  ms: number;
}

/** Contract rev 2224 (m): a group with more satin columns than this is big: its maps are the full ones (BIG_STEP). */
export const BIG = 10;
/** Rev 2226: the full map's step (mm) for the big groups (the tribals: 4–5 mm none across, 6 and more worse; 1 mm
 *  short pieces at the columns' ends crossed on the way out). */
export const BIG_STEP = 5;

/** A spare trim: from column `from` (the thread at `a`) to column `to` (at `b`). */
export interface SpareTrim { from: string; to: string; a: Vec2; b: Vec2 }

/** Rev 2224: two columns touch when their outlines come this near (mm, as m's test: 0.1, the puntino of the «i» 2 mm off its stem is a part of its own). */
export const TOUCH = 0.1;
const segSeg = (p: Vec2, q: Vec2, r: Vec2, t: Vec2) => {
  const cr = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (cr(p, q, r) * cr(p, q, t) < 0 && cr(r, t, p) * cr(r, t, q) < 0) return 0;
  const ps = (x: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x[0] - a[0]) * dx + (x[1] - a[1]) * dy) / l)) : 0; return Math.hypot(a[0] + u * dx - x[0], a[1] + u * dy - x[1]); };
  return Math.min(ps(p, r, t), ps(q, r, t), ps(r, p, q), ps(t, p, q));
};
const insidePoly = (q: Vec2, poly: Vec2[]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/**
 * Rev 2224: the parts of a group: its satin columns joined when their outlines (the two rails closed) touch, within
 * TOUCH, one inside the other included. A crossing between two parts lies off every column on its way: no piece can
 * hide it. part.get(id): the part's number.
 */
export function groupParts(columns: readonly DesignObject[]): Map<string, number> {
  const outl = columns.flatMap((o) => { const r = rails(o); return r ? [{ id: o.id, ring: [...r[0], ...[...r[1]].reverse(), r[0][0]] as Vec2[] }] : []; });
  const up = outl.map((_, i) => i), find = (i: number): number => (up[i] === i ? i : (up[i] = find(up[i])));
  // each outline's box, and its sides kept only where they come within TOUCH of the other's box
  const box = (r: Vec2[]) => r.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  const boxes = outl.map((o) => box(o.ring));
  const meets = (x: number[], y: number[]) => x[0] <= y[2] + TOUCH && y[0] <= x[2] + TOUCH && x[1] <= y[3] + TOUCH && y[1] <= x[3] + TOUCH;
  const sides = (r: Vec2[], bb: number[]) => { const out: [Vec2, Vec2][] = []; for (let i = 1; i < r.length; i++) { const sb = box([r[i - 1], r[i]]); if (meets(sb, bb)) out.push([r[i - 1], r[i]]); } return out; };
  const near = (i: number, j: number) => {
    const a = outl[i].ring, b = outl[j].ring;
    if (insidePoly(a[0], b) || insidePoly(b[0], a)) return true;
    const sa = sides(a, boxes[j]), sb = sides(b, boxes[i]);
    for (const [p, q] of sa) { const pb = box([p, q]); for (const [r, t] of sb) if (meets(pb, box([r, t])) && segSeg(p, q, r, t) <= TOUCH) return true; }
    return false;
  };
  for (let i = 0; i < outl.length; i++) for (let j = i + 1; j < outl.length; j++) if (find(i) !== find(j) && meets(boxes[i], boxes[j]) && near(i, j)) up[find(i)] = find(j);
  return new Map(outl.map((o, i) => [o.id, find(i)]));
}
export { routeTrims };

export type GroupMeasure = NetSide & {
  /** All the over the sewing (mm). */
  other: number;
  /** Rev 2226: the pieces over the sewing beyond the limit, each its length (mm), longest first. */
  across: number[];
  /** The over that never counts, though in `sight`: the ties, the last half stitch before them (rev 2965, 2971). */
  overFree: number;
};

/** The group's rule of zero: no trim but the last, no jump, nothing in sight, nothing over the sewing nor over another
 *  colour's fill, no sparse (within ZERO_TOL). */
export const zeroGroup = (n: GroupMeasure, spare = 0, jumps = 0): boolean =>
  n.trims <= 1 + spare && n.jumps <= jumps && n.sight <= ZERO_TOL && (n.fillPieces ?? 0) === 0 && (n.sparse ?? 0) <= ZERO_TOL && n.other <= ZERO_TOL;

/** Rev 2227: a group's objects (`fixed` first) on the real plan, as groupRoute measures them (its `before` and `measure`):
 *  for the caller that has today's route measured once, to give it as `beforeMeasure`. */
export function groupMeasure(doc: StitchDocument, objects: DesignObject[], eng: StradaAEngine, p: Pick<GroupRouteParams, "overMax"> = {}): GroupMeasure {
  return measured(doc, objects, eng, p).measure;
}

function measured(doc: StitchDocument, objs: DesignObject[], eng: StradaAEngine, p: Pick<GroupRouteParams, "overMax">) {
  const limits = { overMax: p.overMax ?? overMaxOf(doc), sewThrough: limitOf(doc), bySeg: true, drawn: drawnLines(doc) };
  const plan = planWith(eng, { ...doc, objects: objs }), m = measurePlan(objs, plan, limits), n = netSide(m);
  const measure: GroupMeasure = { ...n, ...(m.longStretches.length ? { tooLong: Math.max(...m.longStretches.map((s) => s.length)) } : {}), other: n.piecesLen + n.overOk, overFree: m.overFree ?? 0, across: m.pieces.filter((x) => x.length > Math.max(limits.overMax, x.max ?? 0) + 1e-9).map((x) => x.length).sort((x, y) => y - x) };
  return { plan, m, measure };
}

const isVisit = (o: DesignObject): o is DesignObject & { visitOf: string; span: NonNullable<DesignObject["span"]> } => !!o.visitOf && !!o.span;
const isPassage = (o: DesignObject) => /-rp\d+$/.test(o.id) && o.stitch.type === "running";

/**
 * Strada A on the group `ids` of `doc` (its columns; one thread), at most `passes` visits per column. The best route
 * found, at zero or not (`zero`, rev 2226); null only when `ids` are not all in `doc`, or one is a stretch
 * of a column.
 */
export function groupRoute(doc: StitchDocument, ids: readonly string[], eng: StradaAEngine, p: GroupRouteParams = {}): GroupRouteResult | null {
  const t0 = Date.now();
  const pieces = ids.map((id) => doc.objects.find((o) => o.id === id)).filter((o): o is DesignObject => !!o);
  if (!pieces.length || pieces.length !== ids.length) return null;
  // a stretch of a column is no piece: the group is made from its columns (rev 2809)
  if (pieces.some((o) => o.span)) return null;
  const fixed = p.fixed ?? [];
  // the fixed objects stay as they are, sewn first: none of them is a connection to make again (the group's record
  // names the contour underlay among its links)
  const partFixed = (p.partFixed ?? []).filter((x) => x.objects.length);
  const fixedIds = new Set([...fixed, ...partFixed.flatMap((x) => x.objects)].map((o) => o.id));
  const nova = doc.nova ? { ...doc.nova, splitGroups: (doc.nova.splitGroups ?? []).map((g) => ({ ...g, linkIds: g.linkIds.filter((id) => !fixedIds.has(id)) })) } : doc.nova;
  const gd: StitchDocument = { ...doc, objects: [...fixed, ...pieces], nova };
  const passes = p.passes ?? 2;
  let lastPlan: { plan: ReturnType<typeof planWith>; m: ReturnType<typeof measurePlan> } | null = null;
  const measureOf = (objs: DesignObject[]): GroupMeasure => {
    const r = measured(doc, objs, eng, p);
    lastPlan = r;
    return r.measure;
  };
  let before: GroupMeasure | null = p.beforeMeasure ?? null;
  const beforeOf = () => {
    if (before) return before;
    // the plan last read stays the route's
    const kept = lastPlan;
    before = measureOf(p.before ?? [...fixed, ...partFixed.flatMap((x) => x.objects), ...pieces]);
    lastPlan = kept;
    return before;
  };
  // the map reduced first (rev 2222); a route not at zero there, the full map (a node every STEP: the hidden ways
  // between a column's end and a neighbour's middle the reduced map has not), at most `passes` visits all the same
  type Try = { objects: DesignObject[]; measure: GroupMeasure; zero: boolean; key: number[]; spare: SpareTrim[]; jumps: number };
  // rev 2224: the spare trims allowed, between parts of the group that do not touch
  const part = groupParts(pieces.filter((o) => o.stitch.type === "satin"));
  let best: Try | null = null;
  // the stretches the plan leaves in sight, all kinds together (a polish is kept only when this goes down, nothing else up)
  const keyOf = (m: GroupMeasure) => m.trims * 1e6 + m.jumps * 1e4 + m.other * 10 + m.sight;
  // a big group (more than BIG columns, m rev 2224: the tribals) the full maps only
  const satins = pieces.filter((o) => o.stitch.type === "satin").length;
  // rev 2226: the full map with a node every BIG_STEP mm (no piece that short at a column's end: the engine's way out
  // of a visit crossed the piece sewn before) is the big groups' map, and the small groups' third try
  const maps: { reduced: boolean; step?: number }[] = p.reduced !== undefined ? [{ reduced: p.reduced, step: p.step }]
    : satins > BIG ? [{ reduced: false, step: p.step ?? BIG_STEP }, { reduced: false, step: BIG_STEP - 1 }] : [{ reduced: true }, { reduced: false, step: p.step }, { reduced: false, step: BIG_STEP }];
  // board m B200: with an E the user set, where to end and from which side the last visit comes are tried on the real plan
  const endAt: Vec2 | null = (p.endExact && p.end) || null, exact = p.aimed ? endAt : null;
  const goals: Aim[] = exact ? endPlaces(pieces, exact, eng, gd) : [{ goal: p.end, from: p.end, again: 0 }];
  search: for (const { reduced, step } of maps) for (let a = 0, aims = [...goals]; a < aims.length; a++) {
    const { goal, from, again } = aims[a];
    // NOVAstitch (module m, B27–B29, rev 2437): every map until one is at zero, a big group's too; no stop on the time
    // taken (it skipped the second map on a slow computer: the route depended on its speed). The limit is the maps' number
    const r = optimizeDesignA(gd, {
      ...engineCalls(eng), sparse: false, reduced, passes, rowEnds: true, parts: part, ...(step ? { step } : {}),
      start: p.start, end: goal, ...(p.realCover ? { realCover: true } : {}), ...(p.overMax !== undefined ? { over: p.overMax } : {}),
      rounds: p.rounds ?? ROUNDS_BASE, tries: p.tries ?? TRIES_BASE, candidates: p.candidates ?? CANDIDATES_BASE,
    });
    let objects = withPartFixed(r.doc.objects.filter((o) => !fixedIds.has(o.id)), partFixed, part);
    // rev 2233 (the human decision-maker, the «i»): between parts that do not touch a jump with the ties, as today, not a trim
    // (rev 2231: no spare trim unless asked)
    const jumped = p.spare ? { objects, n: 0 } : partJumps(objects, part, limitOf(doc));
    objects = jumped.objects;
    const own = objects, tail = !!exact && isPassage(own[own.length - 1]);
    // the way to E from the needle's last place, not from the column's centre where the route ends
    const ways: LastSide[] = !exact ? ["own"] : tail ? ["own", "asIs", "turned", "otherHalf"] : ["asIs", "turned", "otherHalf"];
    let asIsEnd: Vec2 | null = null, miss: Vec2 | null = null, halved: DesignObject[] | null = null;
    for (const way of ways) {
      const cut = way === "own" ? own : withoutTail(own), sewn = way === "turned" ? lastTurned(cut) : way === "otherHalf" ? halved : cut;
      if (!sewn) break;
      objects = sewn;
      let measure = measureOf([...fixed, ...objects]);
      if (exact && way !== "own") {
        const q = lastNeedle(lastPlan!.plan);
        if (way === "asIs") asIsEnd = q;
        // turned to no effect: the engine begins the column on the side the needle comes from
        else if (way === "turned" && q && asIsEnd && dist(q, asIsEnd) <= SAME_PLACE) halved = fromOtherHalf(cut, lastPlan!.plan, fixed.length);
        if (q && again && measure.trims <= beforeOf().trims && (!miss || dist(q, exact) < Math.hypot(miss[0], miss[1]))) miss = [exact[0] - q[0], exact[1] - q[1]];
      }
      // f.10 (m): an E the user set where the route's last visit does not end (the node nearest it, on the
      // centre; E on the outline): a passage on to E, as today's last link
      const toEnd = endAt ? endPassage(objects, lastPlan!.plan, endAt, doc) : null;
      if (toEnd) {
        (objects = toEnd), (measure = measureOf([...fixed, ...objects]));
        // followed by a passage the column can end a half row before: the passage begins where the needle really is
        const real = exact && fromNeedle(objects, lastPlan!.plan, fixed.length);
        if (real) (objects = real), (measure = measureOf([...fixed, ...objects]));
      }
      // rev 2226: a passage's end at a column's pointed end, the column's first row a little in (or the other way out):
      // the stitch between in sight, the passage ends (starts) on the row instead, when the plan says so
      const tipped = tipJoins(fixed.length, objects, lastPlan!);
      if (tipped) {
        const kept: typeof lastPlan = lastPlan, m2 = measureOf([...fixed, ...tipped]);
        if (keyOf(m2) < keyOf(measure)) (objects = tipped), (measure = m2);
        else lastPlan = kept;
      }
      const per = new Map<string, number>();
      for (const o of objects) if (isVisit(o)) per.set(o.visitOf, (per.get(o.visitOf) ?? 0) + 1);
      const extra = [...per.values()].reduce((x, v) => x + Math.max(0, v - passes), 0);
      const trims = routeTrims(objects.map((o) => (o.link === "jump" ? { ...o, link: "join" as const } : o))), spare = !p.spare ? [] : trims.filter((t) => part.has(t.from) && part.has(t.to) && part.get(t.from) !== part.get(t.to));
      // every trim but the last a spare one; the judge's trims less the spare ones (the reference has none)
      // the reference measured only for a route that keeps the rule (rev 2227: 2 s on a tribal's today)
      // rev 2233: trims and jumps never more than today's
      const notWorse = () => {
        const b = beforeOf();
        // no stretch over the limit first, then the trims (LEGGIMI, rev 2898)
        if (b.tooLong && !measure.tooLong) return true;
        return measure.trims - spare.length <= b.trims && measure.jumps <= b.jumps && neverWorse(b, { ...measure, trims: measure.trims - spare.length }).why !== "worse";
      };
      const nj = jumped.n;
      const ruled = !extra && spare.length === trims.length;
      const zero = ruled && zeroGroup(measure, spare.length, nj) && notWorse();
      // rev 2226, the order of preference: hidden, over the sewing, only last a spare trim
      // (the bare thread in sight before all of them)
      const bare = Math.max(0, measure.sight - measure.other);
      // rev 2233: a jump between parts apart, as a spare trim, after the bare thread; any other jump before it
      // an E the user set stays where it is: a route that ends elsewhere only where there is no other
      const last = exact && lastNeedle(lastPlan!.plan), atEnd = !exact || !last || dist(last, exact) <= AT_END;
      const over = Math.round(measure.across.reduce((x, l) => x + l, 0) * 10);
      // with an E the user set: no piece over the sewing beyond the limit, then the least thread in sight, all of it (LEGGIMI)
      const inSight = exact ? [over, Math.round(measure.sight * 10)] : [Math.round(bare * 10), over];
      const key = [atEnd ? 0 : 1, extra, measure.trims - spare.length, Math.max(0, measure.jumps - nj), ...inSight, spare.length + nj, Math.round(measure.other * 10), zero ? 0 : 1];
      const i = best ? key.findIndex((v, k) => v !== best!.key[k]) : -1;
      if (!best || (i >= 0 && key[i] < best.key[i])) best = { objects, measure, zero, key, spare, jumps: nj };
      const good = zero || (exact && atEnd && ruled && !measure.across.length && !measure.tooLong && measure.trims <= 1 && !measure.jumps && measure.sight <= CLEAN && notWorse());
      if (good && !spare.length) break search;
    }
    // where the rows cross the column aslant the last one ends beside E: aimed again, moved by what it missed
    if (miss && from) {
      const off = Math.hypot(miss[0], miss[1]), next: Vec2 = [from[0] + miss[0], from[1] + miss[1]];
      if (off > SAME_PLACE && off <= NEAR_MISS) aims.push({ goal: next, from: next, again: again - 1 });
    }
  }
  // rev 2226: the answer even when not at zero, with its measures (m takes it when better than today)
  if (!best) return null;
  // board B189: no passage of 0.00 mm, where taking it out moves no point
  const planOf = (objs: DesignObject[]) => planWith(eng, { ...doc, objects: [...fixed, ...objs] });
  const asFound = planOf(best.objects);
  let objects = withoutEmptyPassages(best.objects, asFound, planOf, fixed.length).objects;
  // with an E the user set, the last short passage is what brings the needle there: it stays
  if (exact && objects !== best.objects) {
    const a = lastNeedle(asFound), b = lastNeedle(planOf(objects));
    if (a && b && dist(a, b) > 0.05) objects = best.objects;
  }
  const { visits, links } = readVisits(objects);
  const out = { visits, links, objects, measure: best.measure, zero: best.zero, spareTrims: best.spare, partJumps: best.jumps, ms: Date.now() - t0 };
  return Object.defineProperty(out, "before", { get: beforeOf, enumerable: true }) as GroupRouteResult;
}

/**
 * Rev 2226: the passages that end (start) at a column's end where the engine's first (last) row of the visit is not:
 * the stitch between them in sight on `pm` (the plan of the fixed objects, `nFixed`, then `objects`). Each such passage
 * gets its last (first) point on the row instead. Null: none.
 */
function tipJoins(nFixed: number, objects: DesignObject[], pm: { plan: ReturnType<typeof planWith>; m: ReturnType<typeof measurePlan> }): DesignObject[] | null {
  const { plan, m } = pm;
  const key = (x: number, y: number) => `${x.toFixed(4)},${y.toFixed(4)}`;
  const seen = new Set(m.segments.filter((g) => g.sight).map((g) => key(g.a[0], g.a[1]) + ">" + key(g.b[0], g.b[1])));
  const out = objects.slice();
  let any = false;
  for (let i = 1; i < plan.objects.length; i++) {
    const k0 = plan.objects[i - 1] - nFixed, k1 = plan.objects[i] - nFixed;
    if (k0 < 0 || k1 < 0 || k0 === k1) continue;
    const a: Vec2 = [plan.coords[2 * i - 2], plan.coords[2 * i - 1]], b: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
    if (!seen.has(key(a[0], a[1]) + ">" + key(b[0], b[1]))) continue;
    const o0 = out[k0], o1 = out[k1];
    if (o0 && isPassage(o0) && o1 && isVisit(o1)) {
      const nodes = o0.paths[0].nodes;
      if (nodes.length < 2) continue;
      out[k0] = { ...o0, paths: [{ ...o0.paths[0], nodes: [...nodes.slice(0, -1), { p: b }] }] };
      any = true;
    } else if (o0 && isVisit(o0) && o1 && isPassage(o1)) {
      const nodes = o1.paths[0].nodes;
      if (nodes.length < 2) continue;
      out[k1] = { ...o1, paths: [{ ...o1.paths[0], nodes: [{ p: a }, ...nodes.slice(1)] }] };
      any = true;
    }
  }
  return any ? out : null;
}

/**
 * `objects` with a last passage from the needle's last point on `plan` to `end`, when it is farther than 0.05 mm from
 * it (the caller checks the needle's last point there); null: there already.
 */
function endPassage(objects: DesignObject[], plan: ReturnType<typeof planWith>, end: Vec2, doc: StitchDocument): DesignObject[] | null {
  let i = plan.flags.length - 1;
  while (i >= 0 && plan.flags[i] & FLAG.COMMANDS) i--;
  if (i < 0 || !objects.length) return null;
  const q: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
  if (Math.hypot(q[0] - end[0], q[1] - end[1]) <= 0.05) return null;
  const lastO = objects[objects.length - 1];
  const n = Math.max(0, ...objects.map((o) => Number(/-rp(\d+)$/.exec(o.id)?.[1] ?? 0))) + 1;
  const base = (lastO as { visitOf?: string }).visitOf ?? lastO.id;
  const pass: DesignObject = { ...noLetterPiece(lastO), id: `${base}-rp${n}`, name: derivedName(lastO.name, `${lastO.name} · ${text("r.passage")}`), stitch: passageStitch(doc.objects), paths: [{ closed: false, nodes: [{ p: q }, { p: end }] }], start: undefined, end: undefined, span: undefined, visitOf: undefined, trimAfter: lastO.trimAfter, stopAfter: lastO.stopAfter, forceLock: undefined, ties: "none", lock: undefined, link: lastO.link };
  return [...objects.slice(0, -1), { ...lastO, link: "join", trimAfter: false, stopAfter: false }, pass];
}

/**
 * Rev 2233: `objects` with each cut between parts that do not touch (the visit's link not «join», the columns before
 * and after in different parts of `part`) made a jump with the ties (`link: "jump"`, no trim), as today's route, up to `limit`.
 */
function partJumps(objects: DesignObject[], part: Map<string, number>, limit: number): { objects: DesignObject[]; n: number } {
  let n = 0, col: string | null = null;
  const out = objects.map((o, k) => {
    if (isVisit(o)) col = o.visitOf;
    if (k === objects.length - 1 || o.link === "join" || !col) return o;
    const next = objects.slice(k + 1).find(isVisit);
    if (!next || !part.has(col) || !part.has(next.visitOf) || part.get(col) === part.get(next.visitOf)) return o;
    // over «Cucitura dritta fino a» the thread is cut there too (board B245.4)
    const at = (isVisit(o) ? o.span.to : o.paths[0]?.nodes[o.paths[0].nodes.length - 1]?.p) as Vec2 | undefined, to = (objects[k + 1] === next ? next.span.from : objects[k + 1].paths[0]?.nodes[0]?.p) as Vec2 | undefined;
    if (at && to && tooFar(at, to, limit)) return o;
    n++;
    return { ...o, link: "jump" as const, trimAfter: false, stopAfter: false };
  });
  return { objects: out, n };
}

/**
 * Rev 2229: `objects` (a route) with each part's own objects (`partFixed`) right before the first visit of that part
 * (after the passages to it): a part, the columns of `part` (groupParts) with the same number; a column not in it, its
 * own part.
 */
function withPartFixed(objects: DesignObject[], partFixed: { part: string; objects: DesignObject[] }[], part: Map<string, number>): DesignObject[] {
  if (!partFixed.length) return objects;
  const same = (a: string, b: string) => a === b || (part.has(a) && part.get(a) === part.get(b));
  const out = objects.slice();
  for (const pf of partFixed) {
    const k = out.findIndex((o) => isVisit(o) && same(o.visitOf, pf.part));
    if (k < 0) out.push(...pf.objects);
    else out.splice(k, 0, ...pf.objects);
  }
  return out;
}

/** The visits and the links of a route's objects: each visit, and the passages before it joined in one line. */
export function readVisits(objects: readonly DesignObject[]): Pick<GroupRouteResult, "visits" | "links"> {
  const visits: GroupVisit[] = [], links: Vec2[][][] = [];
  let cur: Vec2[][] = [];
  let pre: string[] = [];
  objects.forEach((o, k) => {
    if (isPassage(o)) { cur.push(o.paths[0].nodes.map((n) => n.p as Vec2)); return; }
    // rev 2229: a part's own objects (partFixed), before the visit
    if (!isVisit(o)) { pre.push(o.id); return; }
    links.push(cur);
    const cut = k < objects.length - 1 && o.link !== "join", jump = cut && o.link === "jump", trim = cut && !jump;
    visits.push({ id: o.visitOf, from: o.span.from as Vec2, to: o.span.to as Vec2, underlay: o.span.underlay, ...(trim ? { trim } : {}), ...(jump ? { jump } : {}), ...(pre.length ? { before: pre } : {}) });
    cur = [];
    pre = [];
  });
  return { visits, links };
}

/**
 * The objects of visits and links, as «Ottimizza disegno» writes them: before visit k its link as a passage (plain
 * straight stitch, the design's), then the column's copy with `span` and `visitOf`; the user's trim, stop and forced
 * tie only on a column's last visit; all joined.
 */
export function visitObjects(doc: StitchDocument, visits: readonly GroupVisit[], links: readonly (readonly Vec2[][])[]): DesignObject[] {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const lastOf = new Map(visits.map((v, k) => [v.id, k]));
  const out: DesignObject[] = [];
  const stitch = passageStitch(doc.objects);
  let np = 0;
  visits.forEach((v, k) => {
    const o = byId.get(v.id);
    if (!o) return;
    // the passages as the route wrote them (copied from the column sewn before, else this one)
    const like = (k > 0 ? byId.get(visits[k - 1].id) : undefined) ?? o;
    for (const l of links[k] ?? []) {
      if (!l.length) continue;
      out.push({ ...noLetterPiece(like), id: `${like.id}-rp${++np}`, name: derivedName(like.name, `${like.name} · ${text("r.passage")}`), stitch, paths: [{ closed: false, nodes: l.map((p) => ({ p })) }], start: undefined, end: undefined, span: undefined, visitOf: undefined, trimAfter: false, stopAfter: false, forceLock: undefined, ties: "none", lock: undefined, link: "join" });
    }
    for (const id of v.before ?? []) { const x = byId.get(id); if (x) out.push(x); }
    const last = lastOf.get(v.id) === k;
    out.push({ ...o, id: `${o.id}-v${k + 1}`, span: { from: v.from, to: v.to, underlay: v.underlay }, visitOf: o.id, start: undefined, end: undefined, link: "join", ...(last ? {} : { trimAfter: false, stopAfter: false, forceLock: undefined }), ...(v.trim ? { link: undefined, trimAfter: true } : {}), ...(v.jump ? { link: "jump" as const, trimAfter: false } : {}) });
  });
  if (out.length) out[out.length - 1] = { ...out[out.length - 1], link: undefined };
  return out;
}

// ---- an E the user set (board m B200) ----

/** A place for the route to end: `from` what a missed aim is moved from (the column's centre), `again` how many times more. */
type Aim = { goal: Vec2 | undefined; from: Vec2 | undefined; again: number };
/** The last visit: the route's own with its way on; as it is; its rails turned; entered from the column's other half. */
type LastSide = "own" | "asIs" | "turned" | "otherHalf";
/** E is on a column within this (mm) of its outline. */
const ON_COLUMN = 0.5;
/** Two places nearer than this (mm) are one end for the search. */
const SAME_PLACE = 0.3;
/** Less thread in sight than this (mm): nothing better is looked for. */
const CLEAN = 0.1;
/** A last stitch farther than this (mm) from E ends on the column's other side: no aim to correct. */
const NEAR_MISS = 3;
/** How many times an aim is corrected. */
const AIMS = 2;
/** The needle is at E within this (mm): the engine sews no stitch of 0.1 or less (assemble.rs, DUPLICATE_STITCH). */
const AT_END = 0.11;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The point of `a`–`b` nearest `q`, and how far it is. */
function nearestOn(q: Vec2, a: Vec2, b: Vec2): { at: Vec2; d: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const u = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0, at: Vec2 = [a[0] + u * dx, a[1] + u * dy];
  return { at, d: dist(at, q) };
}

/**
 * Where the route may end for the E `end`: E itself (the search ends on the column nearest it), then every other column E
 * lies on, at the place of its centre line nearest E, and a column's end where E is on (or by) its testata.
 */
function endPlaces(pieces: readonly DesignObject[], end: Vec2, eng: StradaAEngine, doc: StitchDocument): Aim[] {
  const found: { at: Vec2; d: number }[] = [], json = JSON.stringify(doc);
  const centre = engineCalls(eng).centreOf;
  if (!centre) return [{ goal: end, from: end, again: AIMS }];
  const centreOf = engineCentres((id) => centre(json, id));
  for (const o of pieces) {
    const r = rails(o), c = r && centreOf(o);
    if (!r || !c || c.length < 2) continue;
    const ring = [...r[0], ...[...r[1]].reverse(), r[0][0]] as Vec2[];
    if (!ring.some((q, i) => i > 0 && nearestOn(end, ring[i - 1], q).d <= ON_COLUMN)) continue;
    let near = { at: c[0], d: Infinity };
    for (let i = 1; i < c.length; i++) {
      const x = nearestOn(end, c[i - 1], c[i]);
      if (x.d < near.d) near = x;
    }
    found.push(near);
    const last = (l: readonly Vec2[]) => l[l.length - 1];
    for (const [a, b, at] of [[r[0][0], r[1][0], c[0]], [last(r[0]), last(r[1]), last(c)]] as [Vec2, Vec2, Vec2][])
      if (nearestOn(end, a, b).d <= overMaxOf(doc)) found.push({ at, d: dist(at, end) });
  }
  const places: Vec2[] = [];
  for (const { at } of found.sort((a, b) => a.d - b.d)) if (!places.some((q) => dist(at, q) <= SAME_PLACE)) places.push(at);
  const [first, ...others] = places;
  return [{ goal: end, from: first ?? end, again: AIMS }, ...others.map((q) => ({ goal: q, from: q, again: AIMS }))];
}

/** The last place the needle sews at, the ties apart. */
function lastNeedle(plan: ReturnType<typeof planWith>): Vec2 | null {
  for (let i = plan.flags.length - 1; i >= 0; i--) if (!(plan.flags[i] & (FLAG.COMMANDS | FLAG.TIE))) return [plan.coords[2 * i], plan.coords[2 * i + 1]];
  return null;
}

/** `objects` without the passages after the last visit; what follows the route (trim, stop, ties) stays on the visit. */
function withoutTail(objects: DesignObject[]): DesignObject[] {
  let n = objects.length;
  while (n > 0 && isPassage(objects[n - 1])) n--;
  if (!n || n === objects.length) return objects;
  const { trimAfter, stopAfter, ties } = objects[objects.length - 1], { link: _l, ...last } = objects[n - 1];
  void _l;
  return [...objects.slice(0, n - 1), { ...last, trimAfter, stopAfter, ties }];
}

/** `objects` with the last visit's rails turned: the same rows, from the other side; null: not a column. */
function lastTurned(objects: DesignObject[]): DesignObject[] | null {
  const k = objects.length - 1, o = objects[k];
  return o?.stitch.type === "satin" ? [...objects.slice(0, k), { ...o, stitch: { ...o.stitch, swapRails: !o.stitch.swapRails } }] : null;
}

/** `objects` with the passage before the last visit ending on the other half of its column; null: no passage there. */
function fromOtherHalf(objects: DesignObject[], plan: ReturnType<typeof planWith>, before: number): DesignObject[] | null {
  const k = objects.length - 1, pass = objects[k - 1];
  if (k < 1 || !isPassage(pass)) return null;
  let i = 0;
  while (i < plan.objects.length && (plan.objects[i] !== before + k || plan.flags[i] & FLAG.COMMANDS)) i++;
  if (i >= plan.objects.length) return null;
  const nodes = pass.paths[0].nodes, c = nodes[nodes.length - 1].p as Vec2;
  const far: Vec2 = [c[0] - (plan.coords[2 * i] - c[0]) / 2, c[1] - (plan.coords[2 * i + 1] - c[1]) / 2];
  const moved: DesignObject = { ...pass, paths: [{ ...pass.paths[0], nodes: [...nodes.slice(0, -1), { ...nodes[nodes.length - 1], p: far }] }, ...pass.paths.slice(1)] };
  return [...objects.slice(0, k - 1), moved, objects[k]];
}

/** `objects` with the last passage beginning at the needle's last place before it; null: it does already. */
function fromNeedle(objects: DesignObject[], plan: ReturnType<typeof planWith>, before: number): DesignObject[] | null {
  const k = objects.length - 1, pass = objects[k], nodes = pass.paths[0].nodes;
  let i = plan.objects.length - 1;
  while (i >= 0 && (plan.objects[i] >= before + k || plan.flags[i] & FLAG.COMMANDS)) i--;
  if (i < 0) return null;
  const q: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
  if (dist(q, nodes[0].p as Vec2) <= 0.05) return null;
  return [...objects.slice(0, k), { ...pass, paths: [{ ...pass.paths[0], nodes: [{ ...nodes[0], p: q }, ...nodes.slice(1)] }] }];
}
