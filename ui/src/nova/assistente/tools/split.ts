// Module p, phase 3, split_and_direct: module m's «Dividi e dirigi» from the chat. A closed fill split into
// satin columns by cut lines, each column's stitch angle set by direction lines, the group's start and end,
// its overlap (m.split.apply, one Undo step). On a group already made, one change per call, one Undo step
// each: its lines (m.split.edit), start and end (m.split.setEnds), overlap (m.split.setOverlap), unlink
// (m.split.unlink). Every change is tried first without sewing (planSplit / groupPlan): a piece that is no
// column is refused with the cut module m suggests, and the design stays as it was. A closed shape with
// another stitch is split as if it had the fill (module m's asFill, #302), in the same step. The user's Indica mark
// can be one of them: a drag gives a line (a cut or a direction), a click a point (start or end).

import { useStore } from "../../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import { asFillDoc, lineStatus, planSplit, type Line, type SplitPlan } from "../../satin-tools/split";
import { groupPlan, splitGroupState } from "../../satin-tools/group";
import { getIndicated } from "../indica";
import { boxOf, cornerList, insideHoop as onHoop } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const pt = (p: Vec2): Vec2 => [r2(p[0]), r2(p[1])];
const ln = (l: Line): Line => [pt(l[0]), pt(l[1])];
const lineText = (l: Line) => `[[${r2(l[0][0])}, ${r2(l[0][1])}], [${r2(l[1][0])}, ${r2(l[1][1])}]]`;

const groupsOf = (doc: StitchDocument): SplitGroup[] => doc.nova?.splitGroups ?? [];

/** What read_design and the answers say of a «Dividi e dirigi» group. */
export function splitGroupInfo(doc: StitchDocument, g: SplitGroup): Record<string, unknown> {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  return {
    group: g.id,
    from: g.source.name,
    pieces: g.pieceIds.filter((id) => byId.has(id)).map((id) => ({ id, name: byId.get(id)!.name, box: boxOf(byId.get(id)!) })),
    links: g.linkIds.filter((id) => byId.has(id)),
    cuts: g.cuts.map(ln),
    directions: g.rungs.map(ln),
    start: g.start ? pt(g.start) : null,
    end: g.end ? pt(g.end) : null,
    overlap_mm: g.overlap ?? null,
    edited_by_hand: splitGroupState(doc, g).state !== "ok",
    ...(() => {
      const piece = g.pieceIds.find((id) => byId.has(id));
      const corners = piece ? cornerList(doc, piece) : [];
      return corners.length ? { corners } : {};
    })(),
  };
}

export function splitGroups(doc: StitchDocument = useStore.getState().doc): Record<string, unknown>[] {
  return groupsOf(doc).map((g) => splitGroupInfo(doc, g));
}

/** The Indica mark as what the model asked: a line (cut, direction) or a point (start, end). */
function fromIndica(as: string): Line | Vec2 {
  const ind = getIndicated();
  if (as === "cut" || as === "direction") {
    if (!ind || !("area" in ind) || !ind.line) refuse("no_line", "p.tool.split_no_line", {}, "indicated");
    return (ind as { line: Line }).line;
  }
  if (!ind || !("point" in ind)) refuse("no_point", "p.tool.split_no_point", {}, "indicated");
  return (ind as { point: Vec2 }).point;
}

/** A plan with pieces that are no column: refused with the cut module m suggests. */
function checkBlocked(plan: SplitPlan | null, name: string): SplitPlan {
  if (!plan) return refuse("no_column", "p.tool.split_none", { name }, "id");
  if (plan.blocked.length) {
    const cuts = plan.blocked.map((b) => b.cut).filter((c): c is Line => !!c);
    refuse("not_a_column", cuts.length ? "p.tool.split_blocked_cut" : "p.tool.split_blocked", { name, n: plan.blocked.length, cuts: cuts.map(lineText).join("; ") }, "cuts");
  }
  return plan;
}

