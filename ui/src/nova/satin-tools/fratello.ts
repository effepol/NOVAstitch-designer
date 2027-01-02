// Module m, the «fratello minore» of the engine for the «Dividi e dirigi» groups (contract rev 2175–2176, plan
// approved rev 2219, essential for 1.0 rev 2220): the group's inner route (order of the pieces, their ways, the links)
// worked out with strada A's rules and judge, limited to the group (module r's groupRoute, gruppo.ts: at most 2 visits a
// column, nothing over the sewing beyond the limit, rev 3025; a spare trim only between parts apart, rev
// 2224).
// Kept as they are: the shapes, the cuts, the lines, the corner types, the contour underlays (the first part's sewn first, the others each before its part, rev 2229);
// only the order, the ways and the links change. The rule of zero is hard: a route that is not at zero, or is worse
// than today's, is not taken, and today's route (sequence) stays: the fallback is always there.
//
// Where it runs: the commands are sync and the app's engine is in a worker, so the group is made at once with today's
// route (as before) and the brother follows off the main thread, in its own worker with its own engine (as strada A's):
// its answer replaces the group's objects in the same undo step, only if the group is still the one it worked on
// (brotherWatch, from install.ts). In Node (tests, bench) brotherDoc runs sync with an engine at hand.

import { FLAG, type DesignObject, type SplitGroup, type StitchDocument, type Vec2 } from "../../types";
import { groupParts, groupRoute, type GroupMeasure } from "../optimizer/gruppo";
import { ZERO_TOL } from "../optimizer/pezziInteri";
import { measurePlan, type PlanMeasure } from "../optimizer/planMeasure";
import { netSide, type NetSide } from "../optimizer/maiPeggio";
import { planWith, type StradaAEngine } from "../optimizer/stradaAEngine";
import { drawnLines, machineOf, overMaxOf } from "../optimizer/doc";
import { groupPlan } from "./group";
import { cornerChoice } from "./split";
import "./texts";

let on = true;

/** The brother on or off (the tests compare it with today's sequence). */
export function setBrother(v: boolean): void {
  on = v;
}

/** Whether the group's route is the brother's. */
export const brotherOn = (): boolean => on;

/** Rounds, tries and candidates of strada A for a group (fewer than «Ottimizza disegno»: rev 2175, to be measured). */
export const BROTHER_SEARCH = { rounds: 6, tries: 10, candidates: 3, aimed: true };

/** A group's objects, in the design's order. */
const objectsOf = (doc: StitchDocument, g: SplitGroup): DesignObject[] => doc.objects.filter((o) => o.group === g.id);

/** What makes a group as made: its objects' ids in order (every making gives new ids). */
export const groupSignature = (doc: StitchDocument, g: SplitGroup): string => objectsOf(doc, g).map((o) => o.id).join(",");

const lastPoint = (o: DesignObject): Vec2 | undefined => {
  if (o.end) return o.end;
  const n = o.paths[o.paths.length - 1]?.nodes;
  return n && n.length ? (n[n.length - 1].p as Vec2) : undefined;
};

/**
 * Rev 2226 (the human decision-maker): the numbers a route is weighed by: thread in sight, over the sewing, trims, jumps.
 */
export const brotherNumbers = (n: GroupMeasure): number[] => [n.sight, n.other, n.trims, n.jumps];

/** Rev 2226: `now` better than `was` in every number: none worse (beyond ZERO_TOL), at least one better. */
export function betterEverywhere(was: GroupMeasure, now: GroupMeasure): boolean {
  const a = brotherNumbers(was), b = brotherNumbers(now);
  return b.every((v, k) => v <= a[k] + ZERO_TOL) && b.some((v, k) => v < a[k] - ZERO_TOL);
}

