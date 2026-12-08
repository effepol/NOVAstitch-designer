// The node tool's actions as named commands (module 0 for module p, Signor Poletti, #317): what the
// assistant's tools read_nodes / edit_nodes ask of an object's nodes. Each one is one undo step
// (runCommand → store.commit once) and does what the node tool does, through the same functions:
//   0.nodes.move    dragging nodes (canvas/Canvas.tsx → lib/nodeOps.ts moveNodes)
//   0.nodes.add     a click on a path (Canvas.tsx insertIntoObject → lib/bezier.ts insertNode)
//   0.nodes.delete  Delete / Shift+Delete (lib/nodeOps.ts deleteSelectedNodes, keepShape)
//   0.nodes.round   Path ▸ Effects ▸ Round corners and the corner widget (lib/shapeOps.ts roundCorners)
// All four keep gradient layers on their shapes, as the node tool does (lib/nodeActions.ts syncAll).
// Nodes are named by path and number, as read_nodes gives them (path 0 first, node 0 first).
//
// A two-rail satin pairs its rails' nodes as rungs, as the node tool keeps them: moving moves only the
// named nodes (the paired node on the other rail stays, the rung turns); adding adds the same rung on both
// rails; deleting deletes the same rung on both rails; rounding is refused (it would break the pairs).
// The hoop is not checked, as 0.shape.add and 0.transform do not: the bridge says whether the object is
// still inside. A request that cannot be done throws a CommandError and the design is not changed.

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

/** The object whose nodes change: found, not locked, not a lettering (its letters are the Text panel's). */
function editable(d: StitchDocument, id: unknown): DesignObject {
  if (typeof id !== "string" || !id) return fail("bad_params", "core.cmd.bad_params", { field: "id" }, "id");
  const o = d.objects.find((x) => x.id === id);
  if (!o) return fail("not_found", "core.cmd.not_found", { id }, "id");
  if (o.locked) fail("locked", "core.cmd.locked", { name: o.name }, "id");
  if (o.text) fail("not_supported", "core.cmd.nodes_text", { name: o.name }, "id");
  return o;
}

function pathOf(o: DesignObject, path: unknown): number {
  const si = path ?? 0;
  if (!isIndex(si) || si >= o.paths.length) fail("not_found", "core.cmd.no_path", { path: String(path), name: o.name, count: o.paths.length }, "path");
  return si as number;
}

/** The nodes named on path `si`, each once; a node that is not there is refused. */
function nodesOf(o: DesignObject, si: number, nodes: unknown): number[] {
  if (!Array.isArray(nodes) || !nodes.length) fail("bad_params", "core.cmd.bad_params", { field: "nodes" }, "nodes");
  const n = o.paths[si].nodes.length;
  for (const k of nodes as unknown[]) if (!isIndex(k) || k >= n) fail("not_found", "core.cmd.no_node", { node: String(k), path: si, count: n }, "nodes");
  return [...new Set(nodes as number[])].sort((a, b) => a - b);
}

const refs = (o: DesignObject, si: number, list: number[]): NodeRef[] => list.map((ni) => ({ id: o.id, sp: si, ni }));
const replaced = (d: StitchDocument, o: DesignObject): StitchDocument => ({ ...d, objects: d.objects.map((x) => (x.id === o.id ? o : x)) });

// ---------------------------------------------------------------------------
// 0.nodes.move

export interface NodesMoveParams {
  id: string;
  /** The path of the object (read_nodes' number); 0 when not given. */
  path?: number;
  nodes: number[];
  /** Exactly one of: by [dx, dy] mm, or to [x, y] mm (one node only). The handles move with their node. */
  by?: Vec2;
  to?: Vec2;
}

function nodesMove(d: StitchDocument, p: NodesMoveParams): StitchDocument {
  const o = editable(d, p?.id);
  const si = pathOf(o, p.path);
  const list = nodesOf(o, si, p.nodes);
  if ((p.by === undefined) === (p.to === undefined)) fail("bad_params", "core.cmd.by_or_to", {}, "by");
  let by: Vec2;
  if (p.to !== undefined) {
    if (!isPoint(p.to)) fail("bad_params", "core.cmd.bad_params", { field: "to" }, "to");
    if (list.length !== 1) fail("bad_params", "core.cmd.to_one_node", {}, "to");
    const at = o.paths[si].nodes[list[0]].p;
    by = [p.to[0] - at[0], p.to[1] - at[1]];
  } else {
    if (!isPoint(p.by)) fail("bad_params", "core.cmd.bad_params", { field: "by" }, "by");
    by = p.by!;
  }
  if (by[0] === 0 && by[1] === 0) return d;
  return syncAll(d, moveNodes(d, refs(o, si, list), by));
}

