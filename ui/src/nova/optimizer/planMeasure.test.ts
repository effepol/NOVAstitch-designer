// Module r: the empty travel of the plan's measure (rev 1936, 1938, 1939), as the bench's metro.mjs 9a20e08 counts it.
// r.empty.1 a passage («-rpN») and the last stretch after it; a trim and a colour change (after them: «dopo rasafilo»,
//           a colour change is not a jump); a jump with no trim (with thread); the contour underlay left out

import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type PlanData } from "../../types";
import { emptyNumbers, measurePlan } from "./planMeasure";

const run = (id: string, name = id, group?: string) => ({ id, name, thread: "t", stitch: { type: "running" }, paths: [], group }) as unknown as DesignObject;
// the sewing (no group), a passage of the optimizer, the group's contour underlay (a running object of the group)
const objects = [run("sew"), run("x-rp1"), run("u", "s – contour underlay", "g")];
// [x, y, object, flags]
const pts: [number, number, number, number][] = [
  [0, 0, 2, 0], [0, 3, 2, 0], // the underlay: 3 mm, not empty travel
  [0, 0, 0, 0],
  [1, 0, 1, 0], // a passage: 1 mm
  [2, 0, 0, 0], // its last stretch: 1 mm
  [2, 0, 0, FLAG.TRIM], [5, 0, 0, 0], // after a trim: 3 mm
  [5, 0, 0, FLAG.COLOR_CHANGE], [5, 4, 0, 0], // after a colour change: 4 mm, not a jump
  [5, 4, 0, FLAG.JUMP], [5, 6, 0, 0], // a jump with no trim: 2 mm with thread
];
const plan = {
  coords: new Float32Array(pts.flatMap((p) => [p[0], p[1]])),
  flags: new Uint8Array(pts.map((p) => p[3])),
  objects: new Uint32Array(pts.map((p) => p[2])),
  threads: [],
  stats: { stitches: pts.length },
} as unknown as PlanData;
const m = measurePlan(objects, plan);
const e = emptyNumbers(m);
check(e.stradaPassaggi === 2 && e.stradaUltimi === 1, `r.empty.1 a passage and its last stretch (${JSON.stringify(e)})`);
check(e.stradaSalti === 2 && e.stradaConFilo === 4, "r.empty.1 a jump with no trim is empty travel with thread");
check(e.vistaSottopunto === 3, "r.empty.1 the contour underlay: in sight, «di cui sottopunto», not empty travel");
check(e.dopoRasafilo === 7 && m.jumps.length === 1 && Math.abs(m.jumps[0] - 2) < 1e-6, `r.empty.1 after a trim and a colour change (jumps ${m.jumps.join(", ")})`);
done("r empty travel");
