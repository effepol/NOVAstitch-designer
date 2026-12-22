// Rev 2368 (Signor Poletti), «punto di giunta sopra il cucito»: one stitch alone at the join between two visits of the
// same column (the last point of one visit to the first of the next, the same visitOf, both satin), over the satin
// already sewn, is allowed up to VISIT_JOIN_OVER_SEWN (planMeasure.ts, the one definition: the metro here, r's judge in
// stradaA.ts); every other piece keeps 1 mm (or the design's overMax). b's bench metro has the same rule (4f8702f).
// pg.1: a column sewn in two visits, the second joined back over the first: its joint stitch, 1.4 / 2.2 / 2.6 mm over
//       the cover just sewn, is allowed; with the rule off (visitJoin 0) it is not.
// pg.2: the same stitch between two different columns (visitOf not equal): not allowed.
// pg.3: the engine trims a longer join (beyond its trim distance): no piece at all.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, type StradaAEngine } from "./stradaAEngine";
import { measurePlan, VISIT_JOIN_OVER_SEWN } from "./planMeasure";
import piece from "./rado-13-pezzo.json";

void satin; // fontkit loads the engine (as rado.test)
const eng = new StitchEngine() as unknown as StradaAEngine;
const base = piece as unknown as StitchDocument;
const col = (id: string): DesignObject =>
  ({
    id, name: id, thread: base.objects[0].thread, visible: true, locked: false, trimAfter: false, stopAfter: false,
    paths: [{ closed: false, nodes: [{ p: [0, 0] }, { p: [20, 0] }] }, { closed: false, nodes: [{ p: [0, 4] }, { p: [20, 4] }] }],
    stitch: { type: "satin", density: 0.4, underlay: false },
  }) as unknown as DesignObject;
/** The column C: a first visit from x = a back to 0.3, a second joined to it from x = a on (its visitOf: `of`). */
const twoVisits = (a: number, of = "C") => {
  const v1 = { ...col("C"), id: "C-v1", visitOf: "C", span: { from: [a, 2], to: [0.3, 2], underlay: "none" } };
  const v2 = { ...col(of), id: `${of}-v2`, visitOf: of, link: "join", span: { from: [a, 2], to: [19.7, 2], underlay: "none" } };
  const doc = { ...base, objects: [v1, v2] } as unknown as StitchDocument;
  const pl = planWith(eng, doc);
  return { on: measurePlan(doc.objects, pl), off: measurePlan(doc.objects, pl, { visitJoin: 0 }) };
};

check(VISIT_JOIN_OVER_SEWN === 3, "pg the parameter: 3 mm (decisioni.tsv, rev 2368)");
for (const a of [2, 2.5, 3]) {
  const { on, off } = twoVisits(a);
  const p = on.pieces.filter((x) => x.length > 1);
  check(p.length === 1 && p[0].parts.length === 1 && p[0].length <= VISIT_JOIN_OVER_SEWN, `pg.1 join at ${a} mm: one piece of one stretch, ${p.map((x) => x.length.toFixed(2)).join()} mm`);
  check(on.overNotAllowed < 1e-9 && off.overNotAllowed > 1, `pg.1 allowed with the rule (${on.overNotAllowed.toFixed(2)}), not without (${off.overNotAllowed.toFixed(2)})`);
}
{
  const { on } = twoVisits(2.5, "D");
  check(on.overNotAllowed > 1, `pg.2 two different columns: not allowed (${on.overNotAllowed.toFixed(2)} mm)`);
}
{
  const { on, off } = twoVisits(6);
  check(on.pieces.length === 0 && off.overNotAllowed === 0 && on.trims > 0, `pg.3 a 6 mm join: the engine trims, no piece (trims ${on.trims})`);
}

done("r the joint stitch over the sewing, up to VISIT_JOIN_OVER_SEWN (rev 2368)");
