// The node tool's actions as named commands (module 0 for module p, #317): 0.nodes.move, 0.nodes.add,
// 0.nodes.delete, 0.nodes.round. For every command: one undo step, one undo gives the design back, and the
// same design as the node tool's own action. Refusals leave the design and the undo steps as they were.
// The tests module p asked for: a rectangle's 4 corners rounded with 3 mm (8 nodes, the same box, one undo
// step); roundPlan on a 10 × 4 rectangle with 5 mm (used 2); a node moved with by and with to; a node added
// in the middle of a segment (the same shape, number segment + 1); a node deleted with keep_shape; every
// refusal code, with the design as it was. The selection does not change.

import { check, done } from "./testkit";
import { useStore, emptyDoc } from "../../store";
import { defaultStitch, objectBounds } from "../../lib/geometry";
import { flattenSubPath, insertNode } from "../../lib/bezier";
import { syncAll } from "../../lib/nodeActions";
import { deleteSelectedNodes, moveNodes } from "../../lib/nodeOps";
import { roundCorners } from "../../lib/shapeOps";
import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { CommandError, getCommand, runCommand } from "./commands";
import { installNodeCommands, nearestOnPath, nodesAddPlace, roundPlan } from "./nodeCommands";
import { blankObject, shapeToolObject } from "./filumObjects";
import { setLanguage } from "./i18n";

setLanguage("it");
const off = installNodeCommands();
const IDS = ["0.nodes.move", "0.nodes.add", "0.nodes.delete", "0.nodes.round"];
check(IDS.every((id) => !!getCommand(id)), "the four commands are registered");

const S = () => useStore.getState();
const json = (d: StitchDocument) => JSON.stringify(d);
const so = { kind: "rect" as const, radius: 0, sides: 6, inner: 0.5 };

// a rectangle (fill), a V (satin on one path), a two-rail satin, a locked square, a lettering
function start(): StitchDocument {
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const add = (d: StitchDocument, o: DesignObject) => ({ ...d, objects: [...d.objects, o] });
  let d = add(d0, blankObject(d0, [shapeToolObject("rect", { x: 10, y: 10, w: 40, h: 20 }, so).path], defaultStitch("fill"), "Rettangolo", "t1", "re"));
  d = add(d, blankObject(d, [{ closed: false, nodes: [{ p: [60, 10] }, { p: [70, 40] }, { p: [80, 10] }] }], defaultStitch("satin"), "V", "t1", "v"));
  const rails: SubPath[] = [
    { closed: false, nodes: [{ p: [10, 50] }, { p: [30, 50] }, { p: [50, 50] }] },
    { closed: false, nodes: [{ p: [10, 56] }, { p: [30, 56] }, { p: [50, 56] }] },
  ];
  d = add(d, blankObject(d, rails, defaultStitch("satin"), "Colonna", "t1", "col"));
  d = add(d, { ...blankObject(d, [shapeToolObject("rect", { x: 60, y: 50, w: 10, h: 10 }, so).path], defaultStitch("fill"), "Bloccato", "t1", "lk"), locked: true });
  d = add(d, { ...blankObject(d, [shapeToolObject("rect", { x: 80, y: 50, w: 10, h: 10 }, so).path], defaultStitch("fill"), "Scritta", "t1", "tx"), text: { text: "A" } } as unknown as DesignObject);
  return d;
}
function reset(doc: StitchDocument = start()) {
  S().setDoc(doc, { history: false });
  S().set({ past: [], future: [], selection: [] });
  return S().doc;
}
const obj = (id: string) => S().doc.objects.find((o) => o.id === id)!;
const withObj = (d: StitchDocument, o: DesignObject) => ({ ...d, objects: d.objects.map((x) => (x.id === o.id ? o : x)) });

/** The node tool's action on the design, then the command: the same design, one undo step, undone. */
function compare(label: string, tool: (d: StitchDocument) => StitchDocument, id: string, params: unknown) {
  const d0 = reset();
  const want = json(syncAll(d0, tool(d0)));
  runCommand(id, params);
  check(S().past.length === 1, `${label}: one undo step`);
  check(json(S().doc) === want, `${label}: the same design as the node tool's`);
  S().undo();
  check(json(S().doc) === json(d0), `${label}: one undo gives the design back`);
}
function refused(label: string, id: string, params: unknown, code: string, field?: string) {
  const d0 = reset();
  let e: unknown = null;
  try {
    runCommand(id, params);
  } catch (x) {
    e = x;
  }
  const ok = e instanceof CommandError && e.code === code && (field === undefined || e.field === field) && !!e.message;
  check(ok, `${label}: refused (${e instanceof CommandError ? `${e.code} ${e.field} «${e.message}»` : String(e)})`);
  check(S().doc === d0 && S().past.length === 0, `${label}: the design and the undo steps as they were`);
}

