// Module p, phase 2, order and starts, through the window's side of the bridge as the model calls them:
// the sewing order, the start and end points (given or from Indica), the ties, the connection to the next.
// Each change is one Undo step and Undo gives the design back; refusals carry their reason and change
// nothing; in Assisted the ties and connections are the program's and the tools say so.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { setModeSource } from "../core/mode";
import { registerSequenceCommands } from "../sequence/commands";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { setIndicated } from "./indica";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerSequenceCommands();
  installTools();

  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  const order = () => S().doc.objects.map((o) => o.id).join();
  const obj = (id: string) => S().doc.objects.find((o) => o.id === id)!;

  const rect = (x: number) => shapeToolObject("rect", { x, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path;
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const a = blankObject(d0, [rect(10)], defaultStitch("fill"), "Quadrato", "t1", "a");
  const b = blankObject({ ...d0, objects: [a] }, [rect(40)], defaultStitch("fill"), "Quadrato", "t1", "b");
  const c = blankObject({ ...d0, objects: [a, b] }, [rect(70)], defaultStitch("fill"), "Quadrato", "t1", "c");
  const l = { ...blankObject({ ...d0, objects: [a, b, c] }, [rect(100)], defaultStitch("fill"), "Quadrato", "t1", "l"), locked: true };
  S().setDoc({ ...d0, objects: [a, b, c, l] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const json = () => JSON.stringify(S().doc);
  const first = json();

  // order
  let r = await call("set_order", { ids: ["c"], place: 1 });
  check(r.ok && order() === "c,a,b,l" && S().past.length === 1 && result(r)!.changed === true && result(r)!.order[0].id === "c" && result(r)!.order[0].place === 1, "set_order: c sewn first, one Undo step, the whole order back");
  r = await call("set_order", { ids: ["a", "b"], place: 99 });
  check(refused(r, "out_of_range", "place") && !r.ok && r.reason.includes("l'ultimo posto è 3") && r.reason.includes("chiedigli") && order() === "c,a,b,l" && S().past.length === 1, "place 99 of 3: refused with the last place, not moved to the end in silence");
  r = await call("set_order", { ids: ["a", "b"], place: 3 });
  check(r.ok && order() === "c,l,a,b" && S().past.length === 2, "two objects to the end (place 3), in their order");
  r = await call("set_order", { ids: ["a", "b"], place: 3 });
  check(r.ok && result(r)!.changed === false && S().past.length === 2, "already in place: changed false, no step");
  check(refused(await call("set_order", { ids: ["zz"], place: 1 }), "not_found", "ids") && order() === "c,l,a,b", "an object that is not there: refused, the order as it was");
  check(refused(await call("set_order", { ids: ["a"], place: 0 }), "bad_argument", "place"), "place 0: refused by the schema");
  await call("undo");
  await call("undo");
  check(json() === first, "Undo twice: the design as it was");

  // read_design shows the sewing
  const seen = result(await call("read_design"))!.objects[0];
  check(seen.start === null && seen.end === null && seen.ties === "both" && seen.link === "auto", "read_design: start, end, ties and connection of each object");

  // start and end
  r = await call("set_start_end", { id: "a", which: "start", point: [12, 15] });
  check(r.ok && obj("a").start?.join() === "12,15" && result(r)!.start.join() === "12,15" && S().past.length === 1, "set_start_end: the start at the point, one Undo step");
  setIndicated({ point: [28, 25] });
  r = await call("set_start_end", { id: "a", which: "end" });
  check(r.ok && obj("a").end?.join() === "28,25" && S().past.length === 2, "the point left out: the user's Indica point");
  setIndicated({ area: { x: 0, y: 0, w: 5, h: 5 } });
  check(refused(await call("set_start_end", { id: "b", which: "end" }), "no_point", "point") && obj("b").end === undefined, "Indica marked an area: refused");
  setIndicated(null);
  check(refused(await call("set_start_end", { id: "b", which: "end" }), "no_point", "point"), "no point and nothing marked: refused");
  check(refused(await call("set_start_end", { id: "b", which: "start", point: [-1, 5] }), "outside_hoop", "point"), "a point outside the hoop: refused");
  check(refused(await call("set_start_end", { id: "l", which: "start", point: [105, 15] }), "locked", "id") && obj("l").start === undefined, "a locked object: refused");
  check(refused(await call("set_start_end", { id: "a", which: "start", point: [1, 1], automatic: true }), "bad_argument", "automatic"), "point and automatic together: refused");
  r = await call("set_start_end", { id: "a", which: "start", automatic: true });
  check(r.ok && obj("a").start === undefined && result(r)!.start === null && S().past.length === 3, "automatic: the point goes, one Undo step");

  // ties and connection
  r = await call("set_ties", { id: "b", ties: "start" });
  check(r.ok && obj("b").ties === "start" && result(r)!.ties === "start" && S().past.length === 4, "set_ties: only at the start, one Undo step");
  r = await call("set_connection", { id: "b", link: "trim" });
  check(r.ok && obj("b").trimAfter === true && result(r)!.link === "trim" && S().past.length === 5, "set_connection trim: trim after, one Undo step");
  r = await call("set_connection", { id: "b", link: "join" });
  check(r.ok && obj("b").trimAfter === false && obj("b").link === "join" && S().past.length === 6, "join: sewn through, no trim");
  check(refused(await call("set_connection", { id: "b", link: "cut" }), "bad_argument", "link"), "a connection that does not exist: refused by the schema");
  check(refused(await call("set_ties", { id: "l", ties: "none" }), "locked", "id"), "ties on a locked object: refused");

  // Assisted
  setModeSource(() => "assisted");
  const before = json();
  check(refused(await call("set_ties", { id: "c", ties: "none" }), "assisted_mode", "ties") && json() === before, "Assisted: ties refused with the reason, the design as it was");
  check(refused(await call("set_connection", { id: "c", link: "jump" }), "assisted_mode", "link") && json() === before, "Assisted: connection refused with the reason");
  r = await call("set_order", { ids: ["c"], place: 1 });
  check(r.ok && order() === "c,a,b,l", "Assisted: the order can still change");
  setModeSource(null);

  for (let i = 0; i < 7; i++) await call("undo");
  check(json() === first && S().past.length === 0, "Undo all the way: the design as it was");

  done("assistente/order");
}
void main();
