// Module p, phase 2, varieties, through the window's side of the bridge as the model calls them: the list
// (module n's library and tatami's carvings), a variety on tatami and on satin, «Normale», «Casuale»,
// Bisatin, a carving. Each change is one Undo step and Undo gives the design back; mixed kinds, a stitch
// with no variety, a variety of the other kind and locked objects are refused and change nothing.

import { check, done } from "../core/testkit";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { setSources, reloadVarieties } from "../varieties/load";
import { installVarieties } from "../varieties/install";
import { varietyById } from "../varieties/varieties";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  const libDir = path.resolve(process.cwd(), "src/nova/varieties/library");
  const shipped = Object.fromEntries(readdirSync(libDir).filter((f) => f.endsWith(".json")).map((f) => [f, readFileSync(path.join(libDir, f), "utf8")]));
  setSources(shipped, null);
  await reloadVarieties();
  installFilumCommands();
  installVarieties();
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

  // the list
  const list = result(await call("list_varieties"))!;
  check(list.tatami[0].id === "normale" && list.tatami.some((v: any) => v.id === "lungo-corto-tatami") && list.tatami.some((v: any) => v.id === "carve:diamonds"), "list_varieties: tatami has «Normale», the library and the carvings");
  check(list.satin.some((v: any) => v.id === "lungo-corto-satin") && !list.satin.some((v: any) => String(v.id).startsWith("carve:")) && !list.satin.some((v: any) => v.id === "lungo-corto-tatami"), "  satin its own, no carvings");
  check(S().past.length === 0, "  no Undo step");

  // a variety on two tatami
  const lc = varietyById("lungo-corto-tatami")!;
  let r = await call("set_variety", { ids: ["a", "b"], variety: "lungo-corto-tatami" });
  check(r.ok && JSON.stringify(st("a").lengthPattern) === JSON.stringify(lc.values.lengthPattern) && JSON.stringify(st("b").offsetPattern) === JSON.stringify(lc.values.offsetPattern) && S().past.length === 1, "set_variety: both tatami get the variety, one Undo step");
  check(result(r)!.changed === true && result(r)!.objects[0].variety === "lungo-corto-tatami" && result(r)!.objects[0].kind === "tatami", "  the answer says the variety in use");
  const seen = result(await call("read_design"))!.objects;
  check(seen[0].variety.variety === "lungo-corto-tatami" && seen[3].variety === null, "read_design: each object's variety (none on a running stitch)");
  r = await call("set_variety", { ids: ["a", "b"], variety: "lungo-corto-tatami" });
  check(r.ok && result(r)!.changed === false && S().past.length === 1, "the same again: changed false, no step");

  // random, normal, carving
  r = await call("set_variety", { ids: ["a"], random: true });
  check(r.ok && Array.isArray(st("a").lengthRange) && result(r)!.objects[0].random === true && S().past.length === 2, "random on: «Casuale», one Undo step");
  r = await call("set_variety", { ids: ["a"], variety: "carve:waves" });
  check(r.ok && st("a").carve === "waves" && st("a").lengthPattern === undefined && st("a").lengthRange === undefined && S().past.length === 3, "a carving: the variety and «Casuale» go");
  check(refused(await call("set_variety", { ids: ["a"], random: true }), "bad_argument", "random") && st("a").carve === "waves", "«Casuale» with a carving: refused");
  r = await call("set_variety", { ids: ["a"], variety: "normale" });
  check(r.ok && st("a").carve === undefined && result(r)!.objects[0].variety === "normale", "«normale»: the carving goes too");

  // satin
  r = await call("set_variety", { ids: ["s"], variety: "lungo-corto-satin", bisatin: true });
  check(r.ok && Array.isArray(st("s").splitLengthPattern) && st("s").bisatin === true && S().past.length === 5, "satin: a variety and Bisatin in one Undo step");

  // refusals
  const before = json();
  check(refused(await call("set_variety", { ids: ["a", "s"], variety: "normale" }), "mixed_kinds", "ids"), "tatami and satin together: refused");
  check(refused(await call("set_variety", { ids: ["r"], variety: "normale" }), "no_variety", "ids"), "a running stitch: refused");
  check(refused(await call("set_variety", { ids: ["s"], variety: "lungo-corto-tatami" }), "wrong_kind", "variety"), "a tatami variety on a satin: refused");
  check(refused(await call("set_variety", { ids: ["s"], variety: "carve:waves" }), "wrong_kind", "variety"), "a carving on a satin: refused");
  check(refused(await call("set_variety", { ids: ["a"], bisatin: true }), "wrong_kind", "bisatin"), "Bisatin on a tatami: refused");
  check(refused(await call("set_variety", { ids: ["a"], variety: "nessuna" }), "unknown_variety", "variety"), "a variety that does not exist: refused");
  check(refused(await call("set_variety", { ids: ["l"], variety: "normale" }), "locked", "ids"), "a locked object: refused");
  check(refused(await call("set_variety", { ids: ["a"] }), "bad_argument", "variety"), "nothing to change: refused");
  check(refused(await call("set_variety", { variety: "normale" }), "no_objects", "ids"), "no ids and nothing selected: refused");
  check(json() === before && S().past.length === 5, "  after the refusals the design as it was");

  // the selection
  S().set({ selection: ["b"] });
  r = await call("set_variety", { variety: "normale" });
  check(r.ok && st("b").lengthPattern === undefined && S().past.length === 6, "no ids: the selected objects");

  for (let i = 0; i < 6; i++) await call("undo");
  check(json() === first && S().past.length === 0, "Undo all the way: the design as it was");

  done("assistente/varieties");
}
void main();
