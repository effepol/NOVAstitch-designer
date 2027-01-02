// Rev 2140–2141 (the human decision-maker): prova B and the metro's first point of the sparse copies.
// - pb.1 a piece over the sewing not allowed costs more than a trim, and stays priced so in every later round: the comb
//   (a spine with three teeth, every move a bridge), whose best walks all had one, gets a walk without it, same trim;
// - pb.2 the stitch into the first point of a «-rzN» copy is the sparse satin when the thread is within one row
//   (0.9 mm, as agreed with b) of the start of its sparse stretch: the engine puts that first point on the rail of
//   «from», not on «from» itself; before, only within 0.05 mm, and that stitch was a passage over the column.
import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, Vec2 } from "../../types";
import { satin } from "../font-creator/fontkit";
import { measurePlan } from "./planMeasure";
import { stradaA } from "./stradaA";

// pb.1
{
  const col = (id: string, a: Vec2, b: Vec2, w: number) => ({ ...satin(id, a[0], a[1], b[0], b[1], w), thread: "k1" }) as DesignObject;
  const comb = [col("SP", [0, 0], [30, 0], 2.2), col("T1", [5, 0], [5, 9], 1.8), col("T2", [15, 0], [15, 9], 1.8), col("T3", [25, 0], [25, 9], 1.8)];
  for (const sparse of [false, true]) {
    const r = stradaA(comb, { rounds: 40, tries: 60, candidates: 12, sparse })!;
    const best = r.candidates[0].tot;
    check(best.overNo === 0 && best.trims === 1, `pb.1 comb, sparse ${sparse ? "on" : "off"}: the best walk has no piece over the sewing not allowed (overNo ${best.overNo}, trims ${best.trims})`);
  }
}

// pb.2: column C sewn from x 10 back to x 2 (its last stitch 0.6 mm from the copy's «from»), then its copy C-rz1 sewn
// sparse from x 2.9 to 8, its first point on the far rail
{
  const C = { ...satin("C", 0, 0, 10, 0, 3), thread: "k1" } as DesignObject;
  const R = { ...satin("C-rz1", 0, 0, 10, 0, 3), thread: "k1", span: { from: [2, 0], to: [8, 0], sparse: true, underlay: "none" } } as unknown as DesignObject;
  const pts: [number, number, number][] = [];
  for (let k = 0; k <= 32; k++) pts.push([10 - k * 0.25, k % 2 ? 1.5 : -1.5, 0]);
  pts.push([2, 0.6, 0]);
  for (let k = 0; k <= 6; k++) pts.push([2.9 + k * 0.85, k % 2 ? 1.5 : -1.5, 1]);
  const plan = {
    coords: Float32Array.from(pts.flatMap((q) => [q[0], q[1]])),
    flags: new Uint8Array(pts.length),
    objects: Uint32Array.from(pts.map((q) => q[2])),
    threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
    stats: {},
  } as unknown as PlanData;
  const m = measurePlan([C, R], plan);
  const first = Math.hypot(2.9 - 2, -1.5 - 0.6), own = 6 * Math.hypot(0.85, 3);
  check(m.sparse >= own + first - 1e-3 && m.overNotAllowed < 1e-6, `pb.2 the stitch into the copy's first point (${first.toFixed(2)} mm, from 0.60 mm off «from») is sparse satin with the copy's own ${own.toFixed(2)} mm («rado» ${m.sparse.toFixed(2)} mm, over not allowed ${m.overNotAllowed.toFixed(2)} mm)`);
}

done("provaB");