/** The part (groupParts) of the column nearest a contour underlay's points: the region it runs round. */
function partOfUnderlay(u: DesignObject, pieces: readonly DesignObject[], parts: Map<string, number>): number | undefined {
  const all = u.paths.flatMap((p) => p.nodes.map((n) => n.p as Vec2));
  // a few of its points are enough (a tribal's underlay has thousands)
  const pts = all.filter((_, i) => i % Math.max(1, Math.ceil(all.length / 16)) === 0);
  let best: [number, number | undefined] = [Infinity, undefined];
  for (const o of pieces) {
    const ring = o.paths.flatMap((p) => p.nodes.map((n) => n.p as Vec2));
    let d = 0;
    for (const q of pts) {
      let m = Infinity;
      for (const r of ring) m = Math.min(m, Math.hypot(r[0] - q[0], r[1] - q[1]));
      d += m;
    }
    if (d < best[0]) best = [d, parts.get(o.id)];
  }
  return best[1];
}

/** The engine sews no stitch shorter than this (mm): assemble.rs, DUPLICATE_STITCH. */
const DUPLICATE_MM = 0.1;
/** Whether the group's objects, sewn alone on the real plan, end with the needle at `e` (`within` mm). */
function endsAt(doc: StitchDocument, objects: DesignObject[], e: Vec2, eng: StradaAEngine, within: number): boolean {
  const plan = planWith(eng, { ...doc, objects });
  for (let i = plan.flags.length - 1; i >= 0; i--) {
    if (plan.flags[i] & FLAG.COMMANDS) continue;
    return Math.hypot(plan.coords[2 * i] - e[0], plan.coords[2 * i + 1] - e[1]) <= within;
  }
  return false;
}

/** The group alone on the engine's real plan, as «Ottimizza disegno» judges it. */
export function groupMeasure(doc: StitchDocument, objects: DesignObject[], eng: StradaAEngine): NetSide {
  const limits = { overMax: overMaxOf(doc), sewThrough: machineOf(doc).sewThrough, drawn: drawnLines(doc) };
  return netSide(measurePlan(objects, planWith(eng, { ...doc, objects }), limits));
}

/**
 * The group `groupId` of `doc` with the brother's route, or null: today's stays (no route at
 * zero and not better than today's in every number, a passage over the sewing beyond the limit, more trims than today's). No time ceiling (B27–B29): the route is the design's, not the computer's. The
 * doc is the one today's making gave; only the group's objects and its record's ids change.
 */
export function brotherDoc(doc: StitchDocument, groupId: string, eng: StradaAEngine, search = BROTHER_SEARCH, net = true, font = false): StitchDocument | null {
  if (font) return letterBrother(doc, groupId, eng, search, net);
  const near = brotherOnce(doc, groupId, eng, search, net);
  // B190.2 (the human decision-maker): an S or an E set near a corner of a testata (not at the middle) may be the other
  // corner of the same testata, when on the nearer thread stays in sight or a piece over the sewing beyond 1 mm, and on
  // the other not; the same on both: the nearer. Never another testata
  const g = doc.nova?.splitGroups?.find((x) => x.id === groupId);
  if (!g || (!g.start && !g.end)) return near;
  const clean = (d: StitchDocument | null) => cleanGroup(d, groupId, eng);
  if (clean(near ?? doc)) return near;
  const satins = objectsOf(doc, g).filter((o) => o.stitch.type === "satin");
  const ce = g.end ? cornerChoice(satins, g.end) : null;
  if (ce && !ce.tie) {
    const other = brotherOnce(doc, groupId, eng, search, net, true);
    if (clean(other)) return other;
  }
  const cs = g.start ? cornerChoice(satins, g.start) : null;
  if (cs && !cs.tie) {
    // the group made again from the other corner, its record keeping the point as set
    const p = groupPlan(doc, g, { start: cs.far });
    const rec = p?.doc.nova?.splitGroups?.find((x) => x.id === groupId);
    if (p && rec && !p.blocked.length) {
      const from = withGroup(p.doc, { ...rec, start: g.start }, objectsOf(p.doc, rec));
      for (const either of ce && !ce.tie ? [false, true] : [false]) {
        const other = brotherOnce(from, groupId, eng, search, net, either) ?? (either ? null : from);
        if (clean(other)) return other;
      }
    }
  }
  return near;
}

