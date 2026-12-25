// Rev 2568 (human decision-maker): every uncovered stretch of thread in a row is at most «Sew straight up to»
// (machine.sewThrough, 3 mm in a new design), in the whole design; longer, the thread is cut. Covered thread is free.
// sc.1: planMeasure `bare`: a stitch half under a satin sewn after counts only the uncovered part.
// sc.2: three manual lines 3 mm apart: the way back along the middle one, 30 mm uncovered, is cut; the 3 mm between two stay.
// sc.3: the same lines with the limit at 2, 3 and 40 mm: three different answers.
// sc.4: the same drawing with the limit above every way: the same objects as with no limit asked.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { satin } from "../font-creator/fontkit";
import { emptyDoc } from "../../store";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";

void satin; // fontkit loads the engine (as rado.test)
const eng = optimizerEngine();
const line = (id: string, type: "running" | "manual", pts: [number, number][], more: object = {}): DesignObject =>
  ({
    id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false,
    paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: type === "manual" ? { type } : { type, length: 2.5 }, ...more,
  }) as unknown as DesignObject;
const docOf = (objects: DesignObject[], sewThrough?: number): StitchDocument =>
  ({ ...emptyDoc(), threads: [{ id: "t1", name: "", color: "#000000", brand: "", code: "" }], objects, ...(sewThrough === undefined ? {} : { machine: { ...emptyDoc().machine, sewThrough } }) }) as unknown as StitchDocument;
const barest = (d: StitchDocument, limit = 3) => {
  const m = measurePlan(d.objects, planWith(eng, d), { sewThrough: limit });
  return { trims: m.trims, sight: m.sight, long: Math.max(0, ...m.bare.map((b) => b.length)) };
};

{
  // a line, a join of 8 mm to the next, and a column sewn after over the join from x = 12 on
  const column = { ...line("c", "running", [[0, 0]]), paths: [-2, 2].map((y) => ({ closed: false, nodes: [{ p: [12, y] }, { p: [30, y] }] })), stitch: { type: "satin", density: 0.4, underlay: false } } as unknown as DesignObject;
  const d = docOf([line("a", "running", [[0, 0], [10, 0]], { link: "join" }), line("b", "running", [[18, 0], [28, 0]], { link: "join" }), column]);
  const { long } = barest(d), pl = planWith(eng, d);
  // a satin covers from its needle points and half a thread around them (planMeasure.ts FILO, 0.2 mm)
  const from = Math.min(...Array.from(pl.objects).flatMap((o, i) => (d.objects[o]?.id === "c" ? [pl.coords[2 * i]] : [])));
  check(from > 11 && Math.abs(long - (from - 0.2 - 10)) < 0.05, `sc.1 a join of 8 mm, the column covers it from ${from.toFixed(2)}: uncovered ${long.toFixed(2)}`);
}

const three = (sewThrough?: number) => docOf([47, 50, 53].map((x, i) => line(`m${i}`, "manual", Array.from({ length: 13 }, (_, k) => [x, 35 + k * 2.5] as [number, number]))), sewThrough);
const run = (sewThrough?: number) => {
  const d = three(sewThrough), a = stradaAAnswer(eng, { doc: d });
  return { ...barest(a.report.verdict.keep === "after" ? a.doc : d, sewThrough ?? 3), objects: JSON.stringify(a.doc.objects.map((o) => [o.link ?? null, o.paths])) };
};
const base = run(), two = run(2), free = run(40);
check(base.long <= 3.01 && base.sight > 2.9, `sc.2 no stretch beyond 3 mm, the 3 mm between two lines stay: ${base.long.toFixed(2)} trims ${base.trims}`);
check(two.trims > base.trims && base.trims > free.trims, `sc.3 limit 2, 3, 40: fewer trims each: ${two.trims} ${base.trims} ${free.trims}`);
check(two.long <= 2.01 && free.long > 30, `sc.3 the longest stretch follows the limit: ${two.long.toFixed(2)} ${free.long.toFixed(2)}`);
check(run(60).objects === free.objects, "sc.4 a limit above every way changes nothing");

done("scoperto");
