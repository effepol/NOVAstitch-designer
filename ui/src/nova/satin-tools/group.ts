// Module m, part 2 — the «Dividi e dirigi» group stays editable (contract, «m
// parte 2», Architect's decisions of 01/12). The group's record in
// nova.splitGroups keeps what its satins were made from; these pure functions
// make them again from it (m.split.edit: other lines; m.split.setEnds: another
// start or end, so only order, ways and links change) or drop it
// (m.split.unlink: plain satins). Each is one command, one undo step.

import type { DesignObject, SatinParams, SplitGroup, StitchDocument, StitchParams } from "../../types";
import { contourWidth, groupIds, isContourOf, partAt, planSplit, UNDERLAY_PARAMS, type GroupUnderlay, type Line, type SplitPlan } from "./split";
import { pieceGraph, type Step } from "./sequence";
import type { GroupGraph } from "./pieceGraph";
import { defaultStitch } from "../../lib/geometry";
import { newObjectDefaults } from "../presets/apply";
import { tidyNumber } from "../format/numbers";
import type { Vec2 } from "../../types";

const groupsOf = (doc: StitchDocument): SplitGroup[] => doc.nova?.splitGroups ?? [];

/** The group's underlay order as the file has it (standard, nsd-format #21); missing: "perPart". */
export const underlayOf = (g: SplitGroup): GroupUnderlay | undefined => (g as SplitGroup & { underlay?: GroupUnderlay }).underlay;

/**
 * The groups that ask for all their underlays first (the human decision-maker, 06/12, «RD8, seguito»): not
 * sewn so yet, they are sewn piece by piece and the user is told once. Those not in `told`, which
 * gets them.
 */
export function newFirstUnderlay(doc: StitchDocument, told: Set<string>): string[] {
  const fresh = groupsOf(doc).filter((g) => underlayOf(g) === "first" && !told.has(g.id)).map((g) => g.id);
  fresh.forEach((id) => told.add(id));
  return fresh;
}

/** The «Dividi e dirigi» group an object (a piece or a link) belongs to. */
export function splitGroupOf(doc: StitchDocument, objectId: string): SplitGroup | undefined {
  return groupsOf(doc).find((g) => groupIds(g).includes(objectId));
}

/** A piece's satin settings without its own way (the group sews it either way). */
function settingsOf(o: DesignObject): string {
  if (o.stitch.type !== "satin") return "";
  const { reverse: _r, type: _t, ...rest } = o.stitch as StitchParams & SatinParams & { type: string };
  void _r;
  void _t;
  return JSON.stringify(Object.keys(rest).sort().map((k) => [k, (rest as Record<string, unknown>)[k]]));
}

/** The pieces' common settings when they all agree (changed on the whole group, or by the fabric), else null. */
function commonSettings(doc: StitchDocument, g: SplitGroup): SatinParams | null {
  const pieces = doc.objects.filter((o) => g.pieceIds.includes(o.id) && o.stitch.type === "satin");
  if (!pieces.length || new Set(pieces.map(settingsOf)).size !== 1) return null;
  const { type: _t, ...rest } = pieces[0].stitch as StitchParams & SatinParams & { type: string };
  void _t;
  return { ...(rest as SatinParams), reverse: false };
}

/**
 * The group's thread, taken from its pieces like the settings (the human decision-maker,
 * 04/12): the one most pieces have; on a tie, the first piece sewn's.
 */
export function groupThread(doc: StitchDocument, g: SplitGroup): DesignObject["thread"] {
  const pieces = doc.objects.filter((o) => g.pieceIds.includes(o.id));
  if (!pieces.length) return g.source.thread;
  const key = (o: DesignObject) => JSON.stringify(o.thread);
  const count = new Map<string, number>();
  for (const o of pieces) count.set(key(o), (count.get(key(o)) ?? 0) + 1);
  const most = Math.max(...count.values());
  return pieces.find((o) => count.get(key(o)) === most)!.thread;
}

/** The design with the group's pieces and links back to the shape they were made from, in the pieces' thread. */
function withSource(doc: StitchDocument, g: SplitGroup): StitchDocument | null {
  const ids = new Set(groupIds(g));
  const at = doc.objects.findIndex((o) => ids.has(o.id));
  if (at < 0) return null;
  const objects = doc.objects.filter((o) => !ids.has(o.id));
  const before = doc.objects.slice(0, at).filter((o) => !ids.has(o.id)).length;
  objects.splice(before, 0, { ...g.source, thread: groupThread(doc, g) });
  return { ...doc, objects };
}

/**
 * A group made before the rails rule (the human decision-maker, 02/12): it has no overlap
 * of its own. It opens as it is; its first change makes it again with the rule
 * (and the fabric's overlap), and the user is told once.
 */