/** No thread in sight and no piece over the sewing beyond 1 mm, in the group `groupId` of `d`. */
function cleanGroup(d: StitchDocument | null, groupId: string, eng: StradaAEngine): boolean {
  const g = d?.nova?.splitGroups?.find((x) => x.id === groupId);
  if (!d || !g) return false;
  const objects = objectsOf(d, g);
  return cleanMeasure(measurePlan(objects, planWith(eng, { ...d, objects }), { overMax: overMaxOf(d), sewThrough: machineOf(d).sewThrough, drawn: drawnLines(d) }));
}

/** B196 (the human decision-maker, 30/12): the first or the last stitch, up to this (mm), counts as no thread in sight. */
export const END_STITCH_MM = 0.5;

/**
 * No thread in sight and no piece over the sewing beyond its limit, in a measure of a group alone (B190.2, B194.1). The
 * sight of the first and of the last stitch (the needle's first and last segment) up to END_STITCH_MM counts as zero
 * (B196: on the testata, the last stitch from the rail to the exact corner).
 */
export function cleanMeasure(m: PlanMeasure): boolean {
  const n = netSide(m);
  if (n.pieces) return false;
  const segs = m.segments;
  const len = (k: number) => Math.hypot(segs[k].b[0] - segs[k].a[0], segs[k].b[1] - segs[k].a[1]);
  const ends = [...new Set([0, segs.length - 1])].filter((k) => k >= 0 && segs[k].sight && len(k) <= END_STITCH_MM + 1e-9);
  const allowed = Math.min(m.sight, ends.reduce((t, k) => t + len(k), 0));
  return m.sight - allowed < 0.005;
}

/**
 * B194.1 (the human decision-maker, 30/12): in a font's letter an S or an E set on the middle of a testata stays there
 * (split.ts made it so), so the join with the letter before does not move without a reason; it goes to the corner only
 * where from the middle thread stays in sight or a piece over the sewing beyond 1 mm, with B190.2's check: the corner's
 * route taken only when clean.
 */
function letterBrother(doc: StitchDocument, groupId: string, eng: StradaAEngine, search: typeof BROTHER_SEARCH, net: boolean): StitchDocument | null {
  const g = doc.nova?.splitGroups?.find((x) => x.id === groupId);
  const asSet = brotherOnce(doc, groupId, eng, search, net, false, true);
  if (!g || (!g.start && !g.end) || cleanGroup(asSet ?? doc, groupId, eng)) return asSet;
  const satins = objectsOf(doc, g).filter((o) => o.stitch.type === "satin");
  const corners = (q: Vec2 | null | undefined) => {
    const c = q ? cornerChoice(satins, q) : null;
    return c ? [c.near, c.far] : [];
  };
  const S = g.start ?? null, E = g.end ?? null;
  const cs = corners(S), ce = corners(E);
  // the fewest points moved first: the end alone, the start alone, then both
  const tries: [Vec2 | null, Vec2 | null][] = [...ce.map((e) => [S, e] as [Vec2 | null, Vec2 | null]), ...cs.map((s) => [s, E] as [Vec2 | null, Vec2 | null]), ...cs.flatMap((s) => ce.map((e) => [s, e] as [Vec2 | null, Vec2 | null]))];
  for (const [s, e] of tries) {
    const p = groupPlan(doc, g, { start: s, end: e, keepJumps: true });
    const rec = p?.doc.nova?.splitGroups?.find((x) => x.id === groupId);
    if (!p || !rec || p.blocked.length) continue;
    const from = withGroup(doc, rec, objectsOf(p.doc, rec));
    const got = brotherOnce(from, groupId, eng, search, net, false, true) ?? from;
    if (!cleanGroup(got, groupId, eng)) continue;
    // the group keeps the points as they were set
    const done = got.nova!.splitGroups!.find((x) => x.id === groupId)!;
    return withGroup(got, { ...done, start: g.start, end: g.end }, objectsOf(got, done));
  }
  return asSet;
}

