// Module p, phase 2, underlay, through the window's side of the bridge as the model calls them: auto,
// off, on with the kinds of tatami and satin, the rows' values within the panel's limits. Each change is
// one Undo step and Undo gives the design back; a running stitch, mixed kinds, a satin switch on a fill,
// values without «on», a value out of range and locked objects are refused and change nothing.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";
import { FABRICS_ADDING_UNDERLAY } from "./tools/underlay";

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
  const st = (id: string) => S().doc.objects.find((o) => o.id === id)!.stitch as unknown as Record<string, unknown>;

  const rect = (x: number) => shapeToolObject("rect", { x, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path;
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const add = (objs: StitchDocument["objects"], id: string, x: number, kind: "fill" | "satin" | "running") => [...objs, blankObject({ ...d0, objects: objs }, [rect(x)], defaultStitch(kind), id, "t1", id)];
  let objs = add([], "a", 10, "fill");
  objs = add(objs, "b", 40, "fill");
  objs = add(objs, "s", 70, "satin");
  objs = add(objs, "r", 100, "running");
  objs = add(objs, "l", 130, "fill");
  objs[4] = { ...objs[4], locked: true };
  S().setDoc({ ...d0, objects: objs }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const json = () => JSON.stringify(S().doc);
  const first = json();

  // read_design
  const seen = result(await call("read_design"))!.objects;
  check(["auto", "on", "off"].includes(seen[0].underlay.mode) && "center_walk" in seen[2].underlay && seen[3].underlay === null, "read_design: each object's underlay (none on a running stitch)");

  // tatami
  let r = await call("set_underlay", { ids: ["a", "b"], mode: "off" });
  check(r.ok && st("a").underlay === false && st("b").underlayAuto === false && result(r)!.objects[0].underlay.mode === "off" && S().past.length === 1, "off: no underlay on both, one Undo step");
  r = await call("set_underlay", { ids: ["a"], mode: "on", edge: true });
  check(r.ok && st("a").underlayEdge === true && st("a").underlay === true && result(r)!.objects[0].underlay.mode === "on" && S().past.length === 2, "on with the edge run: the rows and the edge (no edge without rows in the engine)");
  r = await call("set_underlay", { ids: ["b"], mode: "on" });
  check(r.ok && st("b").underlay === true && S().past.length === 3, "on with nothing given: the rows");
  r = await call("set_underlay", { ids: ["b"], mode: "on", cross: true, angle: 30, spacing: 2, stitch_length: 3 });
  check(r.ok && st("b").underlayCross === true && st("b").underlayAngle === 30 && st("b").underlaySpacing === 2 && st("b").underlayStitchLength === 3 && S().past.length === 4, "on with cross and the rows' values, one Undo step");
  r = await call("set_underlay", { ids: ["b"], mode: "auto" });
  check(r.ok && st("b").underlayAuto === true && result(r)!.objects[0].underlay.mode === "auto" && S().past.length === 5, "auto: by size and fabric");
  r = await call("set_underlay", { ids: ["b"], mode: "auto" });
  check(r.ok && result(r)!.changed === false && S().past.length === 5, "auto again: changed false, no step");

  // satin
  r = await call("set_underlay", { ids: ["s"], mode: "on", center_walk: false, contour: true, zigzag: true });
  check(r.ok && st("s").centerWalk === false && st("s").contourUnderlay === true && st("s").zigzagUnderlay === true && st("s").underlayAuto === false && S().past.length === 6, "satin on: contour and zig-zag, no centre walk");
  r = await call("set_underlay", { ids: ["s"], mode: "off" });
  check(r.ok && st("s").contourUnderlay === false && st("s").zigzagUnderlay === false && st("s").centerWalk === false && S().past.length === 7, "satin off: all three off");

  // refusals
  const before = json();
  check(refused(await call("set_underlay", { ids: ["r"], mode: "off" }), "no_underlay", "ids"), "a running stitch: refused");
  check(refused(await call("set_underlay", { ids: ["a", "s"], mode: "off" }), "mixed_kinds", "ids"), "fill and satin together: refused");
  check(refused(await call("set_underlay", { ids: ["a"], mode: "on", zigzag: true }), "wrong_kind", "zigzag"), "a satin switch on a fill: refused");
  check(refused(await call("set_underlay", { ids: ["s"], mode: "on", edge: true }), "wrong_kind", "edge"), "a fill switch on a satin: refused");
  check(refused(await call("set_underlay", { ids: ["s"], mode: "on", spacing: 2 }), "wrong_kind", "spacing"), "the rows' values on a satin: refused");
  check(refused(await call("set_underlay", { ids: ["a"], mode: "off", edge: true }), "bad_argument", "edge"), "kinds without «on»: refused");
  check(refused(await call("set_underlay", { ids: ["s"], mode: "on", center_walk: false }), "bad_argument", "mode"), "satin on with everything off: refused (that is «off»)");
  check(refused(await call("set_underlay", { ids: ["a"], mode: "on", stitch_length: 10 }), "out_of_range"), "a value out of the panel's limits: refused");
  check(refused(await call("set_underlay", { ids: ["l"], mode: "off" }), "locked", "ids"), "a locked object: refused");
  check(refused(await call("set_underlay", { ids: ["a"], mode: "sometimes" }), "bad_argument", "mode"), "a mode that does not exist: refused by the schema");
  check(json() === before && S().past.length === 7, "  after the refusals the design as it was");

  // a fabric that adds the underlay all the same (Architetto, 06/12): the answer says so
  const fabricWas = S().doc.fabric;
  S().setDoc({ ...S().doc, fabric: "knit" }, { history: false });
  r = await call("set_underlay", { ids: ["a"], mode: "off" });
  const said = result(r)!.objects[0].underlay;
  check(r.ok && said.mode === "off" && said.fabric_adds === true && said.note === "Sottopunto spento, ma questo tessuto lo aggiunge lo stesso.", "off on knit: «Sottopunto spento, ma questo tessuto lo aggiunge lo stesso»");
  check(result(await call("read_design"))!.objects[2].underlay.fabric_adds === undefined, "  satin: no note (the fabric adds only a fill's underlay)");
  S().setDoc({ ...S().doc, fabric: "cotton" }, { history: false });
  check(result(await call("read_design"))!.objects[0].underlay.fabric_adds === undefined, "  on cotton: no note");
  S().setDoc({ ...S().doc, fabric: fabricWas }, { history: false });
  // the list is the engine's: the fabrics whose profile has force_underlay true (crates/core/src/model.rs)
  const model = readFileSync(path.resolve(process.cwd(), "../crates/core/src/model.rs"), "utf8");
  const forced = [...model.matchAll(/Fabric::(\w+) => p\([^,]+,\s*true\s*,/g)].map((m) => m[1].toLowerCase()).sort();
  check(forced.length > 0 && forced.join() === [...FABRICS_ADDING_UNDERLAY].sort().join(), `the fabrics that add the underlay are the engine's (${forced.join(", ")})`);

  for (let i = 0; i < 8; i++) await call("undo");
  check(json() === first && S().past.length === 0, "Undo all the way: the design as it was");

  done("assistente/underlay");
}
void main();
