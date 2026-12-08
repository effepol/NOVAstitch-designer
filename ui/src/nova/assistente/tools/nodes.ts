// Module p, after phase 4: read_nodes and edit_nodes, the node tool from the chat (Signor Poletti, #317;
// module 0's commands 0.nodes.*, #342). read_nodes reads an object's paths and nodes (changes nothing);
// edit_nodes does one action per call, one Undo step: move, add, delete, or round corners with a radius.
// The radius used at every corner is said (module 0's roundPlan: a short segment makes it smaller), never
// changed in silence. Refused here, before module 0, with the reason: a piece of a «Dividi e dirigi» group
// (its columns are made from the group's shape: split_and_direct changes them), and nodes moved off the hoop.
// Nodes are named { path, node } as read_nodes gives them; indicated: true takes the user's Indica point
// (tool I): the place for add, the nearest node of the object for the other actions.

import { useStore } from "../../../store";
import { handlesCollinear, isRailSatin } from "../../../lib/nodeOps";
import { cornerAngles } from "../../../lib/shapeOps";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import { nodesAddPlace, roundPlan, type NodeAt, type NodesRoundParams } from "../../core/nodeCommands";
import { getIndicated } from "../indica";
import { boxOf } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2): Vec2 => [r2(p[0]), r2(p[1])];

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

function objectOf(doc: StitchDocument, id: unknown): DesignObject {
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return refuse("not_found", "p.tool.not_found", { id: String(id) }, "id");
  return o;
}

const groupOf = (doc: StitchDocument, id: string) => (doc.nova?.splitGroups ?? []).find((g) => g.pieceIds.includes(id) || g.linkIds.includes(id));

const insideHoop = (doc: StitchDocument, o: DesignObject | undefined): boolean => {
  if (!o) return true;
  const h = doc.hoop;
  return o.paths.every((sp) => sp.nodes.every((n) => n.p[0] >= -1e-6 && n.p[1] >= -1e-6 && n.p[0] <= h.width + 1e-6 && n.p[1] <= h.height + 1e-6));
};

/** The nodes of every path: where, corner or smooth, and how much the line turns there. */
function pathsOf(o: DesignObject) {
  return o.paths.map((sp, path) => {
    const turn = cornerAngles(sp);
    return {
      path,
      closed: !!sp.closed,
      nodes: sp.nodes.map((n, node) => ({
        node,
        at: pt(n.p),
        kind: handlesCollinear(n) ? "smooth" : "corner",
        turn_deg: Number.isFinite(turn[node]) ? r1((turn[node] * 180) / Math.PI) : null,
      })),
    };
  });
}

export function readNodes(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const o = objectOf(doc, a.id);
  const g = groupOf(doc, o.id);
  return {
    id: o.id,
    name: o.name,
    stitch: o.stitch.type,
    locked: !!o.locked,
    ...(o.text ? { lettering: true } : {}),
    ...(isRailSatin(o) ? { rail_satin: true } : {}),
    ...(g ? { split_group: g.id } : {}),
    box: boxOf(o),
    paths: pathsOf(o),
  };
}

/** The user's Indica point; none is refused. */
function indicatedPoint(): Vec2 {
  const ind = getIndicated();
  if (!ind || !("point" in ind)) return refuse("no_point", "p.tool.nodes_no_point", {}, "indicated");
  return ind.point;
}

/** The node of the object nearest to p. */
function nearestNode(o: DesignObject, p: Vec2): NodeAt {
  let best: NodeAt = { path: 0, node: 0 };
  let dist = Infinity;
  o.paths.forEach((sp, path) =>
    sp.nodes.forEach((n, node) => {
      const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1]);
      if (d < dist) [best, dist] = [{ path, node }, d];
    }),
  );
  return best;
}

const ACTIONS = ["move", "add", "delete", "round"] as const;
/** The arguments each action takes, beside id, action and indicated. */
const TAKES: Record<(typeof ACTIONS)[number], string[]> = {
  move: ["nodes", "by", "to"],
  add: ["path", "segment", "t", "at"],
  delete: ["nodes", "keep_shape"],
  round: ["nodes", "all", "radius", "style"],
};

