// Module r for module m: the «fratello minore» on strada A (contract rev 2221–2222).
// - Strada A limited to the group: its pieces (columns) cut only where they may be (the map reduced: ends, contacts,
//   joints, start and end), at most `passes` visits per column (2), entering and leaving in the middle of a column at
//   those cuts; no sparse satin.
// - A column's free end where the engine really starts (ends) sewing it (rowEnds): at a pointed end the top stitches
//   start inside the rails.
// - `start` and `end` are constraints (the user's E: the route adapts): the route begins at `start` and ends at `end`.
// - The rule of zero, hard: a route with a trim (but the last), a jump, thread in sight or over the sewing (but along
//   the satin under it, strada P: nelVerso.ts) is no answer;
//   on the engine's real plan of the group alone (`fixed` first), within ZERO_TOL. Then never worse than `before`.
// - The answer: the visits (column, from, to), the links before each visit, the objects as «Ottimizza disegno» makes
//   them, and the two measures. visitObjects makes the objects again from visits and links.

import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { optimizeDesignA, CANDIDATES_BASE, ROUNDS_BASE, TRIES_BASE } from "./stradaA";
import { measurePlan } from "./planMeasure";
import { netSide, neverWorse, type NetSide } from "./maiPeggio";
import { machineOf, overMaxOf } from "./doc";
import { passageStitch, type EngineCentre } from "./postman";
import { planWith, type StradaAEngine } from "./stradaAEngine";
import { ZERO_TOL } from "./pezziInteri";
import { ALONG, overAlong, type AlongRule, type OverAlong } from "./nelVerso";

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
  /** Strada P (rev 2222): over the sewing allowed only along the satin under it (absent: ALONG, ±20°, 5 mm a passage);
   *  null: no over at all, as pezziInteri. */
  along?: AlongRule | null;
  /** The columns' real cover (the trifilo of the engine's top stitches) in the model, as optimizeDesignA's realCover. */
  realCover?: boolean;
  /** The map: reduced (true) or full (false); absent: reduced first, then full (a big group: full only). */
  reduced?: boolean;
  /** Answer even when the route does not keep to the rule of zero or is worse (`zero` false): for the bench and the
   *  diagnosis. Absent: null then. */
  always?: boolean;
}

/** A visit: column `id` sewn from `from` to `to` (points on its centre, as span), `underlay` as the engine reads it. */
export interface GroupVisit { id: string; from: Vec2; to: Vec2; underlay: "own" | "none" | "column" }

export interface GroupRouteResult {
  /** The visits in the order sewn. */
  visits: GroupVisit[];
  /** links[k]: the passages before visit k, in order, each a line as the route writes it (none: empty). After a visit
   *  the engine starts a passage at its second node (the visit ends on its last row, toward it). */
  links: Vec2[][][];
  /** The route's objects (passages and visits), as «Ottimizza disegno» makes them, without `fixed`. */
  objects: DesignObject[];
  /** The group alone on the real plan, `fixed` first (the net's numbers), its over split along / other (strada P). */
  measure: GroupMeasure;
  /** The reference, the same way. */
  before: GroupMeasure;
  /** The rule of zero kept and not worse than `before` (always true without `always`). */
  zero: boolean;
  /** The calculation (ms). */
  ms: number;
}

/** Contract rev 2224 (m): a group with more satin columns than this is big (5 s, not 1 s). */
export const BIG = 10;

export type GroupMeasure = NetSide & OverAlong;

/** The rule of zero with strada P (m's tests, rev 2222): no trim but the last, no jump, nothing in sight but the over
 *  along (planMeasure's sight holds the over), nothing over
 *  another colour's fill, no sparse, and over the sewing only along (the rest within ZERO_TOL). */
export const zeroAlong = (n: GroupMeasure): boolean =>
  n.trims <= 1 && n.jumps === 0 && n.sight - n.overAlong <= ZERO_TOL && (n.fillPieces ?? 0) === 0 && (n.sparse ?? 0) <= ZERO_TOL && n.other <= ZERO_TOL;
/** The net's numbers for never-worse with P: the over along taken out of the over and of the sight (planMeasure counts
 *  the over in sight too); the rest as overOk, no piece beyond the limit. */
const judged = (n: GroupMeasure): NetSide => ({ ...n, sight: Math.max(0, n.sight - n.overAlong), pieces: 0, piecesLen: 0, overOk: n.other });

const isVisit = (o: DesignObject): o is DesignObject & { visitOf: string; span: NonNullable<DesignObject["span"]> } => !!o.visitOf && !!o.span;
const isPassage = (o: DesignObject) => /-rp\d+$/.test(o.id) && o.stitch.type === "running";

/**
 * Strada A on the group `ids` of `doc` (its columns; one thread), at most `passes` visits per column. Null when no
 * candidate keeps to the rule of zero and is not worse than `before`.
 */
