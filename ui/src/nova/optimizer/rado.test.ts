// Module r: the sparse satin over a column already sewn (rev 2085–2089, 2093; 0's engine, span.sparse).
// A long column H across, and five short columns of the same thread above and below it, alternating: the route sews H
// in visits, and where it must cross a visit of H already sewn it sews a copy «H-rzN» with span.sparse.
// - rz.1 at least one «-rzN», each with span.sparse true and no underlay, a copy of H;
// - rz.2 each runs across H: from one rail to the other (its ends 2.5 mm apart or more across a column 3 mm wide);
// - rz.3 one thread, one trim (the end's);
// - rz.4 the measure (planMeasure): the sparse stitches are «rado», at least the length of the copies' spans (the
//   first stitch, from span.from, included: over a narrow column 0's engine crosses it in that one stitch);
// - rz.5 sparse false: no «-rzN».

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const P = { rounds: 150, tries: 400 };
const col = (id: string, x0: number, y0: number, x1: number, y1: number) => ({ ...satin(id, x0, y0, x1, y1, 3), thread: "k1" }) as DesignObject;
const doc: StitchDocument = {
  ...emptyDoc(),
  threads: [RED],
  objects: [col("H", 0, 10, 40, 10), col("A1", 5, 2, 5, 7), col("B1", 12, 13, 12, 18), col("A2", 19, 2, 19, 7), col("B2", 26, 13, 26, 18), col("A3", 33, 2, 33, 7)],
};
type Span = { from: number[]; to: number[]; underlay?: string; sparse?: boolean };
const spanOf = (o: DesignObject) => (o as DesignObject & { span?: Span }).span;
const d2 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const out = optimizeDesignAWith(eng, doc, P).doc.objects;
const rz = out.filter((o) => /-rz\d+$/.test(o.id));
check(rz.length > 0 && rz.every((o) => o.id.startsWith("H-") && spanOf(o)?.sparse === true && spanOf(o)?.underlay === "none"),
  `rz.1 copies of H sewn sparse, span.sparse, no underlay (${rz.map((o) => o.id).join(" ")}; ${out.map((o) => o.id).join(" ")})`);
const across = rz.map((o) => Math.abs(spanOf(o)!.from[1] - spanOf(o)!.to[1]));
check(across.every((d) => d >= 2.5), `rz.2 each runs across H (${across.map((d) => d.toFixed(2)).join(" ")} mm)`);
const plan = planWith(eng, { ...doc, objects: out });
let trims = 0;
for (const f of plan.flags) if (f & FLAG.TRIM) trims++;
check(trims === 1, `rz.3 one trim, the end's (${trims})`);
const m = measurePlan(out, plan);
const spans = rz.reduce((t, o) => t + d2(spanOf(o)!.from, spanOf(o)!.to), 0);
check(m.sparse >= spans - 0.05, `rz.4 «rado» ${m.sparse.toFixed(2)} mm, at least the spans ${spans.toFixed(2)} mm`);
const off = optimizeDesignAWith(eng, doc, { ...P, sparse: false }).doc.objects;
check(!off.some((o) => /-rz\d+$/.test(o.id)), `rz.5 sparse false: no copy (${off.map((o) => o.id).join(" ")})`);

done("r sparse satin");
