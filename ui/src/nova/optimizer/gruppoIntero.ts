// Module r (rev 3035, 3038, human decision-maker): in «Ottimizza disegno» a «Dividi e dirigi» group is one piece, as a
// tatami is: the route chooses its place, where it is entered and where it is left, and passes under it. The way inside
// is the «fratello minore»'s, asked again with that start and that end; the pieces are never seen by the search.
// - The group goes in as one fill, the shape it was divided from. One rule for every group: no number of pieces, no time.
// - At most PAIRS pairs of entry and exit are worked out for a group; a way asking for another takes the nearest of
//   those, or the group as it is. What the engine really sews is measured with the rest of the design, as any candidate.
// - The user's start and end are not looked at, as a tatami's; «De-ottimizza» brings them back (they stay in the record).
// - A group with a piece held («Non ottimizzare», locked) stays stitch by stitch as it is, and covers with its shape.

import { heldByOptimize } from "../core/noOptimize";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, PlanData, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { BROTHER_SEARCH, brotherDoc } from "../satin-tools/fratello";
import { columnsOf, groupPlan, splitGroupState } from "../satin-tools/group";
import { drawnLines, overMaxOf } from "./doc";
import { isOver, limitOf, tooFar } from "../core/trattoScoperto";
import { fillRings } from "./outline";
import { measurePlan, unsewn } from "./planMeasure";
import { netSide } from "./maiPeggio";
import { passesOf } from "./ricetta";
import { ruleOf, unitOf, type OrderRule } from "./vincoli";
import { planWith, type StradaAEngine } from "./stradaAEngine";

/** Pairs of entry and exit worked out for a group, at most: half for the first search, half for the one made again. */
export const PAIRS = 6;
/** Two points this near are the same entry (mm). */
const SAME = 0.5;

type Way = { objects: DesignObject[]; group: SplitGroup; from: Vec2; to: Vec2; cost: [number, number, number] };

/** A group seen as one piece. `way`: its objects and its record, entered at `s` and left at `e` (none: where it suits). */
export interface WholeGroup { id: string; held: boolean; own: DesignObject[]; way(s?: Vec2, e?: Vec2): { objects: DesignObject[]; group: SplitGroup };
  /** How far from `s` and `e` it would really begin and end (mm); null: not worked out yet (in the first search;
   *  in the one made again a new pair is worked out at once, and beyond PAIRS the nearest one answers). */
  gaps(s?: Vec2, e?: Vec2): [number, number] | null;
  /** The search is made again: the other half of the pairs may be asked. */
  more(): void }
/** The groups of a design seen as one piece, by the id of the fill that stands for them, and the design's records. */
export interface Wholes { by: ReadonlyMap<string, WholeGroup>; records: SplitGroup[]; limit: number;
  /** The order rules (nova.order) naming a piece of a group, as the user wrote them, by the object that has them. */
  rules: ReadonlyMap<string, OrderRule> }

const ruled = (o: DesignObject, order: OrderRule): DesignObject => ({ ...o, nova: { ...o.nova, order } as DesignObject["nova"] });
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** `objects` with the thread between two of them sewn up to «Cucitura dritta fino a», the dot of the «i» too, and cut
 *  beyond it: no jump, no trim on a shorter way (rev 3043). Sewn only where nothing goes over the sewing or over the limit
 *  for it (`bad`: how much does). */
function sewnThrough(objects: DesignObject[], planOf: (objects: DesignObject[]) => PlanData, bad: (objects: DesignObject[]) => number, limit: number): DesignObject[] {
  const open = objects.flatMap((o, i) => (i < objects.length - 1 && !o.stopAfter && (o.link === "jump" || o.trimAfter) ? [i] : []));
  if (!open.length) return objects;
  const links = planOf(objects).links ?? [];
  const made = (sewn: number[]) => objects.map((o, i) => {
    if (!open.includes(i)) return o;
    const { link: _l, ...cut } = o;
    void _l;
    return sewn.includes(i) ? { ...cut, trimAfter: false, link: "join" as const } : { ...cut, trimAfter: true };
  });
  const near = open.filter((i) => { const l = links.find((x) => x.from === i); return l && !tooFar(l.start, l.end, limit); });
  if (!near.length) return made([]);
  const least = bad(made([])), all = made(near);
  if (bad(all) <= least) return all;
  const kept: number[] = [];
  for (const i of near) if (bad(made([...kept, i])) <= least) kept.push(i);
  return made(kept);
}

