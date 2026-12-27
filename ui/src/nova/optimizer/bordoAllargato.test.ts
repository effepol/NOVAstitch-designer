// Module r (board B174, rev 2709): a tatami's pull compensation lengthens its rows past the drawn outline. The judge read
// the drawn outline alone, so the thread under those rows counted in sight. Now it reads the lengthened rows (fillBand).
// - ba.1 the engine's own stitches: every one lies in the drawn outline or in the band, for mm and for shares, at five
//   angles; and the band goes no farther: it is reached to within a stitch's play;
// - ba.2 a thread in the band, under the rows sewn after it, is covered; past the rows, or beside the
//   first and last row, where nothing is lengthened, it is in sight;
// - ba.3 no compensation, another method: no band, the judge as before.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { distToRings, insideRings } from "./cover";
import { optimizerEngine } from "./optimizerEngine";
import { fillBand, fillRings } from "./outline";
import { measurePlan } from "./planMeasure";
import { planWith } from "./stradaAEngine";

const eng = optimizerEngine();
const path = (pts: Vec2[], closed: boolean): SubPath => ({ closed, nodes: pts.map((p) => ({ p })) });
const obj = (id: string, thread: string, type: "fill" | "running", paths: SubPath[], stitch: object = {}): DesignObject =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths, stitch: { ...defaultStitch(type), ...stitch } }) as unknown as DesignObject;
// (the machine sews every move of these cases straight, whatever covers it)
const docOf = (objects: DesignObject[]) => ({ ...emptyDoc(), machine: { ...emptyDoc().machine, sewThrough: 20, trimDistance: 20 }, threads: ["k1", "k2"].map((id) => ({ id, name: id, color: "#c00", brand: "", code: "" })), objects }) as unknown as StitchDocument;

// a star with deep notches, a hole in it: rows of every length
const star = path(Array.from({ length: 10 }, (_, k): Vec2 => { const a = ((k * 36 - 90) * Math.PI) / 180, r = k % 2 ? 13 : 30; return [r * Math.cos(a), r * Math.sin(a)]; }), true);
const hole = path([[-4, -4], [5, -3], [3, 5]], true);
for (const [pullComp, pullCompPct] of [[0.5, 0], [0, 0.1], [0.3, 0.05]]) {
  let n = 0, out = 0, past = 0, far = 0;
  for (const angle of [0, 30, 45, 90, 200]) {
    const f = obj("f", "k1", "fill", [star, hole], { method: "tatami", angle, pullComp, pullCompPct }), plan = planWith(eng, docOf([f]));
    const rings = fillRings(f.paths), band = fillBand(f, rings, 0.05)!;
    for (let i = 0; i < plan.flags.length; i++) {
      if (plan.flags[i] & 31) continue;
      const q: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
      n++;
      if (insideRings(rings, q) || distToRings(rings, q) <= 0.05) continue;
      out++; far = Math.max(far, distToRings(rings, q));
      if (!band.has(q)) past++;
    }
  }
  check(n > 1000 && out > 200 && past === 0, `ba.1 ${pullComp} mm and ${pullCompPct * 100} %: ${n} stitches of the engine, ${out} past the drawn outline (up to ${far.toFixed(2)} mm), ${past} past the band`);
}

// a square of 40 mm in rows along x, lengthened by 1 mm; a thread of 10 mm between two short lines of one colour
const square = path([[0, 0], [40, 0], [40, 40], [0, 40]], true);
const sight = (at: [Vec2, Vec2], stitch: object, angle = 0) => {
  const [a, b] = at, u: Vec2 = [(b[0] - a[0]) / 10, (b[1] - a[1]) / 10];
  const l = obj("a", "k1", "running", [path([[a[0] - 2 * u[0], a[1] - 2 * u[1]], a], false)]), m = obj("b", "k1", "running", [path([b, [b[0] + 2 * u[0], b[1] + 2 * u[1]]], false)]);
  const f = obj("f", "k2", "fill", [square], { method: "tatami", angle, ...stitch }), objects = [l, m, f], r = measurePlan(objects, planWith(eng, docOf(objects)));
  const on = r.segments.filter((s) => [s.a, s.b].every((q) => Math.abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) < 1e-3 && (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] > -1e-3 && (q[0] - b[0]) * u[0] + (q[1] - b[1]) * u[1] < 1e-3));
  const len = (l: typeof on) => l.reduce((t, s) => t + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
  check(Math.abs(len(on) - 10) < 1e-3, `ba.2 the thread between the two lines: ${len(on).toFixed(2)} mm`);
  return len(on.filter((s) => s.sight));
};
const wide = { pullComp: 1, pullCompPct: 0 };
const side: [Vec2, Vec2] = [[40.6, 15], [40.6, 25]];
const cases: [string, number, number][] = [
  ["under the lengthened ends", sight(side, wide), 0],
  ["10 % of the row's length, 3.5 mm out", sight([[43.5, 15], [43.5, 25]], { pullComp: 0, pullCompPct: 0.1 }), 0],
  ["rows turned by 90 degrees, above their ends", sight([[15, 40.6], [25, 40.6]], wide, 90), 0],
  ["past the lengthened ends", sight([[41.3, 15], [41.3, 25]], wide), 10],
  ["beside the last row", sight([[15, 40.6], [25, 40.6]], wide), 10],
  ["ba.3 without compensation", sight(side, { pullComp: 0, pullCompPct: 0 }), 10],
];
for (const [name, mm, want] of cases) check(Math.abs(mm - want) < 0.02, `ba.2 ${name}: ${mm.toFixed(2)} mm in sight of 10, expected ${want}`);

const bandOf = (stitch: object) => { const f = obj("f", "k1", "fill", [square], { pullComp: 1, pullCompPct: 0.1, ...stitch }); return fillBand(f, fillRings(f.paths), 0.05); };
check(!!bandOf({ method: "tatami" }) && !bandOf({ method: "tatami", pullComp: 0, pullCompPct: 0 }) && !bandOf({ method: "spiral" }) && !bandOf({ method: "circular" }), "ba.3 a band for a tatami with compensation only");

done("bordoAllargato");