function brotherOnce(doc: StitchDocument, groupId: string, eng: StradaAEngine, search: typeof BROTHER_SEARCH, net: boolean, bothCorners = false, asSet = false): StitchDocument | null {
  const g = doc.nova?.splitGroups?.find((x) => x.id === groupId);
  if (!g) return null;
  // NOVAstitch (module m, B170–B171): where split.ts's net cut a run too long on the cloth (a trim after a piece), the route
  // is looked for on the group made again without the net, as before it, and judged against that: the net is for what the
  // route does not find, it does not change what the route finds. No route: null, and today's group, with the net, stays
  const cut = objectsOf(doc, g).some((o) => o.trimAfter);
  if (cut && net) {
    const plain = groupPlan(doc, g, { net: false });
    const rec = plain?.doc.nova?.splitGroups?.find((x) => x.id === g.id);
    // the net changes the links only: the same columns and contour underlays, in the same order, keep today's ids
    const unders = (x: SplitGroup) => x.contourUnderlayIds ?? (x.contourUnderlayId ? [x.contourUnderlayId] : []);
    if (!plain || !rec || unders(rec).length !== unders(g).length) return null;
    // the net can sew a column in two visits (one column more): the group made again keeps its own ids, and is searched all the same
    if (rec.pieceIds.length !== g.pieceIds.length) return brotherOnce(withGroup(doc, rec, objectsOf(plain.doc, rec)), groupId, eng, search, false, bothCorners, asSet);
    const ids = new Map([...rec.pieceIds.map((id, k) => [id, g.pieceIds[k]] as const), ...unders(rec).map((id, k) => [id, unders(g)[k]] as const)]);
    const objects = objectsOf(plain.doc, rec).map((o) => (ids.has(o.id) ? { ...o, id: ids.get(o.id)! } : o));
    const same = { ...rec, pieceIds: g.pieceIds, ...(g.contourUnderlayIds ? { contourUnderlayIds: g.contourUnderlayIds } : {}), ...(g.contourUnderlayId ? { contourUnderlayId: g.contourUnderlayId } : {}) };
    return brotherOnce(withGroup(doc, same, objects), groupId, eng, search, false, bothCorners, asSet);
  }
  // a shape of more parts (the tribals, the dot of the «i»): groupRoute's spare trims between parts apart (rev 2224);
  // the contour underlays: the first part's sewn first, the others each before its part (rev 2229)
  const today = objectsOf(doc, g);
  const under = new Set(g.contourUnderlayIds ?? []);
  const underlays = today.filter((o) => under.has(o.id));
  const pieces = today.filter((o) => o.stitch.type === "satin");
  if (pieces.length < 2 || today.some((o) => o.locked || o.visible === false)) return null;
  const rest = today.filter((o) => !under.has(o.id));
  // where today's route starts (the end of the contour underlay, else its first link) and ends (E: its last link)
  const first = rest[0], last = rest[rest.length - 1];
  // rev 2229 (r's partFixed): each contour underlay sewn right before its part; the first part's (the part of today's
  // first underlay) in front of the route, as today
  const parts = groupParts(pieces);
  const one = new Set(parts.values()).size <= 1;
  const partOf = new Map(underlays.map((u) => [u.id, one ? parts.get(pieces[0].id) : partOfUnderlay(u, pieces, parts)]));
  const firstPart = underlays.length ? partOf.get(underlays[0].id) : undefined;
  const fixed = underlays.filter((u) => partOf.get(u.id) === firstPart || partOf.get(u.id) === undefined);
  const partFixed = [...new Set(underlays.filter((u) => !fixed.includes(u)).map((u) => partOf.get(u.id)!))].map((k) => ({
    part: pieces.find((o) => parts.get(o.id) === k)!.id,
    objects: underlays.filter((u) => !fixed.includes(u) && partOf.get(u.id) === k),
  }));
  const start = fixed.length ? lastPoint(fixed[fixed.length - 1]) : first.stitch.type !== "satin" ? (first.paths[0].nodes[0].p as Vec2) : undefined;
  // B189.1 (the human decision-maker): an E set on a column's testata is that testata's nearest corner; at the same
  // distance from both corners, the route ends on the one that suits it (the search's end, not exact), and the needle
  // must be on one of them
  // (B190.2, `bothCorners`: either corner of the same testata, also with E near one; brotherDoc)
  const corners = g.end && !asSet ? cornerChoice(pieces, g.end) : null;
  const either = corners && (corners.tie || bothCorners) ? [corners.near, corners.far] : null;
  const endAt = corners && !either ? corners.near : g.end;
  const end = either ? g.end! : last.stitch.type !== "satin" ? lastPoint(last) : (endAt ?? undefined);
  const alone: StitchDocument = { ...doc, objects: today };
  // strada A limited to the group (module r's groupRoute, rev 2222–2224): at most 2 visits a column, entry and exit
  // where they suit, over the sewing up to the limit only (rev 3025), a spare trim only between parts apart. Taken at zero, or
  // (rev 2226) not at zero but better than today's in every number; else today's stays
  const r = groupRoute(alone, pieces.map((o) => o.id), eng, { ...(start ? { start } : {}), ...(end ? { end } : {}), ...search, before: today, fixed, ...(partFixed.length ? { partFixed } : {}), ...(g.end && !either ? { endExact: true } : {}), always: true });
  // NOVAstitch (module m, B27–B29, rev 2437): taken however long it took (beyond 1 s, 8 s on more than 10 columns, it
  // was thrown away: a loaded computer sewed the tribals as today). The limits are the counts: BROTHER_SEARCH, visits, maps
  if (!r) return null;
  // board m B200: with an E the user set, less thread in sight and no piece over the sewing beyond the limit is better
  // (the trims and the jumps are looked at below)
  const less = search.aimed && !!g.end && !either && !r.measure.across.length && r.measure.sight < r.before.sight - ZERO_TOL;
  if (!r.zero && !less && !betterEverywhere(r.before, r.measure)) return null;
  // rule 1 (rev 2893–2896): a route with a stretch beyond «Cucitura dritta fino a» is never taken (judged against the group
  // without the net, which can have one, it could be better in every number)
  if (r.measure.tooLong) return null;
  // rev 3025: no passage over the sewing beyond the limit, unless today's has one as long; rev 2229: never more trims than today's (the
  // spare trim between the stem and the dot of the «i» is a problem for the human decision-maker); rev 2233: nor more jumps
  if ((r.measure.across[0] ?? 0) > (r.before.across[0] ?? 0) + ZERO_TOL || r.measure.trims > r.before.trims || r.measure.jumps > r.before.jumps) return null;
  // the group made again: the underlays first (as today), then the route's passages and visits; inside the group the
  // thread is never cut but where a spare trim is (the route's own objects say so); after the last one Filum decides
  const made: DesignObject[] = [...fixed, ...r.objects].map((o) => (under.has(o.id) ? { ...o, link: "join" as const } : o));
  const final = made.map((o, k) => {
    if (k < made.length - 1) return { ...o, group: g.id };
    const { link: _l, ...x } = o;
    void _l;
    return { ...x, group: g.id };
  });
  // an E the user set stays where it is: the needle's last point on the real plan must be there (within 0.05 mm; 0.1, the engine's shortest stitch, where the search aims at it),
  // else today's stays
  if (g.end && !(either ?? [endAt!]).some((e) => endsAt(doc, final, e, eng, search.aimed ? DUPLICATE_MM + 0.01 : 0.05))) return null;
  const record: SplitGroup = { ...g, pieceIds: final.filter((x) => x.stitch.type === "satin").map((x) => x.id), linkIds: final.filter((x) => x.stitch.type !== "satin").map((x) => x.id) };
  return withGroup(doc, record, final);
}

/** `doc` with the group `record` made of `objects`, in the place its objects had, its record replaced. */
export function withGroup(doc: StitchDocument, record: SplitGroup, objects: DesignObject[]): StitchDocument {
  const at = doc.objects.findIndex((o) => o.group === record.id);
  if (at < 0) return doc;
  const out = [...doc.objects.slice(0, at).filter((o) => o.group !== record.id), ...objects, ...doc.objects.slice(at).filter((o) => o.group !== record.id)];
  const splitGroups = (doc.nova?.splitGroups ?? []).map((x) => (x.id === record.id ? record : x));
  return { ...doc, objects: out, nova: { ...doc.nova!, splitGroups } };
}