/** The group `g` made again in `made`, with the names its objects had: a column the same shape as before keeps its id, the
 *  contour underlays theirs in order, the rest named after the group. So «De-ottimizza» and the order rules find them, and
 *  the same design always comes out with the same names. */
function sameNames(made: StitchDocument, g: SplitGroup, columns: DesignObject[]): StitchDocument {
  const rec = made.nova!.splitGroups!.find((x) => x.id === g.id)!, at = new Map(made.objects.map((o) => [o.id, o]));
  const shape = (o: DesignObject) => o.paths.flatMap((p) => p.nodes.map((n) => n.p.map((v) => v.toFixed(3)).join())).sort().join(" ");
  const free = new Map(columns.map((o) => [shape(o), o.id])), ids = new Map<string, string>();
  const unders = (x: SplitGroup) => x.contourUnderlayIds ?? (x.contourUnderlayId !== undefined ? [x.contourUnderlayId] : []);
  const had = unders(g), taken = new Set<string>();
  const name = (id: string, to: string) => { if (!ids.has(id) && !taken.has(to)) ids.set(id, to), taken.add(to); };
  for (const id of rec.pieceIds) { const was = free.get(shape(at.get(id)!)); if (was) name(id, was); }
  unders(rec).forEach((id, k) => name(id, had[k] ?? `${g.id}-u${k + 1}`));
  rec.pieceIds.filter((id) => !ids.has(id)).forEach((id, k) => name(id, `${g.id}-c${k + 1}`));
  (rec.linkIds ?? []).filter((id) => !ids.has(id)).forEach((id, k) => name(id, `${g.id}-l${k + 1}`));
  const to = (id: string) => ids.get(id) ?? id;
  const named = {
    ...rec, pieceIds: rec.pieceIds.map(to), linkIds: (rec.linkIds ?? []).map(to),
    ...(rec.contourUnderlayIds ? { contourUnderlayIds: rec.contourUnderlayIds.map(to) } : {}),
    ...(rec.contourUnderlayId !== undefined ? { contourUnderlayId: to(rec.contourUnderlayId) } : {}),
  };
  return { ...made, objects: made.objects.map((o) => (ids.has(o.id) ? { ...o, id: to(o.id) } : o)), nova: { ...made.nova!, splitGroups: made.nova!.splitGroups!.map((x) => (x.id === g.id ? named : x)) } };
}