export const isOldGroup = (g: SplitGroup): boolean => g.overlap === undefined;

type Over = { cuts?: Line[]; rungs?: Line[]; laps?: Line[]; start?: Vec2 | null; end?: Vec2 | null; overlap?: number; offers?: boolean; piecesOnly?: boolean; keepJumps?: boolean; net?: boolean; cornerEnds?: boolean };

/** The underlay settings changed by hand on the group's pieces (their nova.edited). */
function handUnderlayOf(doc: StitchDocument, g: SplitGroup): { handUnderlay?: string[] } {
  const names = new Set(doc.objects.filter((o) => g.pieceIds.includes(o.id)).flatMap((o) => o.nova?.edited ?? []).filter((k) => UNDERLAY_PARAMS.includes(k)));
  return names.size ? { handUnderlay: [...names] } : {};
}

/** What making the group again would give (null: its shape is gone); a plan with `blocked` pieces changes nothing. */
export function groupPlan(doc: StitchDocument, g: SplitGroup, over: Over = {}): SplitPlan | null {
  const base = withSource(doc, g);
  if (!base) return null;
  const stitch = commonSettings(doc, g) ?? g.stitch;
  return planSplit(base, {
    id: g.source.id,
    cuts: over.cuts ?? g.cuts,
    directions: over.rungs ?? g.rungs,
    laps: over.laps ?? g.laps ?? [],
    start: over.start !== undefined ? over.start : g.start,
    end: over.end !== undefined ? over.end : g.end,
    stitch,
    group: g.id,
    // an old group takes the fabric's overlap
    overlap: over.overlap ?? g.overlap,
    ...(over.offers === false ? { offers: false } : {}),
    ...(over.piecesOnly ? { piecesOnly: true } : {}),
    ...(over.keepJumps !== undefined ? { keepJumps: over.keepJumps } : {}),
    ...(over.cornerEnds !== undefined ? { cornerEnds: over.cornerEnds } : {}),
    ...(over.net === false ? { net: false } : {}),
    // kept as it was
    ...(underlayOf(g) ? { underlay: underlayOf(g) } : {}),
    // the underlay chosen by hand on the pieces wins (rev 1914)
    ...handUnderlayOf(doc, g),
  });
}

/** Make the group's satins again, with other lines, another start and end, or another overlap. */
function regenerate(doc: StitchDocument, g: SplitGroup, over: Over): StitchDocument {
  const plan = groupPlan(doc, g, over);
  // a piece that would be no column: nothing changes (the tool shows it in red)
  if (!plan || plan.blocked.length) return doc;
  return plan.doc;
}

const recordOf = (doc: StitchDocument, id: string) => groupsOf(doc).find((g) => g.id === id);

/**
 * Every making again checks the pieces first (Architect, 01/12 evening): a piece
 * or a link deleted by hand unlinks the group instead, in the same step; a
 * deleted piece is never made again.
 */
function remake(doc: StitchDocument, g: SplitGroup, over: Parameters<typeof regenerate>[2]): StitchDocument {
  if (splitGroupState(doc, g).state !== "ok") return unlinkGroup(doc, { group: g.id });
  return regenerate(doc, g, over);
}

/** m.split.edit: the group's lines changed (a cut or rung moved, added or taken away): its satins made again. */
export function editGroup(doc: StitchDocument, p: { group: string; cuts: Line[]; rungs: Line[]; laps?: Line[] }): StitchDocument {
  const g = recordOf(doc, p.group);
  return g ? remake(doc, g, { cuts: p.cuts, rungs: p.rungs, ...(p.laps ? { laps: p.laps } : {}) }) : doc;
}

/** NOVAstitch (module m, B83): a change of a group's start and end, or of its overlap (m.split.setEnds, m.split.setOverlap). */
export type GroupChange = { start: Vec2 | null; end: Vec2 | null } | { overlap: number };

/** What the group is made again with for `c` (null: nothing to make: an overlap that is no number). */
export function changeOver(c: GroupChange): Over | null {
  if ("overlap" in c) return Number.isFinite(c.overlap) ? { overlap: tidyNumber(Math.max(0, c.overlap)) } : null;
  return { start: c.start, end: c.end };
}

/** m.split.setEnds: start and end moved; cuts and rungs stay, so only order, ways and links change. */
export function setGroupEnds(doc: StitchDocument, p: { group: string; start: Vec2 | null; end: Vec2 | null }): StitchDocument {
  const g = recordOf(doc, p.group);
  return g ? remake(doc, g, changeOver({ start: p.start, end: p.end })!) : doc;
}

