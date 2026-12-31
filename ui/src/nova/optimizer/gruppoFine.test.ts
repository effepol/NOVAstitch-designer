// Module r (board m B200): an S and an E the user set anywhere on the outline of a divided shape.
// - gf.1 a «K» (a post, a leg, an arm; two cuts), E where arm and leg meet, on the leg, the arm and the post, with S free and
//   set: one trim (the last one), no piece over the sewing beyond 1 mm, the needle's last place on E;
// - gf.2 S and E left to the program: hidden, one trim, as before.

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import { applySplit } from "../satin-tools/split";
import { brotherDoc } from "../satin-tools/fratello";
import { optimizerEngine } from "./optimizerEngine";
import { planWith } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const K: Vec2[] = [[0, 1.7], [12.8, 0], [12.9, 23], [23.3, 1.1], [40.1, 7.4], [15.6, 30.4], [37.3, 60.3], [27.3, 59.5], [10.2, 35.7], [11.8, 56.2], [0.4, 55.9]];
const cuts: [Vec2, Vec2][] = [[[12.9, 23], [10.2, 35.7]], [[12.9, 23], [15.6, 30.4]]];
const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Black", color: "#060606", brand: "", code: "" }] };
const shape = {
  id: "k", name: "k", thread: "T1", visible: true, locked: false, trimAfter: false, stopAfter: false,
  paths: [{ closed: true, nodes: K.map((p) => ({ p })) }],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true },
} as unknown as DesignObject;

function sewn(start: Vec2 | null, end: Vec2 | null) {
  const d = applySplit({ ...base, objects: [shape] }, { id: "k", cuts, directions: [], ...(start ? { start } : {}), ...(end ? { end } : {}) }) as StitchDocument;
  const id = d.nova!.splitGroups![0].id, made = brotherDoc(d, id, eng);
  const objects = (made ?? d).objects.filter((o) => o.group === id), plan = planWith(eng, { ...d, objects });
  const m = measurePlan(objects, plan, { overMax: 1, sewThrough: 3 });
  let i = plan.flags.length - 1;
  while (i > 0 && plan.flags[i] & FLAG.COMMANDS) i--;
  return { hidden: !!made, trims: m.trims, jumps: m.jumps.length, sight: m.sight, over: Math.max(0, ...m.pieces.map((p) => p.length)), last: [plan.coords[2 * i], plan.coords[2 * i + 1]] as Vec2 };
}

// gf.1
const places: [string, Vec2][] = [["where arm and leg meet", [15.6, 30.2]], ["on the leg", [26.277, 45.111]], ["on the arm", [18.908, 10.348]], ["on the arm's tip", [24.41, 1.516]], ["on the post", [0.306, 43.165]]];
for (const start of [null, [0.2, 32.7]] as (Vec2 | null)[]) for (const [name, end] of start ? places.slice(0, 2) : places) {
  const r = sewn(start, end), off = Math.hypot(r.last[0] - end[0], r.last[1] - end[1]);
  check(r.hidden && r.trims <= 1 && !r.jumps && r.over <= 1 && r.sight <= 1 && off <= 0.11,
    `gf.1 E ${name}, S ${start ? "set" : "free"}: trims ${r.trims}, in sight ${r.sight.toFixed(2)}, longest piece over ${r.over.toFixed(2)}, ${off.toFixed(2)} from E`);
}

// gf.2
{
  const r = sewn(null, null);
  check(r.hidden && r.trims <= 1 && r.sight < 0.05, `gf.2 S and E free: trims ${r.trims}, in sight ${r.sight.toFixed(2)}`);
}

done("gruppoFine");