const N = (path: number, node: number) => ({ path, node });

// 1 0.nodes.round: the rectangle's 4 corners with 3 mm
compare("1 round, all corners", (d) => withObj(d, { ...d.objects[0], paths: [roundCorners(d.objects[0].paths[0], 3, "round", 2)] }), "0.nodes.round", { id: "re", all: true, radius: 3 });
reset();
S().set({ selection: ["re"] });
const box0 = objectBounds(obj("re"))!;
const plan = roundPlan(S().doc, { id: "re", all: true, radius: 3 });
runCommand("0.nodes.round", { id: "re", all: true, radius: 3 });
const box1 = objectBounds(obj("re"))!;
check(obj("re").paths[0].nodes.length === 8, `the rectangle has 8 nodes, 4 more (${obj("re").paths[0].nodes.length})`);
check(["x", "y", "w", "h"].every((k) => Math.abs((box0 as never)[k] - (box1 as never)[k]) < 1e-6), "its box stays the same");
check(plan.length === 4 && plan.every((c) => c.asked === 3 && c.used === 3 && c.turn_deg === 90 && !c.why), "roundPlan: 4 corners of 90°, 3 mm asked and used");
check(S().past.length === 1 && json(S().selection as never) === json(["re"] as never), "one undo step; the selection as it was");
// roundPlan on a 10 × 4 rectangle with 5 mm: 2 mm (half the 4 mm sides)
{
  const small = { ...start() };
  small.objects = small.objects.map((o) => (o.id === "re" ? { ...o, paths: [shapeToolObject("rect", { x: 0, y: 0, w: 10, h: 4 }, so).path] } : o));
  const p2 = roundPlan(small, { id: "re", all: true, radius: 5 });
  check(p2.length === 4 && p2.every((c) => c.asked === 5 && c.used === 2), `roundPlan, 10 × 4 with 5 mm: used 2 on every corner (${p2.map((c) => c.used)})`);
}
// one corner, chamfer
compare("round, one corner (chamfer)", (d) => withObj(d, { ...d.objects[0], paths: [roundCorners(d.objects[0].paths[0], [0, 0, 5, 0], "chamfer", 2)] }), "0.nodes.round", { id: "re", nodes: [N(0, 2)], radius: 5, style: "chamfer" });
// a satin on a V path: its corner rounded; the V's ends are no corners (used 0, straight)
compare("round, a satin on a V path", (d) => withObj(d, { ...d.objects[1], paths: [roundCorners(d.objects[1].paths[0], [0, 4, 0], "round", 2)] }), "0.nodes.round", { id: "v", nodes: [N(0, 1)], radius: 4 });
const pv = roundPlan(reset(), { id: "v", all: true, radius: 4 });
check(pv.length === 3 && pv[0].used === 0 && pv[0].why === "straight" && pv[0].turn_deg === 0 && pv[1].used === 4 && pv[2].why === "straight", "roundPlan on the V: its ends not rounded (straight), its corner 4 mm");

// 2 0.nodes.move: by and to (the handles move with their node)
compare("2 move by", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 1 }], [2, 3]), "0.nodes.move", { id: "re", nodes: [N(0, 1)], by: [2, 3] });
compare("move to", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 0 }], [5 - 10, 5 - 10]), "0.nodes.move", { id: "re", nodes: [N(0, 0)], to: [5, 5] });
compare("move two nodes by", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 3 }, { id: "re", sp: 0, ni: 0 }], [-1, 0]), "0.nodes.move", { id: "re", nodes: [N(0, 3), N(0, 0)], by: [-1, 0] });
compare("move nodes on both rails", (d) => moveNodes(d, [{ id: "col", sp: 0, ni: 2 }, { id: "col", sp: 1, ni: 2 }], [3, 0]), "0.nodes.move", { id: "col", nodes: [N(0, 2), N(1, 2)], by: [3, 0] });
// a two-rail satin: only the named node moves, the paired node on the other rail stays (the node tool's drag)
reset();
runCommand("0.nodes.move", { id: "col", nodes: [N(0, 1)], by: [0, -2] });
check(obj("col").paths[0].nodes[1].p[1] === 48 && obj("col").paths[1].nodes[1].p[1] === 56, "a two-rail satin: the node moves, its pair on the other rail stays");
// outside the hoop: not checked here (module p checks it)
reset();
runCommand("0.nodes.move", { id: "re", nodes: [N(0, 0)], to: [-50, -50] });
check(obj("re").paths[0].nodes[0].p[0] === -50 && S().past.length === 1, "a node moved outside the hoop is not refused here");