/**
 * m.split.setOverlap: the group's overlap (mm, at most 6 decimals, not below 0):
 * the whole of it into a piece the cut runs along the flank of, half each way
 * where the cut ends both pieces.
 */
export function setGroupOverlap(doc: StitchDocument, p: { group: string; overlap: number }): StitchDocument {
  const g = recordOf(doc, p.group);
  const over = changeOver({ overlap: p.overlap });
  if (!g || !over) return doc;
  return remake(doc, g, over);
}

/** Whether `after` made again, with the rails rule, a group `before` kept from an older version (the one-time notice). */
export function remadeOldGroups(before: StitchDocument, after: StitchDocument): boolean {
  const now = new Map(groupsOf(after).map((g) => [g.id, g]));
  return groupsOf(before).some((g) => isOldGroup(g) && now.has(g.id) && !isOldGroup(now.get(g.id)!));
}

/** A group «Ottimizza disegno» (strada A, «r/A») has sewn: a live entry of it names one of its objects. */
const optimizedGroup = (doc: StitchDocument, g: SplitGroup): boolean => {
  const mine = groupIds(g);
  // read here, not through optimizer/doc.ts (which imports this file): the standard's nova.optimizations[]
  const entries = (doc.nova as { optimizations?: { algorithm: string; objectIds: string[] }[] } | undefined)?.optimizations ?? [];
  return entries.some((x) => x.algorithm === "r/A" && mine.some((id) => x.objectIds.includes(id)));
};

/**
 * The groups whose start or end the program chose, made again where their
 * neighbours in the sewing order changed (the human decision-maker, 02/12, point 10):
 * order, ways and links (the satins stay as they are cut). Groups with the
 * user's start and end are left alone; a group from an older version made
 * again here takes the rails rule. Called inside module b's reorder and after
 * a change of the design (module 0), in the same undo step.
 */
export function refreshAutoEnds(doc: StitchDocument, leave?: string | null): StitchDocument {
  let out = doc;
  for (const g0 of groupsOf(doc)) {
    if (g0.start && g0.end) continue;
    // a group «Ottimizza disegno» sewed (a live entry of strada A names one of its objects): its pieces are no longer
    // in its plan's order, and making it again would leave the entry with no live object, the optimization lost
    // without a word; left as it is (r's cause, b's bench, 27/12)
    if (optimizedGroup(doc, g0)) continue;
    // B40: the group Enter just made, on the design as it was at Enter: its plan chose its start and end (the same
    // plan again gives the same sequence: checked on the bench's 18 groups, invio-libero.test il.8)
    if (g0.id === leave) continue;
    const g = recordOf(out, g0.id);
    if (!g || splitGroupState(out, g).state !== "ok") continue;
    const plan = groupPlan(out, g);
    if (!plan || plan.blocked.length) continue;
    const ids = new Set(groupIds(g));
    const made = plan.doc.nova?.splitGroups?.find((x) => x.id === g.id);
    const mine = new Set(made ? groupIds(made) : []);
    const have = out.objects.filter((o) => ids.has(o.id));
    const want = plan.doc.objects.filter((o) => mine.has(o.id));
    if (isOldGroup(g)) {
      // made by older rules: made again only when the start or the end now falls in another piece
      const sat = (os: DesignObject[]) => os.filter((o) => o.stitch.type === "satin");
      const holds = (o: DesignObject | undefined, q: Vec2 | undefined) => !!o && !!q && near(pieceOutline(o), q, 0.5);
      const startNow = firstPoint(want);
      const endNow = lastPoint(want);
      const hs = sat(have);
      if (holds(hs[0], startNow) && holds(hs[hs.length - 1], endNow)) continue;
    } else if (sameSequence(have, want)) continue;
    out = plan.doc;
  }
  return out;
}

const pieceOutline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...[...(o.paths[1]?.nodes ?? [])].reverse().map((n) => n.p)];
const firstPoint = (os: DesignObject[]): Vec2 | undefined => os[0]?.paths[0]?.nodes[0]?.p;
const lastPoint = (os: DesignObject[]): Vec2 | undefined => {
  const n = os[os.length - 1]?.paths[0]?.nodes;
  return n?.[n.length - 1]?.p;
};
/** Whether q lies in the polygon or within tol of it. */
function near(poly: Vec2[], q: Vec2, tol: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  if (c) return true;
  return poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const l2 = e[0] * e[0] + e[1] * e[1];
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2));
    return Math.hypot(a[0] + e[0] * t - q[0], a[1] + e[1] * t - q[1]) <= tol;
  });
}
/** The same objects sewn the same way, in the same order (within 0.0001 mm). */
function sameSequence(a: DesignObject[], b: DesignObject[]): boolean {
  const key = (o: DesignObject) => [o.stitch.type, (o.stitch as { reverse?: boolean }).reverse ?? false, o.link ?? "", o.paths.flatMap((sp) => sp.nodes.flatMap((n) => [n.p[0], n.p[1]]))] as const;
  if (a.length !== b.length) return false;
  return a.every((o, k) => {
    const [t1, r1, l1, n1] = key(o);
    const [t2, r2, l2, n2] = key(b[k]);
    return t1 === t2 && r1 === r2 && l1 === l2 && n1.length === n2.length && n1.every((v, j) => Math.abs(v - n2[j]) < 1e-4);
  });
}

