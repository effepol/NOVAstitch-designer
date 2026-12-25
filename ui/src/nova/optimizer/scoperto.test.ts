// Rev 2568 (human decision-maker): every uncovered stretch of thread in a row is at most «Sew straight up to»
// (machine.sewThrough, 3 mm in a new design), in the whole design; longer, the thread is cut. Covered thread is free.
// sc.1: planMeasure `bare`: a stitch half under a satin sewn after counts only the uncovered part.
// sc.2: three manual lines 3 mm apart: the way back along the middle one runs over a drawn line of the same thread: it is
//       not cut (rev 2588), nor are the 3 mm between two lines.
// sc.3: the same passage 1 mm beside its line: 30 mm uncovered, cut.
// sc.4: the limit at 2 mm (machine.sewThrough): the 3 mm between two lines are cut too.
// sc.5: a limit above every way changes nothing.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { satin } from "../font-creator/fontkit";
import { emptyDoc } from "../../store";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import { longBare, withoutLongBare } from "./scoperto";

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

// three lines of manual stitch 3 mm apart, 30 mm long
const three = (sewThrough?: number) => docOf([47, 50, 53].map((x, i) => line(`m${i}`, "manual", Array.from({ length: 13 }, (_, k) => [x, 35 + k * 2.5] as [number, number]))), sewThrough);
const run = (sewThrough?: number) => {
  const d = three(sewThrough), a = stradaAAnswer(eng, { doc: d }), kept = a.report.verdict.keep === "after" ? a.doc : d;
  return { ...barest(kept, sewThrough ?? 3), kept, objects: JSON.stringify(a.doc.objects.map((o) => [o.link ?? null, o.paths])) };
};
const base = run();
check(base.trims === 1 && base.long <= 3.01 && base.sight > 35, `sc.2 the way back over the middle line is not cut (trims ${base.trims}, uncovered in a row ${base.long.toFixed(2)}, in sight ${base.sight.toFixed(1)})`);
{
  // the same objects, the passage `by` mm beside its line: what the measure says, and what the cut does with it
  const beside = (by: number) => {
    const objects = base.kept.objects.map((o) => (/-rp\d+$/.test(o.id) ? { ...o, start: o.start && ([o.start[0] + by, o.start[1]] as [number, number]), paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, p: [n.p[0] + by, n.p[1]] as [number, number] })) })) } : o)) as DesignObject[];
    const d = { ...base.kept, objects }, pl = planWith(eng, d), cut = longBare(objects, pl, measurePlan(objects, pl), 3);
    return { ...barest(d), cut, after: cut ? barest({ ...d, objects: withoutLongBare(objects, cut) }) : null };
  };
  const on = beside(0), off = beside(1);
  check(on.cut === null, "sc.3 the passage on its line: nothing to cut");
  check(off.long > 30 && off.cut !== null && off.after!.trims === on.trims + 1 && off.after!.long <= 3.01, `sc.3 1 mm beside the line: ${off.long.toFixed(1)} mm uncovered, cut (trims ${on.trims} -> ${off.after?.trims}, longest ${off.after?.long.toFixed(2)})`);
}
const two = run(2);
check(two.trims > base.trims && two.long <= 2.01, `sc.4 the limit at 2: the 3 mm between two lines are cut (trims ${base.trims} -> ${two.trims}, longest ${two.long.toFixed(2)})`);
check(run(60).objects === run(40).objects, "sc.5 a limit above every way changes nothing");

done("scoperto");
