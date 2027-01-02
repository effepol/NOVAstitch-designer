// The node tool's actions as named commands (module 0 for module p, the human decision-maker, #317): what the
// assistant's tools read_nodes / edit_nodes ask of an object's nodes. Each one is one undo step
// (runCommand → store.commit once), its apply pure, and does what the node tool does, through the same
// functions:
//   0.nodes.move    dragging nodes (canvas/Canvas.tsx → lib/nodeOps.ts moveNodes)
//   0.nodes.add     a click on a path (Canvas.tsx insertIntoObject → lib/bezier.ts insertNode)
//   0.nodes.delete  Delete / Shift+Delete (lib/nodeOps.ts deleteSelectedNodes, keep_shape)
//   0.nodes.round   Path ▸ Effects ▸ Round corners and the corner widget (lib/shapeOps.ts roundCorners)
// All four keep gradient layers on their shapes, as the node tool does (lib/nodeActions.ts syncAll). The
// selection does not change. A node is { path, node }: the path's number in the object and the node's,
// from 0 (NodeRef's sp and ni), as read_nodes gives them.
//
// A two-rail satin pairs its rails' nodes as rungs, as the node tool keeps them: moving moves only the
// named nodes (the paired node on the other rail stays, the rung turns); adding adds the same rung on both
// rails; deleting deletes the same rung on both rails; rounding is refused (rail_satin).
// The hoop is not checked, as 0.shape.add and 0.transform do not (module p checks it).
// Refusals: a CommandError (code, field, the reason in the current language), the design as it was.
// Codes: not_found (no such object), locked, lettering (o.text: its letters are the Text panel's),
// bad_node (a path or node that is not there), bad_params (a value missing or not valid, field: its name),
// too_few_nodes, no_corner, rail_satin, split_group.

import { insertNode, nearestOnSubPath, segmentCount, segmentOf, cubicAt, vdist } from "../../lib/bezier";
import { syncAll } from "../../lib/nodeActions";
import { deleteSelectedNodes, isRailSatin, moveNodes, railMap } from "../../lib/nodeOps";
import { cornerAngles, roundCorners } from "../../lib/shapeOps";
import type { DesignObject, NodeRef, StitchDocument, SubPath, Vec2 } from "../../types";
import { CommandError, registerCommand, type Command } from "./commands";
import { t } from "./i18n";

const fail = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);
const isIndex = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** A node of an object: its path's number and its own, from 0. */
export interface NodeAt {
  path: number;
  node: number;
}

/** The object whose nodes change: found, not locked, not a lettering (its letters are the Text panel's). */
function editable(d: StitchDocument, id: unknown): DesignObject {
  if (typeof id !== "string" || !id) return fail("bad_params", "core.cmd.bad_params", { field: "id" }, "id");
  const o = d.objects.find((x) => x.id === id);
  if (!o) return fail("not_found", "core.cmd.not_found", { id }, "id");
  if (o.locked) fail("locked", "core.cmd.locked", { name: o.name }, "id");
  if (o.text) fail("lettering", "core.cmd.nodes_text", { name: o.name }, "id");
  return o;
}

/** A path of the object (field: where it was named). */
function pathOf(o: DesignObject, path: unknown, field: string): number {
  if (!isIndex(path) || path >= o.paths.length) fail("bad_node", "core.cmd.no_path", { path: String(path), name: o.name, count: o.paths.length }, field);
  return path as number;
}

/** The nodes named, each once, as NodeRefs; a path or node that is not there is refused (bad_node). */
function nodesOf(o: DesignObject, nodes: unknown): NodeRef[] {
  if (!Array.isArray(nodes) || !nodes.length) fail("bad_params", "core.cmd.bad_params", { field: "nodes" }, "nodes");
  const seen = new Set<string>();
  const out: NodeRef[] = [];
  for (const x of nodes as unknown[]) {
    const a = x as Partial<NodeAt> | null;
    if (!a || typeof a !== "object") return fail("bad_params", "core.cmd.bad_params", { field: "nodes" }, "nodes");
    const si = pathOf(o, a.path, "nodes");
    const n = o.paths[si].nodes.length;
    if (!isIndex(a.node) || a.node >= n) fail("bad_node", "core.cmd.no_node", { node: String(a.node), path: si, count: n }, "nodes");
    const k = `${si}/${a.node}`;
    if (!seen.has(k)) out.push({ id: o.id, sp: si, ni: a.node as number });
    seen.add(k);
  }
  return out;
}

const replaced = (d: StitchDocument, o: DesignObject): StitchDocument => ({ ...d, objects: d.objects.map((x) => (x.id === o.id ? o : x)) });

