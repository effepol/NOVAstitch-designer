// Module r (rev 2440, board B40 case b): two tatami fills of one colour, 15 × 10 mm, 3.5 mm apart (3 mm
// until rev 2465: now sewn, unioneRiempimenti). The way between them is a
// trim (over «Cucitura dritta fino a»), and the needle goes from the first's side to the
// second's near side, in either order. Before: next to a trim S and E were left to the engine, whose own corners are far.
// - lt.1 the design's order and the opposite one, rows at 0°, 45°, 90°: the travel with the thread cut is the gap (A2 of
//   the bench asks for 4 mm at most), trims as in the design, nothing over the sewing not allowed;
// - lt.2 the first fill's S and the last one's E stay the engine's own.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const fill = (id: string, x: number, angle: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { ...defaultStitch("fill"), angle },
     paths: [{ closed: true, nodes: [[x, 40], [x + 15, 40], [x + 15, 50], [x, 50]].map((p) => ({ p })) }] }) as unknown as DesignObject;
type Side = { trims: number; pieces: number; cutTravel: number };
for (const angle of [0, 45, 90]) for (const back of [false, true]) {
  const e = emptyDoc(), R = [fill("R1", 20, angle), fill("R2", 38.5, angle)];
  const d = { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: back ? R.reverse() : R, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { before: Side; after: Side; verdict: { keep: string } } };
  const { before, after, verdict } = a.report, kept = verdict.keep === "after" ? after : before;
  check(kept.cutTravel <= 3.6 && kept.trims === before.trims && kept.pieces === 0,
    `lt.1 rows at ${angle}°, ${back ? "the far fill first" : "the design's order"}: cut travel ${before.cutTravel.toFixed(1)} → ${kept.cutTravel.toFixed(1)} mm, trims ${before.trims} → ${kept.trims}`);
  const [A, B] = a.doc.objects as (DesignObject & { start?: Vec2; end?: Vec2 })[];
  check(!A.start && !!A.end && !!B.start && !B.end, `lt.2 rows at ${angle}°, ${back ? "far first" : "in order"}: the ends of the route left to the engine (E ${A.end}, S ${B.start})`);
}

done("latiTatami");
