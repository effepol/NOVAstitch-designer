// The node tool's actions as named commands (module 0 for module p, #317): 0.nodes.move, 0.nodes.add,
// 0.nodes.delete, 0.nodes.round. For every command: one undo step, one undo gives the design back, and the
// same design as the node tool's own action. Refusals leave the design and the undo steps as they were.
// The tests module p asked for (docs/assistente/proposta-nodi.md): a rectangle's 4 corners rounded with
// 3 mm, a node moved with by and with to, a node added in the middle of a segment (the same shape), a node
// deleted with keepShape, a satin on a V path rounded, the refusals, undo back to the start.

import { check, done } from "./testkit";
import { useStore, emptyDoc } from "../../store";
import { defaultStitch, objectBounds } from "../../lib/geometry";
import { flattenSubPath, insertNode } from "../../lib/bezier";
import { syncAll } from "../../lib/nodeActions";
import { deleteSelectedNodes, moveNodes } from "../../lib/nodeOps";
import { roundCorners } from "../../lib/shapeOps";
import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { CommandError, getCommand, runCommand } from "./commands";
import { installNodeCommands, nodesAddPlace, nodesRoundReport } from "./nodeCommands";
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

// 1 0.nodes.round: the rectangle's 4 corners with 3 mm
compare("1 round, all corners", (d) => withObj(d, { ...d.objects[0], paths: [roundCorners(d.objects[0].paths[0], 3, "round", 2)] }), "0.nodes.round", { id: "re", all: true, radius: 3 });
reset();
const box0 = objectBounds(obj("re"))!;
const rep = nodesRoundReport(S().doc, { id: "re", all: true, radius: 3 });
runCommand("0.nodes.round", { id: "re", all: true, radius: 3 });
const box1 = objectBounds(obj("re"))!;
check(obj("re").paths[0].nodes.length === 8, `the rectangle has 8 nodes, 4 more (${obj("re").paths[0].nodes.length})`);
check(["x", "y", "w", "h"].every((k) => Math.abs((box0 as never)[k] - (box1 as never)[k]) < 1e-6), "its box stays the same");
check(rep.length === 4 && rep.every((c) => c.asked === 3 && c.used === 3), "the report: 4 corners, 3 mm asked and used");
check(S().past.length === 1, "one undo step");
// one corner, chamfer; a radius too large for the short sides is reduced, and the report says so
compare("round, one corner (chamfer)", (d) => withObj(d, { ...d.objects[0], paths: [roundCorners(d.objects[0].paths[0], [0, 0, 5, 0], "chamfer", 2)] }), "0.nodes.round", { id: "re", nodes: [2], radius: 5, style: "chamfer" });
const big = nodesRoundReport(reset(), { id: "re", all: true, radius: 50 });
check(big.length === 4 && big.every((c) => c.asked === 50 && c.used === 10), `a 50 mm radius gets 10 mm (half the 20 mm side), said in the report (${big.map((c) => c.used)})`);
// a satin on a V path: its corner rounded
compare("round, a satin on a V path", (d) => withObj(d, { ...d.objects[1], paths: [roundCorners(d.objects[1].paths[0], [0, 4, 0], "round", 2)] }), "0.nodes.round", { id: "v", nodes: [1], radius: 4 });

// 2 0.nodes.move: by and to (the handles move with their node)
compare("2 move by", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 1 }], [2, 3]), "0.nodes.move", { id: "re", nodes: [1], by: [2, 3] });
compare("move to", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 0 }], [5 - 10, 5 - 10]), "0.nodes.move", { id: "re", nodes: [0], to: [5, 5] });
compare("move two nodes by", (d) => moveNodes(d, [{ id: "re", sp: 0, ni: 0 }, { id: "re", sp: 0, ni: 3 }], [-1, 0]), "0.nodes.move", { id: "re", nodes: [3, 0], by: [-1, 0] });
// a two-rail satin: only the named node moves, the paired node on the other rail stays (the node tool's drag)
reset();
runCommand("0.nodes.move", { id: "col", path: 0, nodes: [1], by: [0, -2] });
check(obj("col").paths[0].nodes[1].p[1] === 48 && obj("col").paths[1].nodes[1].p[1] === 56, "a two-rail satin: the node moves, its pair on the other rail stays");
// outside the hoop: not refused (as 0.shape.add and 0.transform)
reset();
runCommand("0.nodes.move", { id: "re", nodes: [0], to: [-50, -50] });
check(obj("re").paths[0].nodes[0].p[0] === -50 && S().past.length === 1, "a node moved outside the hoop is not refused (as 0.transform)");