/** Lines that do not cross the shape count for nothing in module m: refused, so the model knows. */
function checkLines(o: DesignObject, cuts: Line[], directions: Line[]): void {
  const st = lineStatus(o, { cuts, directions });
  const c = st.cuts.findIndex((ok) => !ok);
  if (c >= 0) refuse("line_misses", "p.tool.split_cut_misses", { n: c + 1, line: lineText(cuts[c]) }, `cuts.${c}`);
  const d = st.directions.findIndex((ok) => !ok);
  if (d >= 0) refuse("line_misses", "p.tool.split_direction_misses", { n: d + 1, line: lineText(directions[d]) }, `directions.${d}`);
}

/** Do the objects lie on the hoop? (as read_design and the export see it) */
const insideHoop = (objs: DesignObject[]): boolean => objs.every((o) => onHoop(o));

/** A start or end off the hoop is refused while the shape is inside it (a slip); with the shape itself off
 *  the hoop it is taken (battery of 07/12: the tribal off the hoop), and the answer says inside_hoop: false. */
function inHoop(p: Vec2, field: string, shapeInside: boolean): void {
  if (!shapeInside) return;
  const h = useStore.getState().doc.hoop;
  if (p[0] < 0 || p[1] < 0 || p[0] > h.width || p[1] > h.height) refuse("outside_hoop", "p.tool.split_point_outside", { x: r2(p[0]), y: r2(p[1]) }, field);
}

const lines = (v: unknown): Line[] | undefined => (v === undefined ? undefined : (v as Line[]));

export function splitAndDirect(a: Args): Record<string, unknown> {
  if ((a.id === undefined) === (a.group === undefined)) refuse("bad_argument", "p.tool.split_id_or_group", {}, "id");
  return a.id !== undefined ? splitShape(a) : changeGroup(a);
}

function splitShape(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const id = String(a.id);
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return refuse("not_found", "p.tool.not_found", { id }, "id");
  if (o.locked) refuse("locked", "p.tool.locked", { name: o.name }, "id");
  if (o.text) refuse("not_yet", "p.tool.satin_column_text", { name: o.name }, "id");
  // a closed shape with another stitch: split as if it had the fill, in the same step (module m's asFill)
  const asFill = o.stitch.type !== "fill";
  const shapeDoc = asFill ? asFillDoc(doc, id) : doc;
  if (!shapeDoc) return refuse("not_closed", "p.tool.split_not_closed", { name: o.name }, "id");
  const shape = shapeDoc.objects.find((x) => x.id === id)!;
  if (a.unlink !== undefined) refuse("bad_argument", "p.tool.split_unlink_group", {}, "unlink");
  const cuts = [...(lines(a.cuts) ?? [])];
  const directions = [...(lines(a.directions) ?? [])];
  let start = (a.start as Vec2 | undefined) ?? null;
  let end = (a.end as Vec2 | undefined) ?? null;
  const as = a.indicated as string | undefined;
  if (as === "cut") cuts.push(fromIndica(as) as Line);
  if (as === "direction") directions.push(fromIndica(as) as Line);
  if (as === "start") start = fromIndica(as) as Vec2;
  if (as === "end") end = fromIndica(as) as Vec2;
  const inside = insideHoop([o]);
  if (start) inHoop(start, "start", inside);
  if (end) inHoop(end, "end", inside);
  checkLines(shape, cuts, directions);
  const p = { id, cuts, directions, start, end, ...(a.overlap !== undefined ? { overlap: a.overlap as number } : {}), ...(asFill ? { asFill: true } : {}) };
  const plan = checkBlocked(planSplit(doc, p), o.name);
  if (!plan.made.length) refuse("no_column", "p.tool.split_none", { name: o.name }, "id");
  const before = new Set(groupsOf(doc).map((g) => g.id));
  runCommand("m.split.apply", p);
  const now = useStore.getState().doc;
  if (now === doc) refuse("no_column", "p.tool.split_none", { name: o.name }, "id");
  const g = groupsOf(now).find((x) => !before.has(x.id))!;
  useStore.setState({ selection: g.pieceIds.filter((pid) => now.objects.some((x) => x.id === pid)), nodeSel: [] });
  const auto = plan.auto.map((i) => g.pieceIds[i]).filter(Boolean);
  const made = now.objects.filter((x) => g.pieceIds.includes(x.id) || g.linkIds.includes(x.id));
  return { columns: g.pieceIds.length, automatic_direction: auto, ...splitGroupInfo(now, g), inside_hoop: insideHoop(made), ...state() };
}

