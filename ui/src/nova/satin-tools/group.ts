// Module m, part 2 — the «Dividi e dirigi» group stays editable (contract, «m
// parte 2», Architect's decisions of 01/12). The group's record in
// nova.splitGroups keeps what its satins were made from; these pure functions
// make them again from it (m.split.edit: other lines; m.split.setEnds: another
// start or end, so only order, ways and links change) or drop it
// (m.split.unlink: plain satins). Each is one command, one undo step.

import type { DesignObject, SatinParams, SplitGroup, StitchDocument, StitchParams } from "../../types";
import { planSplit, type Line, type SplitPlan } from "./split";
import { tidyNumber } from "../format/numbers";
import type { Vec2 } from "../../types";

const groupsOf = (doc: StitchDocument): SplitGroup[] => doc.nova?.splitGroups ?? [];

/** The «Dividi e dirigi» group an object (a piece or a link) belongs to. */
export function splitGroupOf(doc: StitchDocument, objectId: string): SplitGroup | undefined {
  return groupsOf(doc).find((g) => g.pieceIds.includes(objectId) || g.linkIds.includes(objectId));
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

/** The design with the group's pieces and links back to the shape they were made from. */
function withSource(doc: StitchDocument, g: SplitGroup): StitchDocument | null {
  const ids = new Set([...g.pieceIds, ...g.linkIds]);
  const at = doc.objects.findIndex((o) => ids.has(o.id));
  if (at < 0) return null;
  const objects = doc.objects.filter((o) => !ids.has(o.id));
  const before = doc.objects.slice(0, at).filter((o) => !ids.has(o.id)).length;
  objects.splice(before, 0, g.source);
  return { ...doc, objects };
}

/**
 * A group made before the rails rule (Signor Poletti, 02/12): it has no overlap
 * of its own. It opens as it is; its first change makes it again with the rule
 * (and the fabric's overlap), and the user is told once.
 */
export const isOldGroup = (g: SplitGroup): boolean => g.overlap === undefined;

type Over = { cuts?: Line[]; rungs?: Line[]; laps?: Line[]; start?: Vec2 | null; end?: Vec2 | null; overlap?: number; offers?: boolean };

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
 * or a link deleted or changed by hand unlinks the group instead, in the same
 * step; a deleted piece is never made again.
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

/** m.split.setEnds: start and end moved; cuts and rungs stay, so only order, ways and links change. */
export function setGroupEnds(doc: StitchDocument, p: { group: string; start: Vec2 | null; end: Vec2 | null }): StitchDocument {
  const g = recordOf(doc, p.group);
  return g ? remake(doc, g, { start: p.start, end: p.end }) : doc;
}

/**
 * m.split.setOverlap: the group's overlap (mm, at most 6 decimals, not below 0):
 * the whole of it into a piece the cut runs along the flank of, half each way
 * where the cut ends both pieces.
 */
export function setGroupOverlap(doc: StitchDocument, p: { group: string; overlap: number }): StitchDocument {
  const g = recordOf(doc, p.group);
  if (!g || !Number.isFinite(p.overlap)) return doc;
  return remake(doc, g, { overlap: tidyNumber(Math.max(0, p.overlap)) });
}

/** Whether `after` made again, with the rails rule, a group `before` kept from an older version (the one-time notice). */
export function remadeOldGroups(before: StitchDocument, after: StitchDocument): boolean {
  const now = new Map(groupsOf(after).map((g) => [g.id, g]));
  return groupsOf(before).some((g) => isOldGroup(g) && now.has(g.id) && !isOldGroup(now.get(g.id)!));
}

/**
 * The groups whose start or end the program chose, made again where their
 * neighbours in the sewing order changed (Signor Poletti, 02/12, point 10):
 * order, ways and links (the satins stay as they are cut). Groups with the
 * user's start and end are left alone; a group from an older version made
 * again here takes the rails rule. Called inside module b's reorder and after
 * a change of the design (module 0), in the same undo step.
 */
export function refreshAutoEnds(doc: StitchDocument): StitchDocument {
  let out = doc;
  for (const g0 of groupsOf(doc)) {
    if (g0.start && g0.end) continue;
    const g = recordOf(out, g0.id);
    if (!g || splitGroupState(out, g).state !== "ok") continue;
    const plan = groupPlan(out, g);
    if (!plan || plan.blocked.length) continue;
    const ids = new Set([...g.pieceIds, ...g.linkIds]);
    const made = plan.doc.nova?.splitGroups?.find((x) => x.id === g.id);
    const mine = new Set([...(made?.pieceIds ?? []), ...(made?.linkIds ?? [])]);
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
 * Whether the group is still what it made: "gone" (no piece left), "broken"
 * (a piece or a link deleted or reshaped by hand: it unlinks), else "ok";
 * `pieceEdited`: a single piece's settings differ from the others' (lost at
 * the next change: the panel says so).
 */
export function splitGroupState(doc: StitchDocument, g: SplitGroup): { state: "ok" | "broken" | "gone"; pieceEdited: boolean } {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const pieces = g.pieceIds.map((id) => byId.get(id));
  const links = g.linkIds.map((id) => byId.get(id));
  if (!pieces.some(Boolean)) return { state: "gone", pieceEdited: false };
  const present = pieces.filter((x): x is DesignObject => !!x);
  const pieceEdited = new Set(present.map(settingsOf)).size > 1;
  if (pieces.some((x) => !x) || links.some((x) => !x)) return { state: "broken", pieceEdited };
  // a group from an older version: made by older rules, it is never broken because the rules changed
  if (isOldGroup(g)) return { state: "ok", pieceEdited };
  // the shapes as the group would make them (a saved file keeps 6 decimals)
  const base = withSource(doc, g);
  const plan = base ? planSplit(base, { id: g.source.id, cuts: g.cuts, directions: g.rungs, laps: g.laps ?? [], start: g.start, end: g.end, stitch: g.stitch, group: g.id, overlap: g.overlap }) : null;
  if (!plan || plan.blocked.length) return { state: "broken", pieceEdited };
  const madeG = plan.doc.nova?.splitGroups?.find((x) => x.id === g.id);
  const ids = new Set([...(madeG?.pieceIds ?? []), ...(madeG?.linkIds ?? [])]);
  // every coordinate of every piece and link, in a stable order: equal within 0.0001 mm
  const numbers = (o: DesignObject) => o.paths.flatMap((sp) => sp.nodes.flatMap((n) => [n.p, n.i, n.o].flatMap((q) => (q ? [q[0], q[1]] : []))));
  const shape = (os: DesignObject[]) => os.map(numbers).sort((x, y) => x.length - y.length || x.reduce((sum, v) => sum + v, 0) - y.reduce((sum, v) => sum + v, 0));
  // with the program's start or end the links follow the neighbours in the sewing
  // order (refreshAutoEnds): only the pieces must be as made, and the links still
  // under the pieces (Signor Poletti, 02/12, point 10)
  const auto = !g.start || !g.end;
  const liveLinks = links.filter((x): x is DesignObject => !!x);
  if (auto && !liveLinks.every((l) => underPieces(present, l))) return { state: "broken", pieceEdited };
  const madePieces = new Set(madeG?.pieceIds ?? []);
  const want = shape(plan.doc.objects.filter((o) => (auto ? madePieces : ids).has(o.id)));
  const have = shape(auto ? present : [...present, ...liveLinks]);
  const same = want.length === have.length && want.every((w, k) => w.length === have[k].length && w.every((v, j) => Math.abs(v - have[k][j]) < 1e-4));
  return { state: same ? "ok" : "broken", pieceEdited };
}

/** Every point of the link under a piece, or within 0.05 mm of one (the links run hidden under the columns). */
function underPieces(pieces: DesignObject[], link: DesignObject): boolean {
  const rings = pieces.filter((o) => o.paths.length >= 2).map(pieceOutline);
  return link.paths.every((sp) => sp.nodes.every(({ p: q }) => rings.some((r) => inRing(r, q) || edgeDist(r, q) <= 0.05)));
}
const inRing = (r: Vec2[], q: Vec2): boolean => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = [r[i], r[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
function edgeDist(r: Vec2[], q: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const l2 = e[0] * e[0] + e[1] * e[1];
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2));
    best = Math.min(best, Math.hypot(a[0] + e[0] * t - q[0], a[1] + e[1] * t - q[1]));
  }
  return best;
}

const offered = new WeakMap<SplitGroup, { proposals: Line[]; uncovered: number }>();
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
