// Module p, P5b: select, delete, duplicate, thread and colour, through
// the window's side of the bridge as the model calls them. Each change is one Undo step and Undo gives the
// design back; selecting is no step; refusals carry their reason and change nothing.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();

  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();

  // a square, a circle, a locked line, one thread
  const rect = (x: number) => shapeToolObject("rect", { x, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path;
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const a = blankObject(d0, [rect(10)], defaultStitch("fill"), "Quadrato", "t1", "a");
  const b = blankObject({ ...d0, objects: [a] }, [rect(50)], defaultStitch("fill"), "Quadrato", "t1", "b");
  const c = { ...blankObject({ ...d0, objects: [a, b] }, [{ closed: false, nodes: [{ p: [0, 60] }, { p: [40, 60] }] }], defaultStitch("running"), "Linea", "t1", "c"), locked: true };
  const start = { ...d0, objects: [a, b, c] } as StitchDocument;
  S().setDoc(start, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const json = () => JSON.stringify(S().doc);
  const first = json();

  // select
  let r = await call("select_objects", { ids: ["a", "b"] });
  check(r.ok && S().selection.join() === "a,b" && result(r)!.selection.length === 2 && S().past.length === 0, "select_objects: selected, no Undo step");
  check(refused(await call("select_objects", { ids: ["zz"] }), "not_found", "ids") && S().selection.join() === "a,b", "an object that is not there: refused, the selection as it was");
  check(refused(await call("select_objects", { ids: ["a"], all: true }), "bad_argument", "all"), "all and ids together: refused");
  r = await call("select_objects", { all: true });
  check(r.ok && S().selection.length === 3, "all: every visible object");
  await call("select_objects", { ids: [] });
  check(S().selection.length === 0, "[]: nothing selected");

  // duplicate
  r = await call("duplicate_objects", { ids: ["a"] });
  const copy = result(r)!.copies[0];
  check(r.ok && S().doc.objects.length === 4 && copy.box.x === 15 && copy.box.y === 15 && S().selection.join() === copy.id, "duplicate_objects: a copy 5 mm right and down, selected");
  check(S().past.length === 1, "  one Undo step");

  // thread and colour (the selection: the copy)
  r = await call("set_thread", { color: "#0055aa", name: "Blu" });
  const blue = S().doc.threads.find((th) => th.color.toLowerCase() === "#0055aa");
  check(r.ok && !!blue && blue.name === "Blu" && S().doc.objects.find((o) => o.id === copy.id)!.thread === blue!.id, "set_thread with a colour: a new thread «Blu» on the copy");
  check(S().past.length === 2, "  one Undo step (the new thread with it)");
  r = await call("set_thread", { ids: ["b"], thread: blue!.id });
  check(r.ok && S().doc.objects.find((o) => o.id === "b")!.thread === blue!.id && S().doc.threads.length === 2, "set_thread with a thread of the design: no new thread");
  check(refused(await call("set_thread", { ids: ["b"], color: "blu" }), "bad_params", "color"), "a colour that is not #rrggbb: refused");
  check(refused(await call("set_thread", { ids: ["b"], thread: "t1", color: "#000000" }), "bad_params"), "thread and colour together: refused");
  check(refused(await call("set_thread", { ids: ["b"], thread: "t9" }), "not_found", "thread"), "a thread that is not there: refused");

  // delete
  const steps = S().past.length;
  check(refused(await call("delete_objects", { ids: ["c"] }), "locked", "ids") && S().past.length === steps, "delete a locked object: refused");
  check(refused(await call("delete_objects", { ids: ["b", "c"] }), "locked", "ids") && S().doc.objects.length === 4, "  with others too: refused, nothing deleted");
  r = await call("delete_objects", { ids: [copy.id] });
  check(r.ok && result(r)!.deleted[0] === "Quadrato 1 copy" && !S().doc.objects.some((o) => o.id === copy.id), "delete_objects: gone, its name told");
  check(S().past.length === steps + 1, "  one Undo step");
  check(refused(await call("delete_objects"), "no_objects", "ids"), "nothing selected and no ids: refused");

  // every step undoes
  while (S().past.length) S().undo();
  check(json() === first, "Undo of every step: the design as it was");

  done("assistente/objects");
}
void main();