// ---------------------------------------------------------------------------
// 0.nodes.add

export interface NodesAddParams {
  id: string;
  path?: number;
  /** The segment from node `segment` to the next; with `t` (0–1, inside), the point at that fraction. */
  segment?: number;
  t?: number;
  /** Or the point of the path nearest this one (mm); with `segment`, on that segment only. */
  at?: Vec2;
}

/** Where 0.nodes.add puts the node: its segment and fraction; the new node is number segment + 1. */
export function nodesAddPlace(d: StitchDocument, p: NodesAddParams): { path: number; segment: number; t: number; index: number } {
  const o = editable(d, p?.id);
  const si = pathOf(o, p.path);
  const sp = o.paths[si];
  const count = segmentCount(sp);
  if (p.segment !== undefined && (!isIndex(p.segment) || p.segment >= count)) fail("not_found", "core.cmd.no_segment", { segment: String(p.segment), path: si, count }, "segment");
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
    const one = p.segment !== undefined ? nearestOnSegment(sp, p.segment, p.at!) : nearestOnSubPath(sp, p.at!);
    if (!one) return fail("bad_params", "core.cmd.bad_params", { field: "at" }, "at");
    seg = one.seg;
    tt = one.t;
    // on a node: nothing to add there
    if (tt <= 1e-6 || tt >= 1 - 1e-6) fail("bad_params", "core.cmd.t_inside", {}, "at");
  }
  return { path: si, segment: seg, t: tt, index: seg + 1 };
}

function nearestOnSegment(sp: SubPath, seg: number, q: Vec2): { seg: number; t: number } {
  const c = segmentOf(sp, seg);
  let best = { t: 0.5, d: Infinity };
  for (let k = 1; k < 200; k++) {
    const tt = k / 200;
    const dd = vdist(cubicAt(c, tt), q);
    if (dd < best.d) best = { t: tt, d: dd };
  }
  // refine
  for (let step = 1 / 400; step > 1e-7; step /= 2) {
    for (const tt of [best.t - step, best.t + step]) {
      if (tt <= 0 || tt >= 1) continue;
      const dd = vdist(cubicAt(c, tt), q);
      if (dd < best.d) best = { t: tt, d: dd };
    }
  }
  return { seg, t: best.t };
}

function nodesAdd(d: StitchDocument, p: NodesAddParams): StitchDocument {
  const where = nodesAddPlace(d, p);
  const o = d.objects.find((x) => x.id === p.id)!;
  const si = where.path;
  const paths = [...o.paths];
  paths[si] = insertNode(paths[si], where.segment, where.t).sp;
  const pair = isRailSatin(o) ? railMap(o.paths[0], o.paths[1]) : null;
  // the same rung on the other rail, as the node tool adds it (the pairing is its own inverse)
  if (pair) paths[1 - si] = insertNode(paths[1 - si], pair.seg(where.segment), pair.rev ? 1 - where.t : where.t).sp;
  return syncAll(d, replaced(d, { ...o, paths }));
}

// ---------------------------------------------------------------------------
// 0.nodes.delete

export interface NodesDeleteParams {
  id: string;
  path?: number;
  nodes: number[];
  /** As Shift+Delete: the curve is made again as near as it can to the one before. */
  keepShape?: boolean;
}

function nodesDelete(d: StitchDocument, p: NodesDeleteParams): StitchDocument {
  const o = editable(d, p?.id);
  const si = pathOf(o, p.path);
  const list = nodesOf(o, si, p.nodes);
  const sp = o.paths[si];
  const left = sp.nodes.length - list.length;
  const min = sp.closed ? 3 : 2;
  // too few would make the path (or the rail pair) go: refused, the node tool's Delete would drop it
  if (left < min) fail("too_few_nodes", sp.closed ? "core.cmd.too_few_closed" : "core.cmd.too_few_open", { name: o.name }, "nodes");
  if (isRailSatin(o) && !railMap(o.paths[0], o.paths[1])) fail("not_supported", "core.cmd.rails_unpaired", { name: o.name }, "id");
  if (p.keepShape !== undefined && typeof p.keepShape !== "boolean") fail("bad_params", "core.cmd.bad_params", { field: "keepShape" }, "keepShape");
  return syncAll(d, deleteSelectedNodes(d, refs(o, si, list), !!p.keepShape).doc);
}