function wholeOf(doc: StitchDocument, g: SplitGroup, id: string, held: boolean, eng: StradaAEngine): WholeGroup {
  const own = doc.objects.filter((o) => o.group === g.id), asIs = { objects: own, group: g };
  if (held) return { id, held, own, way: () => asIs, gaps: () => null, more: () => {} };
  const limit = limitOf(doc), order = own.map(ruleOf).find((x) => x);
  const read = (objects: DesignObject[], group: SplitGroup) => {
    const d = { ...doc, objects, nova: { ...doc.nova!, splitGroups: [group] } }, plan = planWith(eng, d);
    return { plan, n: netSide(measurePlan(objects, plan, { overMax: overMaxOf(doc), sewThrough: limit, drawn: drawnLines(d) })) };
  };
  const measured = (list: DesignObject[], group: SplitGroup): Way => {
    const bad = (x: DesignObject[]) => { const { n } = read(x, group); return n.pieces + (n.tooLong ? 1 : 0); };
    const objects = sewnThrough(list, (x) => planWith(eng, { ...doc, objects: x }), bad, limit), { plan, n } = read(objects, group);
    const at = (i: number): Vec2 => [plan.coords[2 * i], plan.coords[2 * i + 1]];
    let a = 0, z = plan.flags.length - 1;
    while (a < z && plan.flags[a] & FLAG.COMMANDS) a++;
    while (z > a && plan.flags[z] & FLAG.COMMANDS) z--;
    return { objects, group, from: at(a), to: at(z), cost: [n.pieces + (n.tooLong ? 1 : 0), n.trims, n.sight] };
  };
  // the pieces changed one by one after the split are not made again: another making would lose it
  const free = !splitGroupState(doc, g).pieceEdited;
  /** The group entered at `s` and left at `e`, its way the brother's; null: none without a defect. */
  const made = (s?: Vec2, e?: Vec2): Way | null => {
    const fresh = groupPlan({ ...doc, objects: own }, g, { start: s ?? null, end: e ?? null, offers: false });
    const plan = fresh && !fresh.blocked.length ? { ...fresh, doc: sameNames(fresh.doc, g, columns()) } : fresh;
    const rec = plan?.doc.nova?.splitGroups?.find((x) => x.id === g.id);
    if (!plan || plan.blocked.length || !rec) return null;
    // the exit first where it was asked, else where the brother finds one
    const loose = { ...plan.doc, nova: { ...plan.doc.nova!, splitGroups: plan.doc.nova!.splitGroups!.map((x) => (x.id === g.id ? { ...x, start: null, end: null } : x)) } };
    const search = { ...BROTHER_SEARCH, aimed: false };
    const d = brotherDoc(plan.doc, g.id, eng, search) ?? (e ? brotherDoc(loose, g.id, eng, search) : null);
    const group = d?.nova?.splitGroups?.find((x) => x.id === g.id);
    if (!d || !group) return null;
    const objects = d.objects.filter((o) => o.group === g.id), before = plan.doc.objects.filter((o) => o.group === g.id);
    const p = (list: DesignObject[]) => ({ objects: list, plan: planWith(eng, { ...doc, objects: list }) });
    if (unsewn(p(before), p(objects)).some((x) => x.missing)) return null;
    return measured(order ? objects.map((o) => ruled(o, order)) : objects, { ...group, start: g.start, end: g.end });
  };
  let cols: DesignObject[] | null = null;
  const columns = () => (cols ??= columnsOf(doc, g.id) ?? own.filter((o) => o.stitch.type === "satin"));
  const ways: Way[] = [], asked: { s?: Vec2; e?: Vec2 }[] = [], answers: { s?: Vec2; e?: Vec2; w: Way }[] = [];
  let budget = PAIRS / 2, again = false;
  const near = (a?: Vec2, b?: Vec2) => (!a || !b ? !a && !b : d2(a, b) <= SAME);
  const gapsOf = (w: Way, s?: Vec2, e?: Vec2): [number, number] => [s ? d2(s, w.from) : 0, e ? d2(e, w.to) : 0];
  /** The best of the ways worked out for this entry and exit, by what each costs here: the thread from the way before to
   *  where it really begins, and on to the way after. Once given, the answer stays. */
  const answer = (s?: Vec2, e?: Vec2): Way => {
    const cost = (w: Way) => {
      const g = gapsOf(w, s, e);
      return [w.cost[0], w.cost[1] + g.filter((x) => isOver(x, limit)).length, w.cost[2] + g[0] + g[1]];
    };
    let best = ways[0], c = cost(best);
    for (const w of ways.slice(1)) {
      const k = cost(w), i = k.findIndex((v, j) => Math.abs(v - c[j]) > 1e-6);
      if (i >= 0 && k[i] < c[i]) (best = w), (c = k);
    }
    answers.push({ s, e, w: best });
    return best;
  };
  const known = (s?: Vec2, e?: Vec2) => answers.find((x) => near(x.s, s) && near(x.e, e))?.w;
  const open = (s?: Vec2, e?: Vec2) => free && !!(s || e) && asked.length < budget;
  const way = (s?: Vec2, e?: Vec2): Way => {
    const was = known(s, e);
    if (was) return was;
    if (!ways.length) {
      ways.push(measured(own, g));
      // a group the brother did not sew yet (an older file): his way is its own
      if (free && !passesOf(doc, g)) { const w = made(); if (w) ways[0] = w; }
    }
    if (open(s, e)) {
      asked.push({ s, e });
      const w = made(s, e);
      if (w) ways.push(w);
    }
    return answer(s, e);
  };
  const gaps = (s?: Vec2, e?: Vec2) => { const w = known(s, e) ?? (again ? way(s, e) : undefined); return w ? gapsOf(w, s, e) : null; };
  return { id, held, own, way, gaps, more: () => { (budget = PAIRS), (again = true); } };
}