/** m.split.unlink («Scollega»): the group's lines are dropped; its satins and links stay as they are. */
export function unlinkGroup(doc: StitchDocument, p: { group: string }): StitchDocument {
  if (!recordOf(doc, p.group)) return doc;
  return { ...doc, nova: { ...doc.nova!, splitGroups: groupsOf(doc).filter((g) => g.id !== p.group) } };
}

/**
 * Whether the group is still whole: "gone" (no piece left), "broken" (a piece or
 * a link deleted by hand: it unlinks), else "ok"; `pieceEdited`: a single piece's
 * settings differ from the others' (lost at the next change: the panel says so).
 * A piece or a link changed by hand unlinks the group when it happens (followHandEdits);
 * nothing the program works out again ever breaks it (the human decision-maker, 04/12).
 */
export function splitGroupState(doc: StitchDocument, g: SplitGroup): { state: "ok" | "broken" | "gone"; pieceEdited: boolean } {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const pieces = g.pieceIds.map((id) => byId.get(id));
  // the links and the contour underlays, each once (an underlay is in linkIds too during the passage, rev 2188)
  const links = groupIds(g).filter((id) => !g.pieceIds.includes(id)).map((id) => byId.get(id));
  if (!pieces.some(Boolean)) return { state: "gone", pieceEdited: false };
  const present = pieces.filter((x): x is DesignObject => !!x);
  const pieceEdited = new Set(present.map(settingsOf)).size > 1;
  if (pieces.some((x) => !x) || links.some((x) => !x)) return { state: "broken", pieceEdited };
  return { state: "ok", pieceEdited };
}

/**
 * After an edit of the design (module 0's edit pass, in the same undo step): a group
 * the program did not make again in this step, whose pieces or links the user
 * deleted or changed, is unlinked (plain satins); moved, turned, scaled or mirrored
 * all together, it follows (its shape and lines go with it). Returns the document
 * and whether a group was unlinked.
 */
export function followHandEdits(change: { before: StitchDocument; after: StitchDocument; removed: string[]; moved: string[] }): { doc: StitchDocument; unlinked: boolean } {
  const { before, after } = change;
  const removed = new Set(change.removed);
  const old = new Map(before.objects.map((o) => [o.id, o]));
  const cur = new Map(after.objects.map((o) => [o.id, o]));
  // only a real change of shape counts (paths built again the same are no edit)
  const moved = new Set(change.moved.filter((id) => !sameShape(old.get(id), cur.get(id))));
  const was = new Map(groupsOf(before).map((g) => [g.id, g]));
  let out = after;
  let unlinked = false;
  for (const g of groupsOf(after)) {
    // made (again) by the program in this step: not the user's hand
    if (was.get(g.id) !== g) continue;
    const ids = groupIds(g);
    if (!ids.some((id) => removed.has(id) || moved.has(id))) continue;
    if (!ids.some((id) => removed.has(id)) && ids.every((id) => moved.has(id))) {
      const m = wholeMove(before, after, ids);
      if (m) {
        out = { ...out, nova: { ...out.nova!, splitGroups: groupsOf(out).map((x) => (x.id === g.id ? movedGroup(g, m) : x)) } };
        continue;
      }
    }
    out = unlinkGroup(out, { group: g.id });
    unlinked = true;
  }
  return { doc: out, unlinked };
}

/** The same paths, node by node (points and handles). */
function sameShape(a: DesignObject | undefined, b: DesignObject | undefined): boolean {
  if (!a || !b || a.paths.length !== b.paths.length) return false;
  const same = (p?: Vec2, q?: Vec2) => (!p && !q) || (!!p && !!q && p[0] === q[0] && p[1] === q[1]);
  return a.paths.every((sp, k) => {
    const nb = b.paths[k].nodes;
    return sp.closed === b.paths[k].closed && sp.nodes.length === nb.length && sp.nodes.every((n, j) => same(n.p, nb[j].p) && same(n.i, nb[j].i) && same(n.o, nb[j].o));
  });
}

