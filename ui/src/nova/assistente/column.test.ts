// Module p, phase 3, satin on closed shapes through set_stitch, as the model calls it: under 6 mm a fill
// becomes a satin column that fills it (module m's «Dividi e dirigi» with no cut, one Undo step), from 6 mm
// a satin along the outline (as before). A piece that is no column (a «t») is refused with the cut module m
// suggests; a locked shape, two at a time: refused, the design as it was. A narrow shape with another
// stitch becomes a column all the same, in one step (module m's asFill).

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { ring, T_OUT } from "../satin-tools/fixtures";
import "../satin-tools/texts";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerSatinToolCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const rect = (id: string, x: number, y: number, w: number, h: number, kind: "fill" | "running" = "fill") =>
    blankObject(d0, [shapeToolObject("rect", { x, y, w, h }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path], defaultStitch(kind), id, "t1", id);
  // a «t» 4.8 × 8.4 mm: the bar crosses the stem
  const tee: DesignObject = { ...rect("t", 0, 0, 1, 1), paths: [ring(T_OUT.map(([x, y]) => [60 + x * 0.6, 20 + y * 0.6] as Vec2))] };
  const objs = [rect("bar", 10, 10, 4, 30), rect("sq", 30, 10, 20, 20), rect("edge", 30, 40, 6, 30), rect("run", 70, 10, 4, 30, "running"), tee];
  S().setDoc({ ...d0, objects: objs }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = JSON.stringify(S().doc);
  const json = () => JSON.stringify(S().doc);

  // a bar 4 × 30 mm: a satin column that covers it
  let r = await call("set_stitch", { ids: ["bar"], style: "satin" });
  let res = result(r)!;
  check(r.ok && res.made === "satin_column" && S().past.length === 1, "a bar 4 × 30 mm: a satin column, one Undo step");
  const col = S().doc.objects.filter((o) => res.objects.some((x: { id: string }) => x.id === o.id));
  const satin = res.objects.filter((x: { stitch: string }) => x.stitch === "satin");
  check(satin.length === 1 && !S().doc.objects.some((o) => o.id === "bar"), `  a satin in its place, with its underlay (${res.objects.map((x: { stitch: string }) => x.stitch).join(", ")})`);
  const b = satin[0].box as { x: number; y: number; w: number; h: number };
  check(Math.abs(b.x - 10) < 0.05 && Math.abs(b.y - 10) < 0.05 && Math.abs(b.w - 4) < 0.05 && Math.abs(b.h - 30) < 0.05, `  it covers the bar (${b.x} ${b.y} ${b.w}×${b.h})`);
  check(S().selection.join() === col.map((o) => o.id).join() && res.from.id === "bar" && res.from.width_mm === 4, "  the column selected, the shape it came from");
  check(!!S().doc.nova?.splitGroups?.length, "  a «Dividi e dirigi» group, as the tool makes it");

  // 20 × 20: a satin along the outline (as before)
  r = await call("set_stitch", { ids: ["sq"], style: "satin" });
  check(r.ok && result(r)!.made === "satin_contour" && S().doc.objects.find((o) => o.id === "sq")!.stitch.type === "satin" && S().past.length === 2, "a square 20 × 20 mm: a satin along the outline");
  // exactly 6 mm: the outline
  r = await call("set_stitch", { ids: ["edge"], style: "satin" });
  check(r.ok && result(r)!.made === "satin_contour" && S().past.length === 3, "exactly 6 mm: the satin along the outline");

  // refusals: nothing changes
  const before = json();
  r = await call("set_stitch", { ids: ["t"], style: "satin" });
  check(refused(r, "not_a_column", "style") && !r.ok && /\[\[[-\d.]+, [-\d.]+\], \[[-\d.]+, [-\d.]+\]\]/.test(r.reason), "a narrow «t»: refused, with the suggested cut");
  check(refused(await call("set_stitch", { ids: ["run", "t"], style: "satin" }), "one_at_a_time", "ids"), "two narrow shapes at once: refused");
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => (o.id === "t" ? { ...o, locked: true } : o)) }, { history: false });
  const locked = json();
  check(refused(await call("set_stitch", { ids: ["t"], style: "satin" }), "locked", "ids") && json() === locked, "a locked shape: refused");
  S().setDoc(JSON.parse(before), { history: false });
  check(json() === before && S().past.length === 3, "  after the refusals the design as it was, no step");

  // a narrow shape with a running stitch: a column all the same, in one step (module m's asFill)
  r = await call("set_stitch", { ids: ["run"], style: "satin" });
  res = result(r)!;
  const runSatin = res?.objects?.find((x: { stitch: string }) => x.stitch === "satin");
  check(r.ok && res.made === "satin_column" && res.from.stitch === "running" && !!runSatin && Math.abs(runSatin.box.w - 4) < 0.05 && S().past.length === 4, "a narrow shape with a running stitch: a satin column, one Undo step");
  await call("undo");

  // Undo takes the column away in one step
  await call("undo");
  await call("undo");
  r = await call("undo");
  check(r.ok && json() === first && S().past.length === 0, "Undo all the way: the bar is back, the design as it was");
  done("assistente/column");
}
void main();