function changeGroup(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const gid = String(a.group);
  const g = groupsOf(doc).find((x) => x.id === gid);
  if (!g) return refuse("not_found", "p.tool.split_group_not_found", { group: gid }, "group");
  const as = a.indicated as string | undefined;
  const kinds = [
    a.cuts !== undefined || a.directions !== undefined || as === "cut" || as === "direction" ? "lines" : null,
    a.start !== undefined || a.end !== undefined || as === "start" || as === "end" ? "ends" : null,
    a.overlap !== undefined ? "overlap" : null,
    a.unlink === true ? "unlink" : null,
  ].filter(Boolean);
  if (kinds.length !== 1) refuse("bad_argument", kinds.length ? "p.tool.split_one_change" : "p.tool.split_nothing", {}, "group");
  const pieces = doc.objects.filter((o) => g.pieceIds.includes(o.id) || g.linkIds.includes(o.id));
  const locked = pieces.find((o) => o.locked);
  if (locked) refuse("locked", "p.tool.locked", { name: locked.name }, "group");
  const kind = kinds[0];
  if (kind === "unlink") {
    runCommand("m.split.unlink", { group: gid });
    return { unlinked: gid, objects: pieces.map((o) => o.id), ...state() };
  }
  // module m makes a group changed by hand loose instead of making it again: told, not done
  if (splitGroupState(doc, g).state !== "ok") refuse("group_edited", "p.tool.split_group_edited", { group: gid }, "group");
  const name = g.source.name;
  if (kind === "lines") {
    const cuts = [...(lines(a.cuts) ?? g.cuts)];
    const directions = [...(lines(a.directions) ?? g.rungs)];
    if (as === "cut") cuts.push(fromIndica(as) as Line);
    if (as === "direction") directions.push(fromIndica(as) as Line);
    checkLines(g.source, cuts, directions);
    checkBlocked(groupPlan(doc, g, { cuts, rungs: directions }), name);
    runCommand("m.split.edit", { group: gid, cuts, rungs: directions });
  } else if (kind === "ends") {
    let start = a.start !== undefined ? (a.start as Vec2) : g.start;
    let end = a.end !== undefined ? (a.end as Vec2) : g.end;
    if (as === "start") start = fromIndica(as) as Vec2;
    if (as === "end") end = fromIndica(as) as Vec2;
    const inside = insideHoop(pieces);
    if (start) inHoop(start, "start", inside);
    if (end) inHoop(end, "end", inside);
    checkBlocked(groupPlan(doc, g, { start, end }), name);
    runCommand("m.split.setEnds", { group: gid, start, end });
  } else {
    checkBlocked(groupPlan(doc, g, { overlap: a.overlap as number }), name);
    runCommand("m.split.setOverlap", { group: gid, overlap: a.overlap });
  }
  const now = useStore.getState().doc;
  const g2 = groupsOf(now).find((x) => x.id === gid);
  const after = g2 ? now.objects.filter((x) => g2.pieceIds.includes(x.id) || g2.linkIds.includes(x.id)) : [];
  return { changed: now !== doc, ...(g2 ? splitGroupInfo(now, g2) : { group: gid }), inside_hoop: insideHoop(after), ...state() };
}