// ---------------------------------------------------------------------------
// 0.nodes.round

export type RoundStyle = "round" | "inverted" | "chamfer";

export interface NodesRoundParams {
  id: string;
  /** With `nodes`: the path; with `all`: every path of the object. */
  path?: number;
  /** Exactly one of: these corners, or all of them (as the widget with Shift, and Round corners). */
  nodes?: number[];
  all?: boolean;
  /** mm; less where a segment is too short, as Filum does (nodesRoundReport says how much). */
  radius: number;
  style?: RoundStyle;
}

/** The corners the widget rounds: a turn of at least 2°, not a straight-back fold. */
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

/** The radius each named corner gets (mm, rounded to 0.01): less than asked where a segment is too short. */
function radiiUsed(sp: SubPath, wanted: number[], style: RoundStyle): { node: number; asked: number; used: number }[] {
  const turn = cornerAngles(sp);
  const n = sp.nodes.length;
  const count = segmentCount(sp);
  const out: { node: number; asked: number; used: number }[] = [];
  for (let k = 0; k < n; k++) {
    const r = wanted[k] ?? 0;
    const phi = turn[k];
    if (!(r > 0) || !(phi >= (MIN_TURN_DEG * Math.PI) / 180) || phi > Math.PI - 1e-3) continue;
    const inS = k > 0 ? k - 1 : count - 1;
    const want = style === "round" ? r * Math.tan(phi / 2) : r;
    const tt = Math.min(want, segLen(sp, inS) * 0.5, segLen(sp, k) * 0.5);
    if (tt < 1e-4) continue;
    const used = style === "round" ? tt / Math.tan(phi / 2) : tt;
    out.push({ node: k, asked: r, used: Math.round(used * 100) / 100 });
  }
  return out;
}

function roundPlan(d: StitchDocument, p: NodesRoundParams): { o: DesignObject; paths: SubPath[]; corners: { path: number; node: number; asked: number; used: number }[] } {
  const o = editable(d, p?.id);
  if (isRailSatin(o)) fail("not_supported", "core.cmd.round_rails", { name: o.name }, "id");
  if ((d.nova?.splitGroups ?? []).some((g) => g.pieceIds.includes(o.id) || g.linkIds.includes(o.id))) fail("not_supported", "core.cmd.round_split", { name: o.name }, "id");
  if (!isNum(p.radius) || p.radius <= 0) fail("bad_params", "core.cmd.radius_positive", {}, "radius");
  const style = p.style ?? "round";
  if (!["round", "inverted", "chamfer"].includes(style)) fail("bad_params", "core.cmd.bad_params", { field: "style" }, "style");
  if ((p.nodes === undefined) === (p.all === undefined || p.all === false)) fail("bad_params", "core.cmd.nodes_or_all", {}, "nodes");
  const corners: { path: number; node: number; asked: number; used: number }[] = [];
  let paths: SubPath[];
  if (p.all) {
    paths = o.paths.map((sp, si) => {
      if (sp.nodes.length < 2) return sp;
      for (const c of radiiUsed(sp, sp.nodes.map(() => p.radius), style)) corners.push({ path: si, ...c });
      return roundCorners(sp, p.radius, style, MIN_TURN_DEG);
    });
  } else {
    const si = pathOf(o, p.path);
    const list = nodesOf(o, si, p.nodes);
    const sp = o.paths[si];
    const radii = sp.nodes.map((_, k) => (list.includes(k) ? p.radius : 0));
    for (const c of radiiUsed(sp, radii, style)) corners.push({ path: si, ...c });
    paths = o.paths.map((x, i) => (i === si ? roundCorners(sp, radii, style, MIN_TURN_DEG) : x));
  }
  // nothing to round: no corner there, or none with room for any radius
  if (!corners.length || paths.every((x, i) => x === o.paths[i])) fail("nothing_to_round", "core.cmd.nothing_to_round", { name: o.name }, p.all ? "radius" : "nodes");
  return { o, paths, corners };
}

/** What 0.nodes.round will do: every corner it rounds, the radius asked and the radius it gets. */
export function nodesRoundReport(d: StitchDocument, p: NodesRoundParams): { path: number; node: number; asked: number; used: number }[] {
  return roundPlan(d, p).corners;
}

function nodesRound(d: StitchDocument, p: NodesRoundParams): StitchDocument {
  const { o, paths } = roundPlan(d, p);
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