// 3 0.nodes.add: in the middle of a segment, the shape the same
compare("3 add at t", (d) => withObj(d, { ...d.objects[0], paths: [insertNode(d.objects[0].paths[0], 1, 0.5).sp] }), "0.nodes.add", { id: "re", segment: 1, t: 0.5 });
reset();
const flat0 = flattenSubPath(obj("re").paths[0], 0.1);
runCommand("0.nodes.add", { id: "re", segment: 1, t: 0.5 });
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
const place = nodesAddPlace(reset(), { id: "re", at: [51, 25] });
check(place.segment === 1 && Math.abs(place.t - 0.75) < 1e-3 && place.index === 2, `at: the nearest point of the path (segment ${place.segment}, t ${place.t.toFixed(3)})`);
// a two-rail satin: the same rung on both rails (the node tool's click)
reset();
runCommand("0.nodes.add", { id: "col", path: 1, segment: 0, t: 0.5 });
check(obj("col").paths[0].nodes.length === 4 && obj("col").paths[1].nodes.length === 4 && obj("col").paths[0].nodes[1].p[0] === 20 && obj("col").paths[1].nodes[1].p[0] === 20, "a two-rail satin: the node is added on both rails, as a rung");

// 4 0.nodes.delete: with keepShape (Shift+Delete) and without (Delete)
compare("4 delete keepShape", (d) => deleteSelectedNodes(d, [{ id: "v", sp: 0, ni: 1 }], true).doc, "0.nodes.delete", { id: "v", nodes: [1], keepShape: true });
compare("delete", (d) => deleteSelectedNodes(d, [{ id: "re", sp: 0, ni: 2 }], false).doc, "0.nodes.delete", { id: "re", nodes: [2] });
reset();
runCommand("0.nodes.delete", { id: "col", path: 0, nodes: [1] });
check(obj("col").paths[0].nodes.length === 2 && obj("col").paths[1].nodes.length === 2, "a two-rail satin: the same rung goes from both rails");

// 5 refusals, with the design as it was
refused("5 locked", "0.nodes.move", { id: "lk", nodes: [0], by: [1, 1] }, "locked", "id");
refused("a lettering", "0.nodes.round", { id: "tx", all: true, radius: 1 }, "not_supported", "id");
refused("no such object", "0.nodes.move", { id: "zz", nodes: [0], by: [1, 1] }, "not_found", "id");
refused("no such path", "0.nodes.move", { id: "re", path: 3, nodes: [0], by: [1, 1] }, "not_found", "path");
refused("no such node", "0.nodes.move", { id: "re", nodes: [9], by: [1, 1] }, "not_found", "nodes");
refused("by and to together", "0.nodes.move", { id: "re", nodes: [0], by: [1, 1], to: [0, 0] }, "bad_params", "by");
refused("to with two nodes", "0.nodes.move", { id: "re", nodes: [0, 1], to: [0, 0] }, "bad_params", "to");
refused("no such segment", "0.nodes.add", { id: "re", segment: 4, t: 0.5 }, "not_found", "segment");
refused("t on a node", "0.nodes.add", { id: "re", segment: 0, t: 1 }, "bad_params", "t");
refused("too few nodes (closed)", "0.nodes.delete", { id: "re", nodes: [0, 1] }, "too_few_nodes", "nodes");
refused("too few nodes (open)", "0.nodes.delete", { id: "v", nodes: [0, 1] }, "too_few_nodes", "nodes");
refused("round a two-rail satin", "0.nodes.round", { id: "col", all: true, radius: 2 }, "not_supported", "id");
refused("a radius of 0", "0.nodes.round", { id: "re", all: true, radius: 0 }, "bad_params", "radius");
refused("no corner there (an end of an open path)", "0.nodes.round", { id: "v", nodes: [0], radius: 2 }, "nothing_to_round", "nodes");
refused("nodes and all together", "0.nodes.round", { id: "re", nodes: [0], all: true, radius: 2 }, "bad_params", "nodes");
// a piece of a «Dividi e dirigi» group
const split = { ...start(), nova: { ...(start().nova ?? {}), splitGroups: [{ id: "g", pieceIds: ["v"], linkIds: [] }] } } as unknown as StitchDocument;
{
  const d0 = reset(split);
  let e: unknown = null;
  try {
    runCommand("0.nodes.round", { id: "v", nodes: [1], radius: 2 });
  } catch (x) {
    e = x;
  }
  check(e instanceof CommandError && e.code === "not_supported" && S().doc === d0, "a piece of a «Dividi e dirigi» group: rounding refused");
}

// 6 undo back to the start
const d0 = reset();
runCommand("0.nodes.round", { id: "re", all: true, radius: 3 });
runCommand("0.nodes.move", { id: "re", nodes: [1], by: [1, 1] });
runCommand("0.nodes.add", { id: "v", segment: 0, t: 0.5 });
runCommand("0.nodes.delete", { id: "col", path: 0, nodes: [1] });
check(S().past.length === 4, "four commands, four undo steps");
for (let k = 0; k < 4; k++) S().undo();
check(json(S().doc) === json(d0), "undo back to the start: the design as it was");

off();
check(!getCommand("0.nodes.move"), "the commands go with their install");
done("nodeCommands");
