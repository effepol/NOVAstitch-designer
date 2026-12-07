// Module p, phase 3, set_corners (module m's «Angoli» buttons from the chat), through the window's side of
// the bridge as the model calls it: an «L» satin column with the four styles, one Undo step each; the style
// it already has and a straight bar (no sharp corner): no step; an object that is no satin and a locked one:
// refused, the design as it was. Undo all the way gives the design back.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { cornerStyleOf } from "../satin-tools/corners";
import { ring } from "../satin-tools/fixtures";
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
  const json = () => JSON.stringify(S().doc);

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const shape = (id: string, pts: Vec2[]): DesignObject => ({ ...blankObject(d0, [ring(pts)], defaultStitch("fill"), id, "t1", id), name: id });
  const L: Vec2[] = [[10, 10], [14, 10], [14, 36], [30, 36], [30, 40], [10, 40]];
  S().setDoc({ ...d0, objects: [shape("L", L), shape("bar", [[50, 10], [54, 10], [54, 40], [50, 40]]), shape("sq", [[70, 10], [90, 10], [90, 30], [70, 30]])] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = json();

  // the «L» and the bar as satin columns
  check(result(await call("split_and_direct", { id: "L" }))?.columns === 1, "the «L» made one satin column (split_and_direct, no cut)");
  check(result(await call("set_stitch", { ids: ["bar"], style: "satin" }))?.made === "satin_column", "the bar made a satin column");
  const satinOf = (from: string) => {
    const g = S().doc.nova!.splitGroups!.find((x) => x.source.name === from)!;
    return S().doc.objects.find((o) => g.pieceIds.includes(o.id) && o.stitch.type === "satin")!;
  };
  let steps = S().past.length;

  // the four styles, one step each
  for (const style of ["mitred", "capped", "overlap", "normal"]) {
    const id = satinOf("L").id;
    const r = await call("set_corners", { id, style });
    const res = result(r);
    check(r.ok && res!.corners === 1 && res!.changed === true && S().past.length === steps + 1 && cornerStyleOf(S().doc, satinOf("L").id) === style, `«${style}»: the «L»'s corner, one Undo step (${r.ok ? res!.style : JSON.stringify(r)})`);
    steps = S().past.length;
  }

  // the style it has: no step; a straight bar: no corner, no step
  await call("set_corners", { id: satinOf("L").id, style: "mitred" });
  steps = S().past.length;
  let r = await call("set_corners", { id: satinOf("L").id, style: "mitred" });
  check(r.ok && result(r)!.changed === false && S().past.length === steps, "the style it already has: changed false, no step");
  r = await call("set_corners", { id: satinOf("bar").id, style: "mitred" });
  check(r.ok && result(r)!.corners === 0 && /angoli vivi/.test(result(r)!.note) && S().past.length === steps, "a straight bar: no sharp corner, no step, the answer says so");

  // refusals
  check(refused(await call("set_corners", { id: "sq", style: "mitred" }), "not_satin", "id"), "a fill: refused");

  // a satin along a square's outline: no sharp corner of a satin for module m
  check(result(await call("set_stitch", { ids: ["sq"], style: "satin" }))?.made === "satin_contour", "the square: a satin along its outline");
  steps = S().past.length;
  r = await call("set_corners", { id: "sq", style: "mitred" });
  check(r.ok && result(r)!.corners === 0 && S().past.length === steps, "  no sharp corner for the buttons: no step");
  // a satin along an open path with a 60° turn (no group): mitred makes it a group, in one step
  const v = result(await call("add_shape", { kind: "path", nodes: [[100, 60], [120, 60], [110, 77.3]], closed: false, stitch: "satin" }))!;
  steps = S().past.length;
  r = await call("set_corners", { id: v.id, style: "mitred" });
  const res = result(r);
  check(r.ok && res!.corners === 1 && res!.changed && res!.objects?.length > 0 && !!res!.split_group && S().past.length === steps + 1, `a satin on a path with a sharp turn: mitred, now a group, one Undo step (${r.ok ? res!.corners : JSON.stringify(r)})`);
  steps = S().past.length;
  const before = json();
  check(refused(await call("set_corners", { id: "nessuno", style: "mitred" }), "not_found", "id"), "an object that is not there: refused");
  check(refused(await call("set_corners", { id: satinOf("L").id, style: "round" }), "bad_argument", "style"), "a style that is not there: refused by the schema");
  const lid = satinOf("L").id;
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => (o.id === lid ? { ...o, locked: true } : o)) }, { history: false });
  check(refused(await call("set_corners", { id: lid, style: "capped" }), "locked", "id"), "a locked piece: refused");
  S().setDoc(JSON.parse(before), { history: false });
  check(json() === before && S().past.length === steps, "  after the refusals the design as it was, no step");

  while (S().past.length) await call("undo");
  check(json() === first, "Undo all the way: the design as it was");
  done("assistente/angoli");
}
void main();
