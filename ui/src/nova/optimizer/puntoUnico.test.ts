// Module r with module 0 (rev 2469, 2500, human decision-maker): no needle point in the middle of nothing. A straight
// way over bare fabric is one stitch up to 5 mm, in the engine (crates/core sewn.rs, one definition and one value),
// for the joins between two objects and for the optimizer's passages. Here, what «Ottimizza disegno» delivers:
// - pu.1 a fill and a column with a gap between them, in the design's order and in the opposite one: sewn through, no
//   needle point in the gap;
// - pu.2 the judge reads a way by its line, not by its needle points: its thread in sight is the
//   plan's within 0,2 mm (the metro tries five points of each stitch), so it asks the engine nothing more;
// - pu.3 a passage written by the optimizer, sewn again as saved: one stitch up to 5 mm, as before beyond.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const make = (id: string, type: "fill" | "satin" | "running", lines: Vec2[][], closed: boolean, more: object = {}): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch(type), paths: lines.map((l) => ({ closed, nodes: l.map((p) => ({ p })) })), ...more }) as unknown as DesignObject;
const doc = (objects: DesignObject[]): StitchDocument => {
  const e = emptyDoc();
  return { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
};
/** The needle points with x strictly between the two limits. */
const between = (d: StitchDocument, x0: number, x1: number): number => {
  const p = planWith(eng, d);
  let n = 0;
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & 31) && p.coords[2 * i] > x0 && p.coords[2 * i] < x1) n++;
  return n;
};
type Side = { trims: number; sight: number; pieces: number };

const F = make("F", "fill", [[[0, 0], [12, 0], [12, 12], [0, 12]]], true);
for (const gap of [2.6, 2.9]) for (const back of [false, true]) {
  const C = make("C", "satin", [[[12 + gap, 0], [12 + gap, 12]], [[15 + gap, 0], [15 + gap, 12]]], false), R = [F, C];
  const a = stradaAAnswer(eng, { doc: doc(back ? R.reverse() : R), params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { after: Side; threads: { tot: Record<string, number> }[] } };
  const s = a.report.after, n = between(a.doc, 12.6, 11.4 + gap), name = `${gap} mm, ${back ? "the column first" : "the fill first"}`;
  check(s.trims === 1 && !s.pieces && n === 0, `pu.1 ${name}: trims ${s.trims}, needle points in the gap ${n}`);
  check(s.sight > 0 && Math.abs(s.sight - a.report.threads[0].tot.sightLen) <= 0.2, `pu.2 ${name}: in sight ${s.sight.toFixed(2)} mm, the judge's ${a.report.threads[0].tot.sightLen.toFixed(2)}`);
}

const way = (gap: number, id: string) => {
  const G = make("G", "fill", [[[12 + gap, 0], [24 + gap, 0], [24 + gap, 12], [12 + gap, 12]]], true, { start: [12 + gap, 6] });
  const P = make(id, "running", [[[12, 6], [12 + gap, 6]]], false, { start: [12, 6], link: "join", ties: "none" });
  return between(doc([{ ...F, end: [12, 6], link: "join" } as DesignObject, P, G]), 12.6, 11.4 + gap);
};
const one = [2.9, 4, 4.9].map((g) => way(g, "F-rp1")), more = way(5.6, "F-rp1"), own = way(4, "line");
check(one.every((n) => n === 0) && more >= 1 && own >= 1, `pu.3 a passage of 2,9 · 4 · 4,9 mm: ${one.join(" · ")} needle points in the gap; of 5,6 mm: ${more}; a line of the user's of 4 mm: ${own}`);

done("puntoUnico");