/** x' = a·x + b·y + c, y' = d·x + e·y + f. */
type Affine = [number, number, number, number, number, number];
const apply = (m: Affine, p: Vec2): Vec2 => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];

/** The one move (turn, scale, mirror) that took every point of these objects where they are now, or null. */
function wholeMove(before: StitchDocument, after: StitchDocument, ids: string[]): Affine | null {
  const was = new Map(before.objects.map((o) => [o.id, o]));
  const now = new Map(after.objects.map((o) => [o.id, o]));
  const pairs: [Vec2, Vec2][] = [];
  for (const id of ids) {
    const a = was.get(id);
    const b = now.get(id);
    if (!a || !b || a.paths.length !== b.paths.length) return null;
    for (let k = 0; k < a.paths.length; k++) {
      const na = a.paths[k].nodes;
      const nb = b.paths[k].nodes;
      if (na.length !== nb.length) return null;
      na.forEach((n, j) => pairs.push([n.p, nb[j].p]));
    }
  }
  if (pairs.length < 3) return null;
  // three points far apart (not in a line)
  const p0 = pairs[0];
  const p1 = pairs.reduce((x, y) => (dist(y[0], p0[0]) > dist(x[0], p0[0]) ? y : x));
  const area = (q: Vec2) => Math.abs((p1[0][0] - p0[0][0]) * (q[1] - p0[0][1]) - (p1[0][1] - p0[0][1]) * (q[0] - p0[0][0]));
  const p2 = pairs.reduce((x, y) => (area(y[0]) > area(x[0]) ? y : x));
  const size = dist(p1[0], p0[0]);
  if (size < 1e-6 || area(p2[0]) < 1e-6 * size) return null;
  const solve = (k: 0 | 1): [number, number, number] | null => {
    // a·x + b·y + c = x' (or y') at the three points
    const M = [p0, p1, p2].map(([q]) => [q[0], q[1], 1]);
    const r = [p0, p1, p2].map(([, q]) => q[k]);
    const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    if (Math.abs(D) < 1e-12) return null;
    const col = (c: number) => M.map((row, i) => row.map((v, j) => (j === c ? r[i] : v)));
    return [det(col(0)) / D, det(col(1)) / D, det(col(2)) / D];
  };
  const x = solve(0);
  const y = solve(1);
  if (!x || !y) return null;
  const m: Affine = [...x, ...y];
  // a move of the whole, not a change of its shape: every point follows (within 0.001 mm)
  return pairs.every(([a, b]) => dist(apply(m, a), b) <= 1e-3) ? m : null;
}
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The group's record moved with its satins: the shape it was made from, its lines, its start and end. */
function movedGroup(g: SplitGroup, m: Affine): SplitGroup {
  const pt = (p: Vec2): Vec2 => apply(m, p);
  const tidyPt = (p: Vec2): Vec2 => {
    const q = pt(p);
    return [tidyNumber(q[0]), tidyNumber(q[1])];
  };
  const line = (l: Line): Line => [tidyPt(l[0]), tidyPt(l[1])];
  const source: DesignObject = {
    ...g.source,
    paths: g.source.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: pt(n.p), ...(n.i ? { i: pt(n.i) } : {}), ...(n.o ? { o: pt(n.o) } : {}) })) })),
  };
  const guides = (g.source.stitch as { guides?: Line[] }).guides;
  if (Array.isArray(guides)) source.stitch = { ...g.source.stitch, guides: guides.map((l) => [pt(l[0]), pt(l[1])]) } as StitchParams;
  return {
    ...g,
    source,
    cuts: g.cuts.map(line),
    rungs: g.rungs.map(line),
    ...(g.laps ? { laps: g.laps.map(line) } : {}),
    start: g.start ? tidyPt(g.start) : g.start,
    end: g.end ? tidyPt(g.end) : g.end,
  };
}

const offered = new WeakMap<SplitGroup, { proposals: Line[]; uncovered: number }>();
/**
 * B64: the brother's route took the group's place (fratelloWatch): the same record but for its objects' ids, so the
 * same plan (fratello.ts, brotherDoc). What the preview knew of `from` in `fromDoc` it knows of `to` in `toDoc`.
 */
const carriers: ((fromDoc: StitchDocument, from: SplitGroup, toDoc: StitchDocument, to: SplitGroup) => void)[] = [];
export function carryGroupPreview(fromDoc: StitchDocument, from: SplitGroup, toDoc: StitchDocument, to: SplitGroup): void {
  const known = offered.get(from);
  if (known && !offered.has(to)) offered.set(to, known);
  for (const f of carriers) f(fromDoc, from, toDoc, to);
}
/** The tool's own caches of the preview (its start and end, its red pieces), carried the same way. */
export function onGroupPreviewCarried(f: (typeof carriers)[number]): void {
  carriers.push(f);
}

