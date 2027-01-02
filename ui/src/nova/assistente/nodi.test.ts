// Module p, read_nodes and edit_nodes (module 0's 0.nodes.*, #342), through the window's side of the bridge
// as the model calls it: 1 read_nodes on a square; 2 round all corners, one Undo step, the box the same, the
// radius used said; 3 a radius too big for a short segment: made smaller, said; 4 move with by and to, off
// the hoop refused; 5 add in the middle of a segment of a «V»: the shape the same, the new node's number;
// 6 delete with keep_shape, too few nodes refused; 7 indicated: the nearest node to the Indica point; 8 the
// refusals (a piece of a «Dividi e dirigi» group, a two-rail satin to round, locked, an argument not for the
// action), the design as it was; 9 Undo all the way gives the design back; 10 set_corners points to
// edit_nodes for a radius.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { installNodeCommands } from "../core/nodeCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { ring } from "../satin-tools/fixtures";
import "../satin-tools/texts";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { setIndicated } from "./indica";
import { installTools } from "./install";
import { toolEntry } from "./catalogue";

async function main() {
  setLanguage("it");
  installFilumCommands();
  installNodeCommands();
  registerSatinToolCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);
  const obj = (id: string) => S().doc.objects.find((o) => o.id === id)!;

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const make = (id: string, paths: SubPath[], kind: "fill" | "running" | "satin" = "fill"): DesignObject => ({ ...blankObject(d0, paths, defaultStitch(kind), id, "t1", id), name: id });
  const open = (pts: Vec2[]): SubPath => ({ closed: false, nodes: pts.map((p) => ({ p })) });
  S().setDoc(
    {
      ...d0,
      objects: [
        make("sq", [ring([[70, 10], [90, 10], [90, 30], [70, 30]])]),
        make("bar", [ring([[10, 60], [20, 60], [20, 64], [10, 64]])]),
        make("v", [open([[40, 60], [50, 80], [60, 60]])], "running"),
        make("L", [ring([[10, 10], [14, 10], [14, 36], [30, 36], [30, 40], [10, 40]])]),
        make("vs", [open([[110, 20], [120, 40], [130, 20]])], "satin"),
        make("rails", [open([[70, 50], [90, 50]]), open([[70, 54], [90, 54]])], "satin"),
        { ...make("lock", [ring([[40, 10], [50, 10], [50, 20]])]), locked: true },
      ],
    },
    { history: false },
  );
  S().set({ past: [], future: [], selection: [] });
  const first = json();

  // 1 read_nodes
  let r = await call("read_nodes", { id: "sq" });
  let res = result(r);
  const p0 = res?.paths?.[0];
  check(r.ok && res!.paths.length === 1 && p0.closed === true && p0.nodes.length === 4, "1 read_nodes: one closed path, 4 nodes");
  check(p0?.nodes.every((x: any) => x.kind === "corner" && x.turn_deg === 90) && JSON.stringify(p0.nodes[1].at) === "[90,10]", "  each a corner turning 90°, its point in mm");
  check(json() === first && S().past.length === 0, "  changes nothing");
  const v = result(await call("read_nodes", { id: "v" }))!.paths[0];
  check(v.closed === false && v.nodes[0].turn_deg === null && v.nodes[1].turn_deg > 0, "  an open «V»: no turn at the ends");
  check(result(await call("read_nodes", { id: "rails" }))?.rail_satin === true, "  a two-rail satin: said");

  // 2 round every corner of the square, 3 mm
  const box = JSON.stringify(result(await call("read_nodes", { id: "sq" }))!.box);
  r = await call("edit_nodes", { id: "sq", action: "round", all: true, radius: 3 });
  res = result(r);
  check(r.ok && res!.nodes[0] === 8 && S().past.length === 1, `2 round all, 3 mm: 8 nodes, one Undo step (${JSON.stringify(res?.nodes ?? r)})`);
  check(JSON.stringify(res?.box) === box, "  the box the same");
  check(res?.corners?.length === 4 && res!.corners.every((c: any) => c.asked === 3 && c.used === 3) && !res!.note, "  each corner: 3 mm asked, 3 mm used, no note");

  // 3 a radius too big for the bar's short sides (4 mm): made smaller, said
  r = await call("edit_nodes", { id: "bar", action: "round", all: true, radius: 5 });
  res = result(r);
  check(r.ok && res!.corners.length === 4 && res!.corners.every((c: any) => c.used === 2 && c.asked === 5), `3 radius 5 on a 10 × 4 bar: 2 mm used at each corner (${JSON.stringify(res?.corners?.map((c: any) => c.used))})`);
  check(typeof res?.note === "string" && res!.note.includes("ridotto") && res!.note.includes("0/0: 2"), "  the note says so");

  // a satin along a «V»: its corner rounded
  r = await call("edit_nodes", { id: "vs", action: "round", nodes: [{ path: 0, node: 1 }], radius: 3 });
  res = result(r);
  check(r.ok && res!.nodes[0] === 4 && res!.corners.length === 1 && res!.corners[0].used === 3, `  a satin along a «V»: its corner rounded, 3 mm (${JSON.stringify(res?.nodes ?? r)})`);

  // 4 move
  let steps = S().past.length;
  r = await call("edit_nodes", { id: "L", action: "move", nodes: [{ path: 0, node: 0 }], by: [-2, 0] });
  check(r.ok && JSON.stringify(obj("L").paths[0].nodes[0].p) === "[8,10]" && S().past.length === steps + 1, "4 move by [-2, 0]: node 0 at [8, 10], one step");
  r = await call("edit_nodes", { id: "L", action: "move", nodes: [{ path: 0, node: 0 }], to: [10, 10] });
  check(r.ok && JSON.stringify(obj("L").paths[0].nodes[0].p) === "[10,10]", "  move to [10, 10]");
  let before = json();
  r = await call("edit_nodes", { id: "L", action: "move", nodes: [{ path: 0, node: 0 }], by: [-20, 0] });
  check(refused(r, "outside_hoop", "by") && json() === before, "  off the hoop: refused, the design as it was");
  r = await call("edit_nodes", { id: "L", action: "move", nodes: [{ path: 0, node: 0 }, { path: 0, node: 1 }], to: [12, 12] });
  check(refused(r, "bad_params", "to") && json() === before, "  to with two nodes: refused (module 0)");

  // 5 add in the middle of the «V»'s first segment
  steps = S().past.length;
  const vBox = JSON.stringify(result(await call("read_nodes", { id: "v" }))!.box);
  r = await call("edit_nodes", { id: "v", action: "add", path: 0, segment: 0, t: 0.5 });
  res = result(r);
  check(r.ok && JSON.stringify(res!.new_node) === '{"path":0,"node":1}' && res!.nodes[0] === 4 && S().past.length === steps + 1, `5 add at t 0.5: new node 1, 4 nodes, one step (${JSON.stringify(res ?? r)})`);
  check(JSON.stringify(res?.box) === vBox && JSON.stringify(obj("v").paths[0].nodes[1].p) === "[45,70]", "  on the line: the shape the same");
  r = await call("edit_nodes", { id: "v", action: "add", path: 0, at: [57, 66] });
  check(r.ok && result(r)!.new_node.node === 3, "  add at a point: on the nearest segment");

  // 6 delete
  r = await call("edit_nodes", { id: "v", action: "delete", nodes: [{ path: 0, node: 1 }, { path: 0, node: 3 }], keep_shape: true });
  check(r.ok && result(r)!.nodes[0] === 3, "6 delete two nodes with keep_shape: 3 left");
  before = json();
  r = await call("edit_nodes", { id: "v", action: "delete", nodes: [{ path: 0, node: 0 }, { path: 0, node: 1 }] });
  check(refused(r, "too_few_nodes") && json() === before, "  leaving one node: refused, the design as it was");

  // 7 indicated: the nearest node to the Indica point
  setIndicated({ point: [30.4, 39.2] });
  r = await call("edit_nodes", { id: "L", action: "round", indicated: true, radius: 1 });
  res = result(r);
  check(r.ok && res!.corners.length === 1 && res!.corners[0].node === 4 && res!.corners[0].used === 1, `7 indicated: the corner nearest the point (node ${res?.corners?.[0]?.node})`);
  setIndicated(null);
  r = await call("edit_nodes", { id: "L", action: "round", indicated: true, radius: 1 });
  check(refused(r, "no_point", "indicated"), "  nothing marked: refused");

  // 8 refusals
  before = json();
  check(result(await call("split_and_direct", { id: "L" }))?.columns === 1, "8 the «L» made a satin column (split_and_direct)");
  const g = S().doc.nova!.splitGroups!.find((x) => x.source.name === "L")!;
  const piece = S().doc.objects.find((o) => g.pieceIds.includes(o.id))!;
  before = json();
  r = await call("edit_nodes", { id: piece.id, action: "move", nodes: [{ path: 0, node: 0 }], by: [1, 0] });
  check(refused(r, "split_group", "id") && json() === before && !r.ok && r.reason.includes("split_and_direct"), "  a piece of a «Dividi e dirigi» group: refused, with the way");
  r = await call("edit_nodes", { id: "rails", action: "round", all: true, radius: 1 });
  check(refused(r, "rail_satin") && json() === before, "  a two-rail satin to round: refused");
  r = await call("edit_nodes", { id: "lock", action: "move", nodes: [{ path: 0, node: 0 }], by: [1, 0] });
  check(refused(r, "locked") && json() === before, "  locked: refused");
  r = await call("edit_nodes", { id: "sq", action: "move", nodes: [{ path: 0, node: 0 }], by: [1, 0], radius: 2 });
  check(refused(r, "bad_argument", "radius") && json() === before, "  an argument not for the action: refused");
  r = await call("edit_nodes", { id: "nope", action: "delete", nodes: [{ path: 0, node: 0 }] });
  check(refused(r, "not_found", "id"), "  an object that is not there: refused");
  r = await call("edit_nodes", { id: "sq", action: "delete", nodes: [{ path: 0, node: 40 }] });
  check(refused(r, "bad_node", "nodes") && json() === before, "  a node that is not there: refused");

  // 9 Undo all the way
  while (S().past.length) S().undo();
  check(json() === first, "9 Undo all the way: the design as it was");

  // the catalogue sends «arrotonda» to edit_nodes, not to set_corners (the human decision-maker's battery, 07/12)
  check(/edit_nodes with action round/.test(toolEntry("set_corners")?.description ?? ""), "10 set_corners says: to round with a radius, edit_nodes");

  // English
  setLanguage("en");
  r = await call("edit_nodes", { id: "bar", action: "round", all: true, radius: 5 });
  check(result(r)?.note?.includes("smaller") === true, "  the note in English");
  setLanguage("it");
  done("assistente/nodi");
}
void main();