// 3 0.nodes.add: in the middle of a segment, the shape the same, the new node number segment + 1
compare("3 add at t", (d) => withObj(d, { ...d.objects[0], paths: [insertNode(d.objects[0].paths[0], 1, 0.5).sp] }), "0.nodes.add", { id: "re", path: 0, segment: 1, t: 0.5 });
reset();
const flat0 = flattenSubPath(obj("re").paths[0], 0.1);
runCommand("0.nodes.add", { id: "re", path: 0, segment: 1, t: 0.5 });
const flat1 = flattenSubPath(obj("re").paths[0], 0.1);
// every point of one line lies on the other (distance to its segments)
const toSeg = (p: number[], a: number[], b: number[]) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const onLine = (p: number[], line: number[][]) => line.some((q, k) => toSeg(p, q, line[(k + 1) % line.length]) < 1e-6);
const near = (a: number[][], b: number[][]) => a.every((p) => onLine(p, b));
check(obj("re").paths[0].nodes.length === 5 && near(flat0, flat1) && near(flat1, flat0), "one node more, the same shape");
check(json(obj("re").paths[0].nodes[2].p as never) === json([50, 20] as never), "the new node is number segment + 1, in the middle (50, 20)");
// at: the nearest point of the path (nearestOnPath, pure)
const np = nearestOnPath(start().objects[0].paths[0], [51, 25]);
check(!!np && np.segment === 1 && Math.abs(np.t - 0.75) < 1e-3 && Math.abs(np.distance - 1) < 1e-6, `nearestOnPath: segment 1, t 0.75, 1 mm away (${JSON.stringify(np)})`);
compare("add at a point", (d) => withObj(d, { ...d.objects[0], paths: [insertNode(d.objects[0].paths[0], np!.segment, np!.t).sp] }), "0.nodes.add", { id: "re", path: 0, at: [51, 25] });
const place = nodesAddPlace(reset(), { id: "re", path: 0, at: [51, 25] });
check(place.segment === 1 && place.index === 2, "nodesAddPlace says the new node's number before");
// a two-rail satin: the same rung on both rails (the node tool's click)
reset();
runCommand("0.nodes.add", { id: "col", path: 1, segment: 0, t: 0.5 });
check(obj("col").paths[0].nodes.length === 4 && obj("col").paths[1].nodes.length === 4 && obj("col").paths[0].nodes[1].p[0] === 20 && obj("col").paths[1].nodes[1].p[0] === 20, "a two-rail satin: the node is added on both rails, as a rung");

// 4 0.nodes.delete: with keep_shape (Shift+Delete) and without (Delete)
compare("4 delete keep_shape", (d) => deleteSelectedNodes(d, [{ id: "v", sp: 0, ni: 1 }], true).doc, "0.nodes.delete", { id: "v", nodes: [N(0, 1)], keep_shape: true });
compare("delete", (d) => deleteSelectedNodes(d, [{ id: "re", sp: 0, ni: 2 }], false).doc, "0.nodes.delete", { id: "re", nodes: [N(0, 2)], keep_shape: false });
reset();
runCommand("0.nodes.delete", { id: "col", nodes: [N(0, 1)], keep_shape: false });
check(obj("col").paths[0].nodes.length === 2 && obj("col").paths[1].nodes.length === 2, "a two-rail satin: the same rung goes from both rails");