/** B40: the T's the plan that just made `g` offered (the same as worked out again: invio-libero.test il.8). */
export function seedGroupOffers(g: SplitGroup, v: { proposals: Line[]; uncovered: number }): void {
  offered.set(g, v);
}
/**
 * Where, with the group's start and end, a link stays uncovered: how many
 * stretches (the warning) and the T cuts offered in grey to solve them (01/12).
 */
export function groupOffers(doc: StitchDocument, g: SplitGroup): { proposals: Line[]; uncovered: number } {
  const known = offered.get(g);
  if (known) return known;
  // a group from an older version: nothing offered until it is made again with the rule
  if (isOldGroup(g)) return { proposals: [], uncovered: 0 };
  const base = withSource(doc, g);
  const plan = base ? planSplit(base, { id: g.source.id, cuts: g.cuts, directions: g.rungs, laps: g.laps ?? [], start: g.start, end: g.end, stitch: g.stitch, group: g.id, overlap: g.overlap }) : null;
  const out = { proposals: plan?.proposals ?? [], uncovered: plan?.uncovered ?? 0 };
  offered.set(g, out);
  return out;
}

// ---- the group's graph, for module r (contract rev 1888) ----

const middleOf = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const railsOf = (o: DesignObject): [Vec2[], Vec2[]] => [o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)];
/** Where an object of the group starts and ends being sewn. */
function endsOf(o: DesignObject): [Vec2, Vec2] {
  if (o.stitch.type === "satin" && o.paths.length >= 2) {
    const [a, b] = railsOf(o);
    const k = Math.min(a.length, b.length) - 1;
    const e: [Vec2, Vec2] = [middleOf(a[0], b[0]), middleOf(a[k], b[k])];
    return (o.stitch as SatinParams).reverse ? [e[1], e[0]] : e;
  }
  const n = o.paths[0]?.nodes ?? [];
  const x = o as DesignObject & { start?: Vec2; end?: Vec2 };
  return [x.start ?? n[0]?.p ?? [0, 0], x.end ?? n[n.length - 1]?.p ?? [0, 0]];
}

/**
 * Whether `first`, the group's first object in the design's order, is its contour underlay. A group
 * that names it (contourUnderlayId, rev 2150-2151): that object, and only while it is the first; an
 * id no object has: none, its shape is not looked at. A group from before: by its shape, as before:
 * the contour made with the fabric's threshold (#329 of m), and the whole contour (W = 0) of a group
 * made before #329, tried when the first does not match.
 */
function isGroupContour(doc: StitchDocument, g: SplitGroup, first: DesignObject): boolean {
  // the list wins over the old field (standard ac0f14a); the old field alone counts as a list of one
  if (g.contourUnderlayIds?.length) return first.id === g.contourUnderlayIds[0];
  if (g.contourUnderlayId !== undefined) return first.id === g.contourUnderlayId;
  const base = { ...defaultStitch("satin"), ...newObjectDefaults(doc).satin, ...(commonSettings(doc, g) ?? g.stitch) } as SatinParams;
  const W = contourWidth(base, handUnderlayOf(doc, g).handUnderlay, doc.fabric);
  const path = first.paths[0]?.nodes.map((n) => n.p) ?? [];
  return isContourOf(g.source, path, W) || (W !== 0 && isContourOf(g.source, path, 0));
}

/**
 * The columns of a «Dividi e dirigi» group as Enter made them (contract rev 2251, strada R: nothing saved, the recipe
 * makes them again): for module r's «Ottimizza», which sews columns, not the brother's visits. A group whose pieces are
 * its columns: those, as they are. A group sewn by the brother (visits, visitOf): the group made again from its
 * recipe (groupPlan: shape, lines, start, end, settings), each column with the id its visits name (by the same
 * rails, else by name, else by the visits nearest it). The design is not touched; a tribal takes about 1 s. Null: no such group, a group no longer
 * whole (unlinked: no recipe), or one its recipe no longer makes.
 */
export function columnsOf(doc: StitchDocument, groupId: string): DesignObject[] | null {
  const r = enterColumns(doc, groupId);
  if (!r) return null;
  if ("asIs" in r) return r.asIs;
  return r.made.map((o) => ({ ...o, id: r.ids.get(o.id)! }));
}

