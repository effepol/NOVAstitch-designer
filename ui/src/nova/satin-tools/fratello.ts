// Module m, the «fratello minore» of the engine for the «Dividi e dirigi» groups (contract rev 2175–2176, plan
// approved rev 2219, essential for 1.0 rev 2220): the group's inner route (order of the pieces, their ways, the links)
// worked out with strada A's rules and judge (module r's whole pieces, pezziInteri.ts), limited to the group.
// Kept as they are: the shapes, the cuts, the lines, the corner types, the contour underlays (sewn first, as today);
// only the order, the ways and the links change. The rule of zero is hard: a route that is not at zero, or is worse
// than today's, is not taken, and today's route (sequence) stays: the fallback is always there.
//
// Where it runs: the commands are sync and the app's engine is in a worker, so the group is made at once with today's
// route (as before) and the brother follows off the main thread, in its own worker with its own engine (as strada A's):
// its answer replaces the group's objects in the same undo step, only if the group is still the one it worked on
// (brotherWatch, from install.ts). In Node (tests, bench) brotherDoc runs sync with an engine at hand.

import type { DesignObject, SplitGroup, StitchDocument, StitchParams, Vec2 } from "../../types";
import { defaultStitch, uid } from "../../lib/geometry";
import { wholePieces, zeroOk } from "../optimizer/pezziInteri";
import { measurePlan } from "../optimizer/planMeasure";
import { netSide, neverWorse, type NetSide } from "../optimizer/maiPeggio";
import { planWith, type StradaAEngine } from "../optimizer/stradaAEngine";
import { machineOf, overMaxOf } from "../optimizer/doc";
import { t } from "../core/i18n";
import { regionsOf } from "./split";
import "./texts";

let on = true;

/** The brother on or off (the tests compare it with today's sequence). */
export function setBrother(v: boolean): void {
  on = v;
}

/** Whether the group's route is the brother's. */
export const brotherOn = (): boolean => on;

/** Rounds, tries and candidates of strada A for a group (fewer than «Ottimizza disegno»: rev 2175, to be measured). */
export const BROTHER_SEARCH = { rounds: 6, tries: 10, candidates: 3 };

/** A group's objects, in the design's order. */
const objectsOf = (doc: StitchDocument, g: SplitGroup): DesignObject[] => doc.objects.filter((o) => o.group === g.id);

/** What makes a group as made: its objects' ids in order (every making gives new ids). */
export const groupSignature = (doc: StitchDocument, g: SplitGroup): string => objectsOf(doc, g).map((o) => o.id).join(",");

const lastPoint = (o: DesignObject): Vec2 | undefined => {
  if (o.end) return o.end;
  const n = o.paths[o.paths.length - 1]?.nodes;
  return n && n.length ? (n[n.length - 1].p as Vec2) : undefined;
};
const long = (l: Vec2[]) => l.length >= 2 && l.some((q, i) => i > 0 && Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-6);

/** The group alone on the engine's real plan, as «Ottimizza disegno» judges it. */
export function groupMeasure(doc: StitchDocument, objects: DesignObject[], eng: StradaAEngine): NetSide {
  const limits = { overMax: overMaxOf(doc), sewThrough: machineOf(doc).sewThrough };
  return netSide(measurePlan(objects, planWith(eng, { ...doc, objects }), limits));
}

/**
 * The group `groupId` of `doc` with the brother's route, or null: today's stays (a shape of more parts, no route at
 * zero, or one worse than today's). The doc is the one today's making gave; only the group's objects and its record's
 * ids change.
 */
export function brotherDoc(doc: StitchDocument, groupId: string, eng: StradaAEngine, search = BROTHER_SEARCH): StitchDocument | null {
  const g = doc.nova?.splitGroups?.find((x) => x.id === groupId);
  if (!g) return null;
  // a shape of more parts (the dot of the «i»): each part has its own underlay and a jump between; not yet
  if (regionsOf(g.source).length > 1) return null;
  const today = objectsOf(doc, g);
  const under = new Set(g.contourUnderlayIds ?? []);
  const underlays = today.filter((o) => under.has(o.id));
  const pieces = today.filter((o) => o.stitch.type === "satin");
  if (pieces.length < 2 || today.some((o) => o.locked || o.visible === false)) return null;
  const rest = today.filter((o) => !under.has(o.id));
  // where today's route starts (the end of the contour underlay, else its first link) and ends (E: its last link)
  const first = rest[0], last = rest[rest.length - 1];
  const start = underlays.length ? lastPoint(underlays[underlays.length - 1]) : first.stitch.type !== "satin" ? (first.paths[0].nodes[0].p as Vec2) : undefined;
  const end = last.stitch.type !== "satin" ? lastPoint(last) : (g.end ?? undefined);
  const alone: StitchDocument = { ...doc, objects: today };
  const r = wholePieces(alone, pieces.map((o) => o.id), eng, { ...(start ? { start } : {}), ...(end ? { end } : {}), ...search, before: today, fixed: underlays });
  if (!r) return null;
  // the group made again: the underlays first, then each piece after the link that reaches it, the last link to E
  const byId = new Map(pieces.map((o) => [o.id, o]));
  const name = g.source.name;
  let n = 0;
  const link = (path: Vec2[], toE: boolean): DesignObject => ({
    id: uid(),
    name: `${name} – ${t("m.split.link")} ${++n}`,
    thread: g.source.thread,
    visible: g.source.visible,
    locked: false,
    paths: [{ closed: false, nodes: path.map((p) => ({ p })) }],
    stitch: { ...defaultStitch("running"), length: 2 } as StitchParams,
    trimAfter: false,
    stopAfter: false,
    ...(toE ? { start: path[0], end: path[path.length - 1] } : {}),
  });
  const made: DesignObject[] = [...underlays];
  r.order.forEach(({ id, reverse }, k) => {
    const l = r.links[k] ?? [];
    if (long(l)) made.push(link(l, false));
    const o = byId.get(id)!;
    made.push({ ...o, stitch: { ...o.stitch, reverse } as StitchParams });
  });
  const tail = r.links[r.order.length];
  if (tail && long(tail)) made.push(link(tail, true));
  // inside the group the thread is never cut: each object joins the next; after the last one Filum decides
  const final = made.map((x, k) => {
    const { link: _l, ...o } = x;
    void _l;
    return { ...(k === made.length - 1 ? o : { ...o, link: "join" as const }), group: g.id };
  });
  // an E the user set stays where it is: the route must end there (within 0.05 mm), else today's stays
  if (g.end) {
    const lastSatin = final[final.length - 1];
    const ends = lastSatin.stitch.type === "satin" ? [lastSatin.paths[0].nodes, lastSatin.paths[1].nodes].flatMap((n) => [n[0].p, n[n.length - 1].p]) : [lastPoint(lastSatin)!];
    if (!ends.some((q) => Math.hypot(q[0] - g.end![0], q[1] - g.end![1]) <= 0.05)) return null;
  }
  // the judge again on what is made here: at zero and never worse than today's, else today's stays
  const now = groupMeasure(doc, final, eng), was = groupMeasure(doc, today, eng);
  if (!zeroOk(now) || neverWorse(was, now).why === "worse") return null;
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
