// Module r: «mai peggio di oggi» (rev 1970), the rule alone.
// - n.1 after better in a measure, the ones before equal: after stays;
// - n.2 one trim more (the measures before it equal): before stays, by the trims, even with less in sight;
// - n.3 a red in after: before stays, whatever the measures;
// - n.4 parity (lengths within 0.1 mm): before stays;
// - n.5 the order: pieces over 1 mm before trims, trims before thread in sight;
// - n.6 the message's changes: every measure that changes, in the order of importance, lengths to the tenth;
// - n.7 rev 2198: the travel with the thread cut, last: it decides when all the others are equal (less: after stays;
//   more: before stays, by it; within 0.1 mm: parity), never before them (less of it with more in sight: before stays);
//   absent on one side (numbers written before rev 2198): 0;
// - n.8 rev 2893–2894: no new stretch in sight over the limit, whatever else gets better;
// - n.9 and the program cuts it there, with the rest of the route kept.

import { check, done } from "../core/testkit";
import { netChanges, neverWorse, wholeSide, type NetSide } from "./maiPeggio";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { optimizerEngine } from "./optimizerEngine";
import { measurePlan, type PlanMeasure } from "./planMeasure";
import { planWith, stradaAAnswer } from "./stradaAEngine";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });

const side = (o: Partial<NetSide> = {}): NetSide => ({ pieces: 0, piecesLen: 0, trims: 3, jumps: 0, sight: 5, overOk: 1, ...o });

{
  const v = neverWorse(side(), side({ trims: 2, sight: 7 }));
  check(v.keep === "after" && v.by === "trims", `n.1 one trim less, more in sight: after stays (${JSON.stringify(v)})`);
}
{
  const v = neverWorse(side(), side({ trims: 4, sight: 1 }));
  check(v.keep === "before" && v.why === "worse" && v.by === "trims", `n.2 one trim more: before stays, by the trims (${JSON.stringify(v)})`);
}
{
  const v = neverWorse(side({ trims: 9 }), side({ trims: 1 }), ["s 2"]);
  check(v.keep === "before" && v.why === "red" && v.reds.join() === "s 2", `n.3 a red in after: before stays (${JSON.stringify(v)})`);
}
{
  const v = neverWorse(side({ sight: 5.04, overOk: 1 }), side({ sight: 5.12, overOk: 0.95 }));
  check(v.keep === "before" && v.why === "same", `n.4 within 0.1 mm: parity, before stays (${JSON.stringify(v)})`);
}
{
  const a = neverWorse(side({ pieces: 1, piecesLen: 1.3, trims: 1 }), side({ pieces: 0, trims: 5 }));
  const b = neverWorse(side({ trims: 2, sight: 0 }), side({ trims: 1, sight: 40 }));
  const c = neverWorse(side({ pieces: 2, piecesLen: 3 }), side({ pieces: 2, piecesLen: 2.5 }));
  check(a.keep === "after" && a.by === "pieces" && b.keep === "after" && b.by === "trims" && c.keep === "after" && c.by === "piecesLen", `n.5 the order: pieces, their length, trims, then in sight (${a.by}, ${b.by}, ${c.by})`);
}
{
  const ch = netChanges(side({ pieces: 3, piecesLen: 3.44, trims: 7, sight: 5.44 }), side({ trims: 1, sight: 4.61, overOk: 1.04 }));
  check(JSON.stringify(ch) === JSON.stringify([{ key: "pieces", before: 3, after: 0 }, { key: "piecesLen", before: 3.4, after: 0 }, { key: "trims", before: 7, after: 1 }, { key: "sight", before: 5.4, after: 4.6 }]), `n.6 the changes for the message (${JSON.stringify(ch)})`);
}
{
  const a = neverWorse(side({ cutTravel: 178.31 }), side({ cutTravel: 104.29 }));
  const b = neverWorse(side({ cutTravel: 100 }), side({ cutTravel: 120 }));
  const c = neverWorse(side({ cutTravel: 50.04 }), side({ cutTravel: 50.12 }));
  const d = neverWorse(side({ cutTravel: 178 }), side({ sight: 5.5, cutTravel: 10 }));
  const e = neverWorse(side(), side({ cutTravel: 0.05 }));
  const ch = netChanges(side({ cutTravel: 178.31 }), side({ cutTravel: 104.29 }));
  check(a.keep === "after" && a.by === "cutTravel" && b.keep === "before" && b.why === "worse" && b.by === "cutTravel" && c.why === "same" && d.keep === "before" && d.by === "sight" && e.why === "same" && JSON.stringify(ch) === JSON.stringify([{ key: "cutTravel", before: 178.3, after: 104.3 }]),
    `n.7 the travel with the thread cut, last (${a.by} ${b.by} ${c.why} ${d.by} ${e.why} ${JSON.stringify(ch)})`);
}
{
  // the human decision-maker's rule (rev 2893–2894): over «Cucitura dritta fino a» the thread is cut, no exception; the
  // stretches are asked one by one: only the user's own stay, where they were drawn
  const long = (length: number, x: number) => ({ length, points: [[x, 0], [x, length]] as [number, number][], from: 0, to: 1 });
  const of = (...longStretches: ReturnType<typeof long>[]) => ({ ...wholeSide({ pieces: [], jumps: [], longStretches } as unknown as PlanMeasure, [long(8, 0)]), trims: 1, sight: 4 });
  const from = side({ trims: 9, sight: 40 });
  const never = [of(long(3.27, 20)), of(long(7, 20)), of(long(8, 0), long(4, 20))].map((a) => neverWorse(from, a)), kept = [of(), of(long(8, 0))].map((a) => neverWorse(from, a));
  check(never.every((v) => v.keep === "before" && v.by === "tooLong") && kept.every((v) => v.keep === "after"),
    `n.8 a new stretch over the limit: never, not for eight trims less nor with a longer one drawn elsewhere (${never.map((v) => v.keep)} / ${kept.map((v) => v.keep)})`);
}
{
  // … and the thread is cut there, the rest of the route kept: three lines of single stitches 3 mm apart, sewn before in
  // one go with 33 mm in sight between the first and the second
  const line = (x: number) => ({ id: `l${x}`, name: `${x}`, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { type: "manual" }, paths: [{ closed: false, nodes: Array.from({ length: 13 }, (_, k) => ({ p: [x, 35 + 2.5 * k] })) }] });
  const doc = { ...emptyDoc(), threads: [{ id: "k", name: "", color: "#000000", brand: "", code: "" }], objects: [47, 50, 53].map(line) } as unknown as StitchDocument;
  const r = stradaAAnswer(optimizerEngine(), { doc }), m = measurePlan(r.doc.objects, planWith(optimizerEngine(), r.doc), { sewThrough: 3 });
  check(r.report.verdict.keep === "after" && m.trims < r.report.before.trims && !m.longStretches.length && m.longestSight <= 3.01, `n.9 a route with a stretch over 3 mm: cut there (trims ${r.report.before.trims} → ${m.trims}, the longest in sight ${m.longestSight.toFixed(2)} mm)`);
}
done("r mai peggio");