/** The group as Enter made it (columnsOf): its pieces as they are, or its recipe's plan with each column's Enter id. */
function enterColumns(doc: StitchDocument, groupId: string): { asIs: DesignObject[] } | { g: SplitGroup; plan: SplitPlan; made: DesignObject[]; ids: Map<string, string> } | null {
  const g = recordOf(doc, groupId);
  if (!g || splitGroupState(doc, g).state !== "ok") return null;
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const pieces = g.pieceIds.map((id) => byId.get(id)!).filter((o) => o.stitch.type === "satin");
  const visits = pieces.filter((o) => o.visitOf);
  if (!visits.length) return { asIs: pieces };
  // rev 2322: the program's start and end follow the group's neighbours (autoEnds), and with them the order and the
  // T's at the branches, so the pieces themselves: an object drawn before or after the group since Enter makes other
  // columns. The recipe is tried in the design as it is (the group made again where it stands), then in the group
  // alone (as Enter made it with no neighbours, the brother's case); the first whose columns are the visits' wins.
  const ids = new Set(groupIds(g));
  const alone: StitchDocument = { ...doc, objects: doc.objects.filter((o) => ids.has(o.id)) };
  for (const where of [doc, alone]) {
    const p = groupPlan(where, g);
    if (!p || p.blocked.length) continue;
    const found = enterIds(p, g, visits);
    if (!found) continue;
    return { g, plan: where === doc ? p : { ...p, doc: inPlace(doc, g, p.doc) }, made: found.made, ids: found.ids };
  }
  return null;
}

/** The plan's columns with Enter's ids, from the visits (columnsOf), or null when they are not the visits' columns. */
function enterIds(p: SplitPlan, g: SplitGroup, visits: DesignObject[]): { made: DesignObject[]; ids: Map<string, string> } | null {
  const made = p.doc.objects.filter((o) => o.stitch.type === "satin" && (p.doc.nova?.splitGroups ?? []).some((x) => x.id === g.id && x.pieceIds.includes(o.id)));
  // the id of each column at Enter, from its visits (each carries its column's rails, rev 1908-1911): by the same
  // rails; else by the column's name (the recipe's own); else by place (the visit whose rails lie nearest)
  const rails = (o: DesignObject) => JSON.stringify(o.paths);
  const ofRails = new Map(visits.map((v) => [rails(v), v.visitOf!]));
  const ofName = new Map<string, string>();
  for (const v of visits) if (!ofName.has(v.name)) ofName.set(v.name, v.visitOf!);
  // by place: the visit whose rails lie nearest the column's (the mean distance of its rails' nodes to the column's)
  const nodes = (o: DesignObject) => o.paths.flatMap((pt) => pt.nodes.map((n) => n.p as Vec2));
  const far = (a: Vec2[], b: Vec2[]) => a.reduce((t, q) => t + Math.min(...b.map((r) => Math.hypot(r[0] - q[0], r[1] - q[1]))), 0) / Math.max(1, a.length);
  const byPlace = (o: DesignObject): string | undefined => {
    const mine = nodes(o);
    let best: [number, string | undefined] = [Infinity, undefined];
    for (const v of visits) {
      const d = far(nodes(v), mine);
      if (d < best[0]) best = [d, v.visitOf!];
    }
    return best[1];
  };
  const tries: ((o: DesignObject) => string | undefined)[] = [(o) => ofRails.get(rails(o)), (o) => ofName.get(o.name), byPlace];
  const want = new Set(visits.map((v) => v.visitOf!));
  const idOf = ((): ((o: DesignObject) => string | undefined) => {
    for (const t of tries) {
      const got = made.map(t);
      if (got.every((id) => id && want.has(id)) && new Set(got).size === made.length) return t;
    }
    return () => undefined;
  })();
  const ids = made.map(idOf);
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length || new Set(visits.map((v) => v.visitOf)).size !== ids.length) return null;
  return { made, ids: new Map(made.map((o, k) => [o.id, ids[k]!])) };
}

/** `doc` with the group's objects and record as `made` (a plan of the group alone) has them, in the group's place. */
function inPlace(doc: StitchDocument, g: SplitGroup, made: StitchDocument): StitchDocument {
  const ids = new Set(groupIds(g));
  const at = doc.objects.findIndex((o) => ids.has(o.id));
  const before = doc.objects.slice(0, at).filter((o) => !ids.has(o.id));
  const after = doc.objects.slice(at).filter((o) => !ids.has(o.id));
  return { ...doc, objects: [...before, ...made.objects, ...after], nova: { ...doc.nova!, splitGroups: made.nova?.splitGroups ?? [] } };
}

/**
 * The design with a «Dividi e dirigi» group made again from its recipe (groupPlan), with ids that do not change from
 * call to call (rev 2310, for module r's strada R, rev 2251): the columns with Enter's ids (columnsOf), the links
 * «<group>-l1», «-l2»… in the plan's order, the contour underlays with the record's ids when they are as many (else
 * «<group>-u1»…); the group's record names them. The same plan as groupPlan, only the ids differ. A group the brother
 * left as made: the design as it is. Null as columnsOf. The design is not touched.
 */