export function groupRoute(doc: StitchDocument, ids: readonly string[], eng: StradaAEngine, p: GroupRouteParams = {}): GroupRouteResult | null {
  const t0 = Date.now();
  const pieces = ids.map((id) => doc.objects.find((o) => o.id === id)).filter((o): o is DesignObject => !!o);
  if (!pieces.length || pieces.length !== ids.length) return null;
  const fixed = p.fixed ?? [];
  // the fixed objects stay as they are, sewn first: none of them is a connection to make again (the group's record
  // names the contour underlay among its links)
  const fixedIds = new Set(fixed.map((o) => o.id));
  const nova = doc.nova ? { ...doc.nova, splitGroups: (doc.nova.splitGroups ?? []).map((g) => ({ ...g, linkIds: g.linkIds.filter((id) => !fixedIds.has(id)) })) } : doc.nova;
  const gd: StitchDocument = { ...doc, objects: [...fixed, ...pieces], nova };
  const centreOf = typeof eng.satinCentre === "function"
    ? (docJson: string, id: string) => { const r = eng.satinCentre!(docJson, id); return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre); }
    : undefined;
  const planOf = (d: StitchDocument) => planWith(eng, d);
  const rule = p.along === undefined ? ALONG : p.along;
  const passes = p.passes ?? 2;
  const limits = { overMax: p.overMax ?? overMaxOf(doc), sewThrough: machineOf(doc).sewThrough };
  const measureOf = (objs: DesignObject[]): GroupMeasure => {
    const plan = planWith(eng, { ...doc, objects: objs }), m = measurePlan(objs, plan, limits), n = netSide(m);
    return { ...n, ...(rule ? overAlong(objs, plan, m, n, rule) : { overAlong: 0, overAlongPieces: 0, other: n.piecesLen + n.overOk + (n.pieces ? 1 : 0) }) };
  };
  let before: GroupMeasure | null = null;
  const beforeOf = () => (before ??= measureOf(p.before ?? [...fixed, ...pieces]));
  // the map reduced first (rev 2222); a route not at zero there, the full map (a node every STEP: the hidden ways
  // between a column's end and a neighbour's middle the reduced map has not), at most `passes` visits all the same
  type Try = { objects: DesignObject[]; measure: GroupMeasure; zero: boolean; key: number[] };
  let best: Try | null = null;
  // a big group (more than BIG columns, m rev 2224: the tribals) the full map only, within the time for big groups
  const satins = pieces.filter((o) => o.stitch.type === "satin").length;
  const maps = p.reduced !== undefined ? [p.reduced] : satins > BIG ? [false] : [true, false];
  for (const reduced of maps) {
    const r = optimizeDesignA(gd, {
      centreOf, planOf, sparse: false, reduced, passes, rowEnds: true,
      start: p.start, end: p.end, ...(rule ? { along: rule } : {}), ...(p.realCover ? { realCover: true } : {}), ...(p.overMax !== undefined ? { over: p.overMax } : {}),
      rounds: p.rounds ?? ROUNDS_BASE, tries: p.tries ?? TRIES_BASE, candidates: p.candidates ?? CANDIDATES_BASE,
    });
    const objects = r.doc.objects.filter((o) => !fixedIds.has(o.id));
    const measure = measureOf([...fixed, ...objects]);
    const per = new Map<string, number>();
    for (const o of objects) if (isVisit(o)) per.set(o.visitOf, (per.get(o.visitOf) ?? 0) + 1);
    const extra = [...per.values()].reduce((x, v) => x + Math.max(0, v - passes), 0);
    const zero = !extra && zeroAlong(measure) && neverWorse(judged(beforeOf()), judged(measure)).why !== "worse";
    const key = [zero ? 0 : 1, extra, measure.trims, measure.jumps, Math.round(measure.other * 10), Math.round(Math.max(0, measure.sight - measure.overAlong) * 10)];
    const i = best ? key.findIndex((v, k) => v !== best!.key[k]) : -1;
    if (!best || (i >= 0 && key[i] < best.key[i])) best = { objects, measure, zero, key };
    if (zero) break;
  }
  if (!best || (!best.zero && !p.always)) return null;
  const { visits, links } = readVisits(best.objects);
  return { visits, links, objects: best.objects, measure: best.measure, before: beforeOf(), zero: best.zero, ms: Date.now() - t0 };
}

/** The visits and the links of a route's objects: each visit, and the passages before it joined in one line. */
export function readVisits(objects: readonly DesignObject[]): Pick<GroupRouteResult, "visits" | "links"> {
  const visits: GroupVisit[] = [], links: Vec2[][][] = [];
  let cur: Vec2[][] = [];
  for (const o of objects) {
    if (isPassage(o)) { cur.push(o.paths[0].nodes.map((n) => n.p as Vec2)); continue; }
    if (!isVisit(o)) continue;
    links.push(cur);
    visits.push({ id: o.visitOf, from: o.span.from as Vec2, to: o.span.to as Vec2, underlay: o.span.underlay });
    cur = [];
  }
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
      out.push({ ...like, id: `${like.id}-rp${++np}`, name: `${like.name} · passaggio`, stitch, paths: [{ closed: false, nodes: l.map((p) => ({ p })) }], start: undefined, end: undefined, span: undefined, visitOf: undefined, trimAfter: false, stopAfter: false, forceLock: undefined, ties: "none", lock: undefined, link: "join" });
    }
    const last = lastOf.get(v.id) === k;
    out.push({ ...o, id: `${o.id}-v${k + 1}`, span: { from: v.from, to: v.to, underlay: v.underlay }, visitOf: o.id, start: undefined, end: undefined, link: "join", ...(last ? {} : { trimAfter: false, stopAfter: false, forceLock: undefined }) });
  });
  if (out.length) out[out.length - 1] = { ...out[out.length - 1], link: undefined };
  return out;
}
