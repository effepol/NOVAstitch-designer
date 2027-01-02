// Module p, P5b (second block): stitch count and time, warnings. They wait for the engine's plan of the
// design as it is, within a time limit (refused «timeout» past it, «plan_failed» when the engine fails),
// and change nothing.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { PlanData, PlanStats, StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";
import { readWarnings, stitchCount, waitForPlan, type PlanSource } from "./tools/plan";

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const sq = blankObject(d0, [shapeToolObject("rect", { x: 10, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path], defaultStitch("fill"), "Quadrato", "t1", "a");
  S().setDoc({ ...d0, objects: [sq] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const before = JSON.stringify(S().doc);

  // stitch count and time: the plan of this design, waited for
  const stats: PlanStats = { stitches: 1234, jumps: 3, trims: 2, colorChanges: 1, stops: 0, width: 60, height: 20, threadM: 6.04, bobbinM: 2.01, seconds: 125, threadPerColorM: [4, 2.04], stitchesPerColor: [800, 434] };
  const plan = { coords: new Float32Array(), flags: new Uint8Array(), objects: new Uint32Array(), threads: [...S().doc.threads, { id: "t2", name: "Blu", color: "#0055aa", brand: "", code: "" }], stats } as unknown as PlanData;
  let ready = false;
  let ticks = 0;
  const src: PlanSource = {
    doc: () => S().doc,
    planOf: (d) => (ready && d === S().doc ? plan : undefined),
    current: () => ({ plan: null, planning: !ready, error: null }),
  };
  const sleep = async () => {
    if (++ticks === 3) ready = true;
  };
  const got = await waitForPlan(5000, src, sleep);
  check(got.plan === plan && ticks === 3, "waits for the engine's plan of the design as it is");
  ready = false;
  ticks = -1000;
  const timedOut = (await waitForPlan(1000, src, async () => {}).then(
    () => null,
    (e) => e,
  )) as { code?: string; field?: string } | null;
  check(timedOut?.code === "timeout" && timedOut.field === "wait_seconds", "not ready within the limit: refused «timeout»");
  const failing: PlanSource = { ...src, current: () => ({ plan: null, planning: false, error: "boom" }) };
  const failed = (await waitForPlan(5000, failing, async () => {}).then(
    () => null,
    (e) => e,
  )) as { code?: string; message?: string } | null;
  check(failed?.code === "plan_failed" && !!failed.message?.includes("boom"), "the engine fails: refused with its error");

  ready = true;
  const count = await stitchCount({ wait_seconds: 5 }, src);
  check(count.stitches === 1234 && count.trims === 2 && count.color_changes === 1 && count.minutes === 2.1 && count.thread_m === 6, "stitch_count: stitches, trims, colour changes, time in minutes, thread");
  check((count.colors as any[]).length === 2 && (count.colors as any[])[0].stitches === 800 && (count.colors as any[])[0].thread === "t1", "  each colour's stitches");

  // warnings: an object outside the hoop
  const out = blankObject(S().doc, [shapeToolObject("rect", { x: 500, y: 500, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path], defaultStitch("fill"), "Fuori", "t1", "out");
  S().setDoc({ ...S().doc, objects: [...S().doc.objects, out] }, { history: false });
  const w = await readWarnings({}, { ...src, planOf: () => plan });
  const list = w.warnings as any[];
  check(list.some((x) => x.object === "out" && x.object_name === "Fuori 1" && x.title.length > 0 && (x.level === "error" || x.level === "warning")), "read_warnings: the object outside the hoop, named, with its reason");
  check(list.every((x) => x.level !== "info"), "  information notes only when asked");

  // the tools are in the catalogue the model sees, with their limits
  check(refused(await call("stitch_count", { wait_seconds: 100 }), "bad_argument", "wait_seconds"), "a wait over 40 s: refused");

  check(JSON.stringify(S().doc.objects[0]) === JSON.stringify(JSON.parse(before).objects[0]) && S().past.length === 0, "nothing changed, no Undo step");

  done("assistente/plan");
}
void main();