// ---------------------------------------------------------------------------
// 0.nodes.move

export interface NodesMoveParams {
  id: string;
  nodes: NodeAt[];
  /** Exactly one of: by [dx, dy] mm, or to [x, y] mm (one node only). The handles move with their node. */
  by?: Vec2;
  to?: Vec2;
}

function nodesMove(d: StitchDocument, p: NodesMoveParams): StitchDocument {
  const o = editable(d, p?.id);
  const sel = nodesOf(o, p.nodes);
  if ((p.by === undefined) === (p.to === undefined)) fail("bad_params", "core.cmd.by_or_to", {}, "by");
  let by: Vec2;
  if (p.to !== undefined) {
    if (!isPoint(p.to)) fail("bad_params", "core.cmd.bad_params", { field: "to" }, "to");
    if (sel.length !== 1) fail("bad_params", "core.cmd.to_one_node", {}, "to");
    const at = o.paths[sel[0].sp].nodes[sel[0].ni].p;
    by = [p.to[0] - at[0], p.to[1] - at[1]];
  } else {
    if (!isPoint(p.by)) fail("bad_params", "core.cmd.bad_params", { field: "by" }, "by");
    by = p.by!;
  }
  if (by[0] === 0 && by[1] === 0) return d;
  return syncAll(d, moveNodes(d, sel, by));
}

// ---------------------------------------------------------------------------
// 0.nodes.add

export interface NodesAddParams {
  id: string;
  path: number;
  /** The segment from node `segment` to the next; with `t`, the point at that fraction (strictly 0–1). */
  segment?: number;
  t?: number;
  /** Or the point of the path nearest this one (mm); with `segment` too, of that segment only. */
  at?: Vec2;
}

/** The point of a path nearest `point`: its segment, its fraction, how far (mm). Pure (lib/bezier.ts nearestOnSubPath). */
export function nearestOnPath(sp: SubPath, point: Vec2): { segment: number; t: number; distance: number } | null {
  const r = nearestOnSubPath(sp, point);
  return r ? { segment: r.seg, t: r.t, distance: r.d } : null;
}

function nearestOnSegment(sp: SubPath, seg: number, q: Vec2): { segment: number; t: number } {
  const c = segmentOf(sp, seg);
  let best = { t: 0.5, d: Infinity };
  for (let k = 1; k < 200; k++) {
    const tt = k / 200;
    const dd = vdist(cubicAt(c, tt), q);
    if (dd < best.d) best = { t: tt, d: dd };
  }
  for (let step = 1 / 400; step > 1e-7; step /= 2) {
    for (const tt of [best.t - step, best.t + step]) {
      if (tt <= 0 || tt >= 1) continue;
      const dd = vdist(cubicAt(c, tt), q);
      if (dd < best.d) best = { t: tt, d: dd };
    }
  }
  return { segment: seg, t: best.t };
}

/** Where 0.nodes.add puts the node: its segment and fraction; the new node is number segment + 1. */
export function nodesAddPlace(d: StitchDocument, p: NodesAddParams): { path: number; segment: number; t: number; index: number } {
  const o = editable(d, p?.id);
  const si = pathOf(o, p.path, "path");
  const sp = o.paths[si];
  const count = segmentCount(sp);
  if (p.segment !== undefined && (!isIndex(p.segment) || p.segment >= count)) fail("bad_node", "core.cmd.no_segment", { segment: String(p.segment), path: si, count }, "segment");
  if ((p.t === undefined) === (p.at === undefined)) fail("bad_params", "core.cmd.t_or_at", {}, "t");
  let seg: number;
  let tt: number;
  if (p.t !== undefined) {
    if (p.segment === undefined) fail("bad_params", "core.cmd.bad_params", { field: "segment" }, "segment");
    if (!isNum(p.t) || p.t <= 0 || p.t >= 1) fail("bad_params", "core.cmd.t_inside", {}, "t");
    seg = p.segment!;
    tt = p.t!;
  } else {
    if (!isPoint(p.at)) fail("bad_params", "core.cmd.bad_params", { field: "at" }, "at");
    const one = p.segment !== undefined ? nearestOnSegment(sp, p.segment, p.at!) : nearestOnPath(sp, p.at!);
    if (!one) return fail("bad_params", "core.cmd.bad_params", { field: "at" }, "at");
    seg = one.segment;
    tt = one.t;
    // on a node: nothing to add there
    if (tt <= 1e-6 || tt >= 1 - 1e-6) fail("bad_params", "core.cmd.t_inside", {}, "at");
  }
  return { path: si, segment: seg, t: tt, index: seg + 1 };
}