// 5 every refusal code, with the design as it was
refused("5 not_found", "0.nodes.move", { id: "zz", nodes: [N(0, 0)], by: [1, 1] }, "not_found", "id");
refused("locked", "0.nodes.move", { id: "lk", nodes: [N(0, 0)], by: [1, 1] }, "locked", "id");
refused("lettering", "0.nodes.round", { id: "tx", all: true, radius: 1 }, "lettering", "id");
refused("bad_node: no such path", "0.nodes.move", { id: "re", nodes: [N(3, 0)], by: [1, 1] }, "bad_node", "nodes");
refused("bad_node: no such node", "0.nodes.delete", { id: "re", nodes: [N(0, 9)] }, "bad_node", "nodes");
refused("bad_node: add on no such path", "0.nodes.add", { id: "re", path: 2, segment: 0, t: 0.5 }, "bad_node", "path");
refused("bad_node: no such segment", "0.nodes.add", { id: "re", path: 0, segment: 4, t: 0.5 }, "bad_node", "segment");
refused("bad_params: by and to", "0.nodes.move", { id: "re", nodes: [N(0, 0)], by: [1, 1], to: [0, 0] }, "bad_params", "by");
refused("bad_params: neither by nor to", "0.nodes.move", { id: "re", nodes: [N(0, 0)] }, "bad_params", "by");
refused("bad_params: to with two nodes", "0.nodes.move", { id: "re", nodes: [N(0, 0), N(0, 1)], to: [0, 0] }, "bad_params", "to");
refused("bad_params: t on a node", "0.nodes.add", { id: "re", path: 0, segment: 0, t: 1 }, "bad_params", "t");
refused("bad_params: t and at", "0.nodes.add", { id: "re", path: 0, segment: 0, t: 0.5, at: [0, 0] }, "bad_params", "t");
refused("bad_params: radius 0", "0.nodes.round", { id: "re", all: true, radius: 0 }, "bad_params", "radius");
refused("bad_params: nodes and all", "0.nodes.round", { id: "re", nodes: [N(0, 0)], all: true, radius: 2 }, "bad_params", "nodes");
refused("bad_params: keep_shape not a yes or no", "0.nodes.delete", { id: "re", nodes: [N(0, 0)], keep_shape: "yes" }, "bad_params", "keep_shape");
refused("too_few_nodes (closed)", "0.nodes.delete", { id: "re", nodes: [N(0, 0), N(0, 1)] }, "too_few_nodes", "nodes");
refused("too_few_nodes (open)", "0.nodes.delete", { id: "v", nodes: [N(0, 0), N(0, 1)] }, "too_few_nodes", "nodes");
refused("too_few_nodes (a two-rail satin, from the other rail)", "0.nodes.delete", { id: "col", nodes: [N(1, 0), N(1, 1)] }, "too_few_nodes", "nodes");
refused("no_corner (an open path's end)", "0.nodes.round", { id: "v", nodes: [N(0, 0)], radius: 2 }, "no_corner", "nodes");
refused("rail_satin", "0.nodes.round", { id: "col", all: true, radius: 2 }, "rail_satin", "id");
// a piece of a «Dividi e dirigi» group (module p refuses it before; here too, for any other caller)
{
  const split = { ...start(), nova: { ...(start().nova ?? {}), splitGroups: [{ id: "g", pieceIds: ["v"], linkIds: [] }] } } as unknown as StitchDocument;
  const d0 = reset(split);
  let e: unknown = null;
  try {
    runCommand("0.nodes.round", { id: "v", nodes: [N(0, 1)], radius: 2 });
  } catch (x) {
    e = x;
  }
  check(e instanceof CommandError && e.code === "split_group" && S().doc === d0 && S().past.length === 0, "split_group: a piece of a «Dividi e dirigi» group is not rounded");
}

// 6 undo back to the start
const d0 = reset();
runCommand("0.nodes.round", { id: "re", all: true, radius: 3 });
runCommand("0.nodes.move", { id: "re", nodes: [N(0, 1)], by: [1, 1] });
runCommand("0.nodes.add", { id: "v", path: 0, segment: 0, t: 0.5 });
runCommand("0.nodes.delete", { id: "col", nodes: [N(0, 1)], keep_shape: true });
check(S().past.length === 4, "four commands, four undo steps");
for (let k = 0; k < 4; k++) S().undo();
check(json(S().doc) === json(d0), "undo back to the start: the design as it was");

off();
check(!getCommand("0.nodes.move"), "the commands go with their install");
done("nodeCommands");
