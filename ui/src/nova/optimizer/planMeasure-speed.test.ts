// Module s, for r: the plan's measure gives the same numbers after the speed-up of the satin test (step A, a grid of
// the needle triangles). Fingerprints of the measure before the change (2920fb1). STRADA_A_FP=1 prints them instead.
// Three zigzag satins: a (bent) and b (long stitches over several cells) sewn first, then passages (-rpN) that wander
// over them, along their edges and between them, with a jump; then c (negative coordinates), which covers them.

import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type PlanData } from "../../types";
import { measurePlan } from "./planMeasure";

const sat = (id: string) => ({ id, name: id, thread: "t", stitch: { type: "satin" }, paths: [] }) as unknown as DesignObject;
const run = (id: string) => ({ id, name: id, thread: "t", stitch: { type: "running" }, paths: [] }) as unknown as DesignObject;
const objects = [sat("a"), sat("b"), sat("c"), run("x-rp1"), run("x-rp2")];
const pts: [number, number, number, number][] = []; // [x, y, object, flags]
// a: a bent column 3 mm wide, stitches every 0.4 mm
for (let i = 0; i < 60; i++) {
  const s = i * 0.4, bend = 0.03 * s * s;
  pts.push([s, bend + (i % 2 ? 3 : 0), 0, 0]);
}
// b: a wide column, 7 mm stitches, crossing many 1 mm cells
for (let i = 0; i < 40; i++) pts.push([30 + (i % 2 ? 7 : 0) + 0.1 * i, -5 + 0.5 * i, 1, 0]);
// passages: a fixed pseudo-random walk over the three columns
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
let p: [number, number] = [0, 0];
for (let i = 0; i < 18; i++) {
  const target: [number, number] = i % 3 === 0 ? [rnd() * 24, rnd() * 20] : i % 3 === 1 ? [30 + rnd() * 10, -5 + rnd() * 20] : [-20 + rnd() * 20, -12 + rnd() * 12];
  const n = 1 + Math.floor(rnd() * 4);
  for (let j = 1; j <= n; j++) {
    p = [p[0] + ((target[0] - p[0]) * j) / n, p[1] + ((target[1] - p[1]) * j) / n];
    pts.push([p[0], p[1], 3 + (i % 2), 0]);
  }
  if (i === 9) pts.push([p[0], p[1], 3, FLAG.JUMP]);
}
// c, sewn after the passages (it covers them): negative coordinates, slanted stitches
for (let i = 0; i < 40; i++) pts.push([-20 + 0.45 * i + (i % 2 ? 1.5 : 0), -12 + (i % 2 ? 2.5 : 0) + 0.2 * i, 2, 0]);
const plan = {
  coords: new Float32Array(pts.flatMap((q) => [q[0], q[1]])),
  flags: new Uint8Array(pts.map((q) => q[3])),
  objects: new Uint32Array(pts.map((q) => q[2])),
  threads: [],
  stats: { stitches: pts.length },
} as unknown as PlanData;

// FNV-1a of the whole measure, numbers to 9 decimals
const fp = (v: unknown) => {
  const s = JSON.stringify(v, (_, x) => (typeof x === "number" ? +x.toFixed(9) : x));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return `${h.toString(16).padStart(8, "0")}:${s.length}`;
};
const m = measurePlan(objects, plan);
// rev 1987: the measure also says the limit it judged the pieces with (overMax, 1 with none given); the rest of it,
// fingerprinted as before, must not change
// rev 2066 B: and the pieces over another colour's fill (none here: one thread), left out of the fingerprint too
// rev 2093: and the sparse satin over columns (none here), left out too
// rev 2307: and the empty travel by object (the judge against the metro), left out too
const { overMax: limit, fillPieces, fillMax, fillNotAllowed, sparse, emptyBy, ...asBefore } = m;
check(Math.abs(Object.values(emptyBy).reduce((t, v) => t + v, 0) - m.emptyWithThread) < 1e-6, `s.measure.0 the travel by object adds up to the travel`);
check(sparse === 0, `s.measure.0 no sparse satin here (${sparse})`);
check(limit === 1, `s.measure.0 the limit with none given: 1 (${limit})`);
check(fillPieces.length === 0 && fillMax === 3 && fillNotAllowed === 0, `s.measure.0 one thread: no piece over another colour's fill (limit ${fillMax})`);
// rev 2307: the stretches also say their mm in sight and over, their plan point and «not allowed» (the judge against the
// metro, stretch by stretch): left out of the fingerprint, the stretches as before
const got = fp({ ...asBefore, segments: asBefore.segments.map(({ a, b, sight, over }) => ({ a, b, sight, over })) });
// rev 1955: the measure has overAllowed and overNotAllowed too (b's metro 3613a46); without them it is still fb58312a:6701
const BEFORE = "13b21478:6748";
const print = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.STRADA_A_FP;
if (print) console.log(`measure: "${got}" (sight ${m.sight.toFixed(3)}, over ${m.over.toFixed(3)}, covered ${m.covered.toFixed(3)}, pieces ${m.pieces.length})`);
else check(got === BEFORE, `s.measure.1 the measure is the same as before the speed-up (${got})`);
check(m.covered > 10 && m.over > 10 && m.sight > m.over && m.pieces.length > 3, `s.measure.2 the case covers, goes over and is in sight (covered ${m.covered.toFixed(1)}, over ${m.over.toFixed(1)}, pieces ${m.pieces.length})`);
done("s plan measure speed");