function nodesAdd(d: StitchDocument, p: NodesAddParams): StitchDocument {
  const where = nodesAddPlace(d, p);
  const o = d.objects.find((x) => x.id === p.id)!;
  const si = where.path;
  const paths = [...o.paths];
  paths[si] = insertNode(paths[si], where.segment, where.t).sp;
  const pair = isRailSatin(o) ? railMap(o.paths[0], o.paths[1]) : null;
  if (isRailSatin(o) && !pair) fail("rail_satin", "core.cmd.rails_unpaired", { name: o.name }, "id");
  // the same rung on the other rail, as the node tool adds it (the pairing is its own inverse)
  if (pair) paths[1 - si] = insertNode(paths[1 - si], pair.seg(where.segment), pair.rev ? 1 - where.t : where.t).sp;
  return syncAll(d, replaced(d, { ...o, paths }));
}

// ---------------------------------------------------------------------------
// 0.nodes.delete

export interface NodesDeleteParams {
  id: string;
  nodes: NodeAt[];
  /** As Shift+Delete: the curve is made again as near as it can to the one before (false: Delete). */
  keep_shape?: boolean;
}

function nodesDelete(d: StitchDocument, p: NodesDeleteParams): StitchDocument {
  const o = editable(d, p?.id);
  const sel = nodesOf(o, p.nodes);
  if (p.keep_shape !== undefined && typeof p.keep_shape !== "boolean") fail("bad_params", "core.cmd.bad_params", { field: "keep_shape" }, "keep_shape");
  const rails = isRailSatin(o);
  if (rails && !railMap(o.paths[0], o.paths[1])) fail("rail_satin", "core.cmd.rails_unpaired", { name: o.name }, "id");
  // a two-rail satin loses the same rungs on both rails: count them on rail 0
  const per = new Map<number, Set<number>>();
  if (rails) {
    const map = railMap(o.paths[0], o.paths[1])!;
    const n = o.paths[0].nodes.length;
    per.set(0, new Set(sel.map((r) => (r.sp === 0 ? r.ni : map.at(r.ni) % n))));
  } else for (const r of sel) per.set(r.sp, (per.get(r.sp) ?? new Set()).add(r.ni));
  // never the path or the object: too few nodes left is refused
  for (const [si, set] of per) {
    const sp = o.paths[si];
    if (sp.nodes.length - set.size < (sp.closed ? 3 : 2)) fail("too_few_nodes", sp.closed ? "core.cmd.too_few_closed" : "core.cmd.too_few_open", { name: o.name }, "nodes");
  }
  return syncAll(d, deleteSelectedNodes(d, sel, !!p.keep_shape).doc);
}

// ---------------------------------------------------------------------------
// 0.nodes.round

export type RoundStyle = "round" | "inverted" | "chamfer";

export interface NodesRoundParams {
  id: string;
  /** Exactly one of: these corners, or all of them (every path; as the widget with Shift, and Round corners). */
  nodes?: NodeAt[];
  all?: true;
  /** mm, > 0; less where a segment is too short, as Filum does (roundPlan says how much). */
  radius: number;
  /** "round" when not given (the widget's first style). */
  style?: RoundStyle;
}

/** One corner of 0.nodes.round: the radius asked and the one it gets (0: not rounded, and why). */
export interface RoundCorner {
  path: number;
  node: number;
  /** How much the line turns there, degrees (0 at an open path's ends). */
  turn_deg: number;
  asked: number;
  /** mm, rounded to 0.01; less than asked where a segment is too short. */
  used: number;
  why?: "straight" | "short";
}

/** The corners the widget rounds: a turn of at least 2°, not a fold straight back. */
const MIN_TURN_DEG = 2;

function segLen(sp: SubPath, s: number): number {
  const c = segmentOf(sp, s);
  let L = 0;
  let prev = c[0];
  for (let k = 1; k <= 64; k++) {
    const q = cubicAt(c, k / 64);
    L += vdist(prev, q);
    prev = q;
  }
  return L;
}

