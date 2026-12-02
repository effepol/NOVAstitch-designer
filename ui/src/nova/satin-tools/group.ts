// Module m, part 2 — the «Dividi e dirigi» group stays editable (contract, «m
// parte 2», Architect's decisions of 01/12). The group's record in
// nova.splitGroups keeps what its satins were made from; these pure functions
// make them again from it (m.split.edit: other lines; m.split.setEnds: another
// start or end, so only order, ways and links change) or drop it
// (m.split.unlink: plain satins). Each is one command, one undo step.

import type { DesignObject, SatinParams, SplitGroup, StitchDocument, StitchParams } from "../../types";
import { planSplit, type Line } from "./split";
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

/** Make the group's satins again, with other lines or another start and end. */
function regenerate(doc: StitchDocument, g: SplitGroup, over: { cuts?: Line[]; rungs?: Line[]; start?: Vec2 | null; end?: Vec2 | null }): StitchDocument {
  const base = withSource(doc, g);
  if (!base) return doc;
  const stitch = commonSettings(doc, g) ?? g.stitch;
  const plan = planSplit(base, {
    id: g.source.id,
    cuts: over.cuts ?? g.cuts,
    directions: over.rungs ?? g.rungs,
    start: over.start !== undefined ? over.start : g.start,
    end: over.end !== undefined ? over.end : g.end,
    stitch,
    group: g.id,
  });
  return plan?.doc ?? doc;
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
export function editGroup(doc: StitchDocument, p: { group: string; cuts: Line[]; rungs: Line[] }): StitchDocument {
  const g = recordOf(doc, p.group);
  return g ? remake(doc, g, { cuts: p.cuts, rungs: p.rungs }) : doc;
}

/** m.split.setEnds: start and end moved; cuts and rungs stay, so only order, ways and links change. */
export function setGroupEnds(doc: StitchDocument, p: { group: string; start: Vec2 | null; end: Vec2 | null }): StitchDocument {
  const g = recordOf(doc, p.group);
  return g ? remake(doc, g, { start: p.start, end: p.end }) : doc;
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
  // the shapes as the group would make them (a saved file keeps 6 decimals)
  const base = withSource(doc, g);
  const plan = base ? planSplit(base, { id: g.source.id, cuts: g.cuts, directions: g.rungs, start: g.start, end: g.end, stitch: g.stitch, group: g.id }) : null;
  if (!plan) return { state: "broken", pieceEdited };
  const madeG = plan.doc.nova?.splitGroups?.find((x) => x.id === g.id);
  const ids = new Set([...(madeG?.pieceIds ?? []), ...(madeG?.linkIds ?? [])]);
  // every coordinate of every piece and link, in a stable order: equal within 0.0001 mm
  const numbers = (o: DesignObject) => o.paths.flatMap((sp) => sp.nodes.flatMap((n) => [n.p, n.i, n.o].flatMap((q) => (q ? [q[0], q[1]] : []))));
  const shape = (os: DesignObject[]) => os.map(numbers).sort((x, y) => x.length - y.length || x.reduce((sum, v) => sum + v, 0) - y.reduce((sum, v) => sum + v, 0));
  const want = shape(plan.doc.objects.filter((o) => ids.has(o.id)));
  const have = shape([...present, ...links.filter((x): x is DesignObject => !!x)]);
  const same = want.length === have.length && want.every((w, k) => w.length === have[k].length && w.every((v, j) => Math.abs(v - have[k][j]) < 1e-4));
  return { state: same ? "ok" : "broken", pieceEdited };
}

const offered = new WeakMap<SplitGroup, { proposals: Line[]; uncovered: number }>();
/**
 * Where, with the group's start and end, a link stays uncovered: how many
 * stretches (the warning) and the T cuts offered in grey to solve them (01/12).
 */
export function groupOffers(doc: StitchDocument, g: SplitGroup): { proposals: Line[]; uncovered: number } {
  const known = offered.get(g);
  if (known) return known;
  const base = withSource(doc, g);
  const plan = base ? planSplit(base, { id: g.source.id, cuts: g.cuts, directions: g.rungs, start: g.start, end: g.end, stitch: g.stitch, group: g.id }) : null;
  const out = { proposals: plan?.proposals ?? [], uncovered: plan?.uncovered ?? 0 };
  offered.set(g, out);
  return out;
}