export function recipeDoc(doc: StitchDocument, groupId: string): StitchDocument | null {
  const r = enterColumns(doc, groupId);
  if (!r) return null;
  if ("asIs" in r) return doc;
  const { g, plan, ids } = r;
  const pg = recordOf(plan.doc, g.id)!;
  const under = pg.contourUnderlayIds ?? (pg.contourUnderlayId !== undefined ? [pg.contourUnderlayId] : []);
  const had = g.contourUnderlayIds ?? (g.contourUnderlayId !== undefined ? [g.contourUnderlayId] : []);
  under.forEach((id, k) => ids.set(id, had.length === under.length ? had[k] : `${g.id}-u${k + 1}`));
  let n = 0;
  for (const id of pg.linkIds ?? []) if (!ids.has(id)) ids.set(id, `${g.id}-l${++n}`);
  const to = (id: string) => ids.get(id) ?? id;
  const splitGroups = (plan.doc.nova?.splitGroups ?? []).map((x) =>
    x.id !== g.id
      ? x
      : {
          ...x,
          pieceIds: x.pieceIds.map(to),
          linkIds: (x.linkIds ?? []).map(to),
          ...(x.contourUnderlayIds ? { contourUnderlayIds: x.contourUnderlayIds.map(to) } : {}),
          ...(x.contourUnderlayId !== undefined ? { contourUnderlayId: to(x.contourUnderlayId) } : {}),
        },
  );
  return { ...plan.doc, objects: plan.doc.objects.map((o) => (ids.has(o.id) ? { ...o, id: to(o.id) } : o)), nova: { ...plan.doc.nova!, splitGroups } };
}

/**
 * The graph of a «Dividi e dirigi» group as it is in the design (for module r): its pieces
 * (the satins, in the design's order), the joints and the parts standing apart as sequence()
 * sees them, its start and end, the contour underlay sewn first, and how it is sewn today
 * object by object. Null: no such group, or a group no longer whole.
 */
export function groupGraph(doc: StitchDocument, groupId: string): GroupGraph | null {
  const g = recordOf(doc, groupId);
  if (!g || splitGroupState(doc, g).state !== "ok") return null;
  const ids = new Set(groupIds(g));
  const objects = doc.objects.filter((o) => ids.has(o.id));
  const satins = objects.filter((o) => o.stitch.type === "satin" && o.paths.length >= 2);
  if (!satins.length) return null;
  const graph = pieceGraph(satins.map((o) => ({ id: o.id, rails: railsOf(o) })));
  const first = objects[0];
  const contour = first.stitch.type !== "satin" && isGroupContour(doc, g, first);
  const steps: Step[] = [];
  objects.forEach((o, k) => {
    if (o.stitch.type === "satin") steps.push({ kind: "satin", id: o.id, reverse: !!(o.stitch as SatinParams).reverse });
    else steps.push({ kind: "run", path: o.paths[0]?.nodes.map((n) => n.p) ?? [] });
    // (B127: a jump beyond «Cucitura dritta fino a» is a trim, the thread cut: the same step)
    if ((o.link === "jump" || o.trimAfter) && k < objects.length - 1) steps.push({ kind: "jump", to: endsOf(objects[k + 1])[0] });
  });
  // the contour underlays of the parts standing apart (rev 2187-2188): each with the part it is in, found from the
  // shape (the part of the source holding its path), as the index in graph.parts
  const partOfPiece = graph.parts.map((ps) => ps.map((id) => satins.find((o) => o.id === id)!).map((o) => partAt(g.source, railsOf(o)[0][Math.floor(railsOf(o)[0].length / 2)])));
  const partUnderlays = contour
    ? (g.contourUnderlayIds ?? []).slice(1).flatMap((id) => {
        const o = objects.find((x) => x.id === id);
        const path = o?.paths[0]?.nodes.map((n) => n.p) ?? [];
        if (!o || o.stitch.type === "satin" || path.length < 2) return [];
        const r = partAt(g.source, path[0]);
        return [{ id, path, part: partOfPiece.findIndex((rs) => rs.includes(r)) }];
      })
    : [];
  return {
    ...graph,
    start: g.start ?? endsOf(first)[0],
    end: g.end ?? endsOf(objects[objects.length - 1])[1],
    ...(contour ? { underlay: { path: first.paths[0].nodes.map((n) => n.p), id: first.id } } : {}),
    ...(partUnderlays.length ? { partUnderlays } : {}),
    steps,
  };
}