/** As roundCorners measures it (lib/shapeOps.ts): each asked node, its turn, the radius it gets. */
function cornersOf(sp: SubPath, si: number, asked: Set<number>, r: number, style: RoundStyle): RoundCorner[] {
  const turn = cornerAngles(sp);
  const count = segmentCount(sp);
  const out: RoundCorner[] = [];
  for (const k of [...asked].sort((a, b) => a - b)) {
    const phi = turn[k];
    const turn_deg = Number.isFinite(phi) ? Math.round(((phi * 180) / Math.PI) * 10) / 10 : 0;
    const c: RoundCorner = { path: si, node: k, turn_deg, asked: r, used: 0 };
    if (!(phi >= (MIN_TURN_DEG * Math.PI) / 180) || phi > Math.PI - 1e-3 || sp.nodes.length < 3) {
      out.push({ ...c, why: "straight" });
      continue;
    }
    const inS = k > 0 ? k - 1 : count - 1;
    const want = style === "round" ? r * Math.tan(phi / 2) : r;
    const tt = Math.min(want, segLen(sp, inS) * 0.5, segLen(sp, k) * 0.5);
    if (tt < 1e-4) {
      out.push({ ...c, why: "short" });
      continue;
    }
    const used = style === "round" ? tt / Math.tan(phi / 2) : tt;
    out.push({ ...c, used: Math.round(used * 100) / 100 });
  }
  return out;
}

function roundCheck(d: StitchDocument, p: NodesRoundParams): { o: DesignObject; per: Map<number, Set<number>>; style: RoundStyle } {
  const o = editable(d, p?.id);
  if (isRailSatin(o)) fail("rail_satin", "core.cmd.round_rails", { name: o.name }, "id");
  // module p refuses them before; checked here too for any other caller
  if ((d.nova?.splitGroups ?? []).some((g) => g.pieceIds.includes(o.id) || g.linkIds.includes(o.id))) fail("split_group", "core.cmd.round_split", { name: o.name }, "id");
  if (!isNum(p.radius) || p.radius <= 0) fail("bad_params", "core.cmd.radius_positive", {}, "radius");
  const style = p.style ?? "round";
  if (!["round", "inverted", "chamfer"].includes(style)) fail("bad_params", "core.cmd.bad_params", { field: "style" }, "style");
  if (p.all !== undefined && p.all !== true) fail("bad_params", "core.cmd.bad_params", { field: "all" }, "all");
  if ((p.nodes === undefined) === (p.all === undefined)) fail("bad_params", "core.cmd.nodes_or_all", {}, "nodes");
  const per = new Map<number, Set<number>>();
  if (p.all) o.paths.forEach((sp, si) => per.set(si, new Set(sp.nodes.map((_, k) => k))));
  else for (const r of nodesOf(o, p.nodes)) per.set(r.sp, (per.get(r.sp) ?? new Set()).add(r.ni));
  return { o, per, style };
}

/**
 * What 0.nodes.round will do (pure): every node asked (with all, every node of every path), the turn there,
 * the radius asked and the radius used after the reduction; used 0 = not rounded, why "straight" (no
 * corner there) or "short" (no room). Refused as the command is (no_corner when nothing would be rounded).
 */
export function roundPlan(d: StitchDocument, p: NodesRoundParams): RoundCorner[] {
  const { o, per, style } = roundCheck(d, p);
  const plan: RoundCorner[] = [];
  for (const [si, set] of [...per].sort((a, b) => a[0] - b[0])) plan.push(...cornersOf(o.paths[si], si, set, p.radius, style));
  if (!plan.some((c) => c.used > 0)) fail("no_corner", "core.cmd.no_corner", { name: o.name }, p.all ? "radius" : "nodes");
  return plan;
}

function nodesRound(d: StitchDocument, p: NodesRoundParams): StitchDocument {
  const plan = roundPlan(d, p);
  const { o, per, style } = roundCheck(d, p);
  const paths = o.paths.map((sp, si) => {
    const set = per.get(si);
    if (!set || !plan.some((c) => c.path === si && c.used > 0)) return sp;
    return roundCorners(sp, sp.nodes.map((_, k) => (set.has(k) ? p.radius : 0)), style, MIN_TURN_DEG);
  });
  return syncAll(d, replaced(d, { ...o, paths }));
}

// ---------------------------------------------------------------------------

export const NODE_COMMANDS: Command<never>[] = [
  { id: "0.nodes.move", label: { it: "Sposta nodi", en: "Move nodes" }, apply: nodesMove },
  { id: "0.nodes.add", label: { it: "Aggiungi nodo", en: "Add node" }, apply: nodesAdd },
  { id: "0.nodes.delete", label: { it: "Elimina nodi", en: "Delete nodes" }, apply: nodesDelete },
  { id: "0.nodes.round", label: { it: "Arrotonda angoli", en: "Round corners" }, apply: nodesRound },
] as unknown as Command<never>[];

/** Registers the commands; returns the function that removes them. */
export function installNodeCommands(): () => void {
  const offs = NODE_COMMANDS.map((c) => registerCommand(c));
  return () => offs.forEach((off) => off());
}
