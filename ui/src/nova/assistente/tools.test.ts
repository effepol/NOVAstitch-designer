// Module p, P5a: the tools of the phase-1 gate, through the window's side of the bridge as the model
// calls them. «fammi un quadrato tatami lì, stringilo del 20 %, fallo satin»: the user marks a point
// with «Indica», then add_shape, transform, set_stitch, each one Undo step, and three Undos give the
// design back. Refusals with their reason: values out of range, objects missing, nothing selected, a
// closed shape too narrow for a satin along its outline, the switch off, a drag in progress; a refused
// request changes nothing.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { setLanguage } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";
import { getIndicated, installIndica, setIndicated } from "./indica";
import { newDesign } from "./tools/edit";

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();
  installIndica();

  let on = true;
  let dragging = false;
  const gate: Gate = { switchOn: () => on, askConsent: async () => true, dragging: () => dragging };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);

  const S = () => useStore.getState();
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  S().setDoc(d0, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const start = JSON.stringify(S().doc);

  // the user marks a point with «Indica»
  setIndicated({ point: [50, 40] });
  let r = await call("read_design");
  let d = result(r)!;
  check(d.units === "mm" && d.hoop.width > 0 && d.objects.length === 0 && d.indicated.point[0] === 50, "read_design: the hoop in mm, no objects, the point the user marked");
  check(d.styles.some((s: any) => s.id === "tatami") && d.styles.some((s: any) => s.id === "satin") && d.can_undo === false, "  the stitch styles, Undo cannot go yet");

  // «fammi un quadrato tatami lì»
  r = await call("add_shape", { kind: "rect", center: d.indicated.point, w: 30, h: 30, stitch: "fill" });
  const sq = result(r)!;
  check(!!sq && sq.box.x === 35 && sq.box.y === 25 && sq.box.w === 30 && sq.inside_hoop === true, "add_shape: a 30 mm square centred on the point");
  d = result(await call("read_design"))!;
  check(d.objects.length === 1 && d.objects[0].style === "tatami" && d.objects[0].thread === "t1" && d.selection[0] === sq.id, "  it is tatami, on the design's thread, and selected");
  check(S().past.length === 1, "  one Undo step");

  // «stringilo del 20 %» (the selection: no ids)
  r = await call("transform", { scale_percent: 80 });
  const tr = result(r)!;
  check(!!tr && Math.abs(tr.objects[0].box.w - 24) < 0.01 && Math.abs(tr.objects[0].box.h - 24) < 0.01 && Math.abs(tr.objects[0].box.x - 38) < 0.01, "transform: 20 % smaller, about its middle");
  check(S().past.length === 2, "  one Undo step");

  // «fallo satin»
  r = await call("set_stitch", { style: "satin" });
  check(r.ok && S().doc.objects[0].stitch.type === "satin", "set_stitch satin: a satin along the outline (24 mm, wider than 6)");
  check(S().past.length === 3, "  one Undo step");

  // each step undoes with Ctrl Z
  S().undo();
  check(S().doc.objects[0].stitch.type === "fill", "Undo 1: tatami again");
  S().undo();
  check(Math.abs(result(await call("read_design"))!.objects[0].box.w - 30) < 0.01, "Undo 2: 30 mm again");
  S().undo();
  check(JSON.stringify(S().doc) === start && S().past.length === 0, "Undo 3: the design as it was");

  // the model's own undo and redo
  r = await call("redo");
  check(r.ok && S().doc.objects.length === 1 && result(r)!.can_redo === true, "redo: the square back");
  r = await call("undo");
  check(r.ok && S().doc.objects.length === 0, "undo: gone again");
  S().set({ future: [] });
  check(refused(await call("undo"), "nothing_to_undo") && refused(await call("redo"), "nothing_to_redo"), "nothing to undo or redo: refused with the reason");

  // refusals: nothing changes
  const before = () => JSON.stringify(S().doc) + S().past.length;
  let snap = before();
  check(refused(await call("add_shape", { kind: "rect", center: [50, 50], w: 0.1, h: 30 }), "bad_argument", "w"), "a width under 0.5 mm: refused on «w»");
  check(refused(await call("add_shape", { kind: "rect", center: [50, 50], x: 1, w: 10, h: 10 }), "bad_argument", "center"), "center and x together: refused");
  check(refused(await call("add_shape", { kind: "rect", center: [50, 50], w: 10, h: 10, colour: "red" }), "bad_argument", "colour"), "an unknown parameter: refused");
  check(refused(await call("transform", { scale_percent: 80 }), "no_objects", "ids"), "nothing selected and no ids: refused");
  check(refused(await call("transform", { ids: ["nope"], scale_percent: 80 }), "not_found", "ids"), "an object that is not there: refused");
  check(refused(await call("transform", { scale_percent: 5000 }), "bad_argument", "scale_percent"), "a scale out of range: refused");
  check(before() === snap, "  none of them changed the design or left a step");

  // a closed shape narrower than 6 mm: a satin column, one at a time (column.test.ts makes them)
  const small = result(await call("add_shape", { kind: "rect", x: 10, y: 10, w: 4, h: 30 }))!;
  snap = before();
  r = await call("set_stitch", { ids: [small.id, S().doc.objects[0].id], style: "satin" });
  check(refused(r, "one_at_a_time", "ids") && !r.ok && r.reason.includes("6 mm"), "satin on a 4 mm shape with another: refused, one column at a time");
  r = await call("set_stitch", { ids: [small.id], values: { rowSpacing: 99 } });
  check(refused(r, "out_of_range", "rowSpacing"), "a stitch value out of the limits table: refused on its field");
  check(refused(await call("set_stitch", { ids: [small.id], values: { spacing: 0.4 } }), "bad_argument", "values.spacing"), "a value the stitch does not have: refused");
  check(refused(await call("set_stitch", { ids: [small.id], values: { angle: "45" } }), "bad_argument", "values.angle"), "a value of another kind: refused");
  check(refused(await call("set_stitch", { ids: [small.id], style: "tatami", values: { angle: 10 } }), "bad_argument", "style"), "style and values together: refused");
  check(before() === snap, "  the design unchanged");
  r = await call("set_stitch", { ids: [small.id], values: { angle: 30 } });
  check(r.ok && (S().doc.objects.find((o) => o.id === small.id)!.stitch as { angle: number }).angle === 30 && S().past.length === 2, "a value in range: changed, one step");

  // the switch off, a drag in progress
  snap = before();
  on = false;
  check(refused(await call("add_shape", { kind: "ellipse", center: [50, 50], w: 10, h: 10 }), "switch_off"), "switch off: refused");
  on = true;
  dragging = true;
  check(refused(await call("transform", { ids: [small.id], rotate: 45 }), "dragging"), "a drag in progress: refused");
  dragging = false;
  check(before() === snap, "  nothing changed");

  // a new design: the user is asked; kept → nothing; allowed → one step, the mark goes
  let kept = false;
  try {
    newDesign(() => false);
  } catch (e) {
    kept = (e as { code?: string }).code === "kept";
  }
  check(kept, "new_design, the user keeps the design: refused «kept»");
  setIndicated({ point: [1, 2] });
  const steps = S().past.length;
  newDesign(() => true);
  check(S().doc.objects.length === 0 && S().past.length === steps + 1, "new_design allowed: empty, one Undo step");
  check(getIndicated() === null, "  the mark of the old design goes");
  S().undo();
  check(S().doc.objects.length === 1, "  Undo brings the design before back");

  done("assistente/tools");
}
void main();