export function editNodes(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const o = objectOf(doc, a.id);
  const action = a.action as (typeof ACTIONS)[number];
  for (const k of Object.keys(a)) if (!["id", "action", "indicated", ...TAKES[action]].includes(k)) refuse("bad_argument", "p.tool.nodes_not_for", { field: k, action }, k);
  const g = groupOf(doc, o.id);
  if (g) refuse("split_group", "p.tool.nodes_split_group", { name: o.name, group: g.id }, "id");

  const p: Args = { id: o.id };
  for (const k of TAKES[action]) if (a[k] !== undefined) p[k] = a[k];
  if (a.indicated === true) {
    const at = indicatedPoint();
    if (action === "add") {
      if (p.at !== undefined || p.t !== undefined) refuse("bad_argument", "p.tool.nodes_indicated_or", { field: p.at !== undefined ? "at" : "t" }, "indicated");
      p.at = at;
    } else {
      if (p.nodes !== undefined || p.all !== undefined) refuse("bad_argument", "p.tool.nodes_indicated_or", { field: p.nodes !== undefined ? "nodes" : "all" }, "indicated");
      p.nodes = [nearestNode(o, at)];
    }
  }

  // what the step will be, told before it is done (module 0's pure functions refuse as the command would)
  const added = action === "add" ? nodesAddPlace(doc, p as never) : null;
  const plan = action === "round" ? roundPlan(doc, p as unknown as NodesRoundParams) : null;
  const wasInside = insideHoop(doc, o);
  if (action === "move") {
    // a node moved off the hoop is refused; one already off it may move back
    const by = p.by as Vec2 | undefined;
    for (const n of (p.nodes as NodeAt[] | undefined) ?? []) {
      const at = o.paths[n.path]?.nodes[n.node]?.p;
      if (!at) continue; // module 0 refuses it
      const to: Vec2 = by ? [at[0] + by[0], at[1] + by[1]] : (p.to as Vec2);
      const h = doc.hoop;
      if (to && (to[0] < 0 || to[1] < 0 || to[0] > h.width || to[1] > h.height)) refuse("outside_hoop", "p.tool.nodes_outside", { x: r2(to[0]), y: r2(to[1]) }, by ? "by" : "to");
    }
  }

  runCommand(`0.nodes.${action}`, p);
  const now = useStore.getState().doc;
  const after = now.objects.find((x) => x.id === o.id);
  const out: Record<string, unknown> = { id: o.id, action, changed: now !== doc };
  if (added) out.new_node = { path: added.path, node: added.index };
  if (plan) {
    const corners = plan.filter((c) => c.used > 0 || p.all !== true || c.why === "short");
    out.corners = corners.map((c) => ({ path: c.path, node: c.node, turn_deg: r1(c.turn_deg), asked: c.asked, used: r2(c.used), ...(c.why ? { why: c.why } : {}) }));
    const smaller = corners.filter((c) => c.used > 0 && c.used < c.asked - 1e-6);
    const skipped = corners.filter((c) => c.used === 0);
    if (smaller.length || skipped.length)
      out.note = [
        smaller.length ? t("p.tool.nodes_radius_smaller", { n: smaller.length, list: smaller.map((c) => `${c.path}/${c.node}: ${r2(c.used)}`).join(", ") }) : "",
        skipped.length ? t("p.tool.nodes_radius_skipped", { n: skipped.length }) : "",
      ]
        .filter(Boolean)
        .join(" ");
  }
  if (after) {
    out.box = boxOf(after);
    out.nodes = after.paths.map((sp) => sp.nodes.length);
    out.inside_hoop = insideHoop(now, after);
    if (wasInside && !out.inside_hoop) out.warning = t("p.tool.nodes_left_hoop", { name: after.name });
  }
  return { ...out, ...state() };
}
