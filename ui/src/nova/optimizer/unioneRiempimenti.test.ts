// Module r (board B57, rev 2457, human decision-maker): two fills about 2 mm apart (the case «rettangoli»). The thread
// goes from one to the other in one stitch over the empty fabric: no needle point between the two, one trim (the last).
// Before, the way was a passage sewn in stitches of the passages' length: 2.53 mm in two of 1.26, one point in the void.
// Board B67 (rev 2465): «Cucitura dritta fino a» (3 mm) counts from border to border: joined up to 3 mm, a trim beyond
// (3.05). Before, it counted from the entries 0.3 mm inside each fill: a trim from 2.4 mm on.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const rect = (id: string, x0: number, y0: number, x1: number, y1: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("fill"),
     paths: [{ closed: true, nodes: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => ({ p })) }] }) as unknown as DesignObject;
for (const gap of [1.2, 1.8, 2.22, 2.4, 2.7, 3, 3.05]) for (const back of [false, true]) {
  const e = emptyDoc(), y = 58.07 + gap, R = [rect("R1", 28, 29.33, 60.55, 58.07), rect("R2", 43.1, y, 80.7, 80.6)];
  const d = { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: back ? R.reverse() : R, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { verdict: { keep: string }; after: { trims: number; pieces: number } } };
  const name = `${gap} mm, ${back ? "R2, R1" : "R1, R2"}`, p = planWith(eng, a.doc);
  check(a.report.verdict.keep === "after" && a.report.after.trims === (gap > 3 ? 2 : 1) && a.report.after.pieces === 0, `ur ${name}: optimized, ${a.report.after.trims} trim, ${a.report.after.pieces} pieces over the sewing`);
  // the void between the two outlines, less the rows' own reach past them (0.5 mm)
  const inVoid = Array.from(p.flags).filter((f, i) => !(f & 31) && p.coords[2 * i + 1] > 58.07 + 0.5 && p.coords[2 * i + 1] < y - 0.5).length;
  check(inVoid === 0, `ur ${name}: needle points in the void ${inVoid}`);
}
done("unioneRiempimenti");