/** `doc` with every whole group of one thread, no other colour between its pieces, as one fill in the place of its first object; no group: `doc` itself. */
export function groupsAsOne(doc: StitchDocument, eng: StradaAEngine): { doc: StitchDocument; wholes?: Wholes } {
  const records = doc.nova?.splitGroups ?? [], by = new Map<string, WholeGroup>(), fills = new Map<string, DesignObject>();
  for (const g of records) {
    const own = doc.objects.filter((o) => o.group === g.id);
    if (!own.length || splitGroupState(doc, g).state !== "ok" || own.some((o) => o.visible === false || o.thread !== own[0].thread) || !fillRings(g.source.paths).length) continue;
    // another colour sewn between its pieces: each stays in its block (board B82), as columns
    if (doc.objects.slice(doc.objects.indexOf(own[0]), doc.objects.indexOf(own[own.length - 1])).some((o) => o.visible !== false && o.thread !== own[0].thread)) continue;
    const held = own.some(heldByOptimize), order = own.map(ruleOf).find((x) => x);
    const id = `${g.id}-whole`, last = own[own.length - 1];
    by.set(id, wholeOf(doc, g, id, held, eng));
    fills.set(g.id, {
      id, name: own[0].name, thread: own[0].thread, group: g.id, visible: true, locked: held, paths: g.source.paths,
      stitch: defaultStitch("fill"), ties: last.ties, trimAfter: last.trimAfter, stopAfter: last.stopAfter,
      ...(order ? { nova: { order } } : {}),
    } as unknown as DesignObject);
  }
  if (!by.size) return { doc };
  // a rule naming a piece names its group
  const whole = new Map([...by].flatMap(([id, w]) => w.own.flatMap((o) => [[o.id, id], [unitOf(o), id]] as const)));
  const rules = new Map<string, OrderRule>();
  const named = (o: DesignObject): DesignObject => {
    const r = ruleOf(o);
    if (!r || ![...(r.before ?? []), ...(r.after ?? [])].some((x) => whole.has(x))) return o;
    const to = (l?: string[]) => (l ? [...new Set(l.map((x) => whole.get(x) ?? x))].filter((x) => x !== o.id) : l);
    rules.set(unitOf(o), r);
    return ruled(o, { ...r, before: to(r.before), after: to(r.after) });
  };
  const put = new Set<string>();
  const objects = doc.objects.flatMap((o) => {
    const f = o.group === undefined ? undefined : fills.get(o.group);
    if (!f) return [named(o)];
    if (put.has(f.id)) return [];
    put.add(f.id);
    return [named(f)];
  });
  return { doc: { ...doc, objects, nova: { ...doc.nova!, splitGroups: records.filter((g) => !fills.has(g.id)) } }, wholes: { by, records, limit: limitOf(doc), rules } };
}

/** The objects with every group back as its pieces, each entered and left where the route does. Where its own way begins or
 *  ends farther than «Cucitura dritta fino a» from there, the thread is cut. */
export function groupPieces(objects: DesignObject[], wholes?: Wholes): DesignObject[] {
  if (!wholes) return objects;
  const out: DesignObject[] = [];
  const cut = (o: DesignObject): DesignObject => { const { link: _l, ...x } = o; void _l; return { ...x, trimAfter: true }; };
  for (const o of objects) {
    const w = wholes.by.get(o.id);
    if (!w) { out.push(o); continue; }
    const own = w.way(o.start, o.end).objects;
    if (w.held) { out.push(...own); continue; }
    const [a, z] = w.gaps(o.start, o.end) ?? [0, 0], was = out[out.length - 1];
    if (was && was.thread === o.thread && isOver(a, wholes.limit)) out[out.length - 1] = cut(was);
    const { link: _l, ...end } = own[own.length - 1];
    void _l;
    const last = { ...end, ties: o.ties, trimAfter: o.trimAfter, stopAfter: o.stopAfter, ...(o.link ? { link: o.link } : {}) };
    out.push(...own.slice(0, -1), isOver(z, wholes.limit) ? cut(last) : last);
  }
  return out;
}

/** The object with its order rule as the user wrote it. */
const withRule = (o: DesignObject, wholes: Wholes): DesignObject => { const order = wholes.rules.get(unitOf(o)); return order ? ruled(o, order) : o; };

/** The design with its groups back as their pieces, and their records. */
export function withGroupPieces(doc: StitchDocument, wholes?: Wholes): StitchDocument {
  if (!wholes) return doc;
  const now = new Map(doc.objects.flatMap((o) => { const w = wholes.by.get(o.id); if (!w) return []; const g = w.way(o.start, o.end).group; return [[g.id, g] as const]; }));
  // (a group that is not one piece may have been made again from its recipe: its record is the design's)
  const kept = new Map((doc.nova?.splitGroups ?? []).map((g) => [g.id, g]));
  const objects = groupPieces(doc.objects, wholes).map((o) => withRule(o, wholes));
  return { ...doc, objects, nova: { ...doc.nova!, splitGroups: wholes.records.map((g) => now.get(g.id) ?? kept.get(g.id) ?? g) } };
}

/** The design with its groups as they were drawn. */
export const withGroupsDrawn = (doc: StitchDocument, wholes?: Wholes): StitchDocument =>
  wholes ? { ...doc, objects: doc.objects.flatMap((o) => wholes.by.get(o.id)?.own ?? [withRule(o, wholes)]), nova: { ...doc.nova!, splitGroups: wholes.records.map((g) => (doc.nova?.splitGroups ?? []).find((x) => x.id === g.id) ?? g) } } : doc;
