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
// - n.9 rev 2465, 2896: two passages in a row are one stretch, cut there, with the rest kept;
// - n.11 board B245.4: a jump without a trim counts as the thread it leaves;
// - n.10 rev 2588, 2090: a way along a line of the same thread is not thread in sight.

import { check, done } from "../core/testkit";
import { netChanges, neverWorse, wholeSide, type NetSide } from "./maiPeggio";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { optimizerEngine } from "./optimizerEngine";
import { measurePlan, type PlanMeasure } from "./planMeasure";
import { planWith } from "./stradaAEngine";
import { cutStretches } from "./tratti";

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
  const long = (length: number, x: number) => ({ length, points: [[x, 0], [x, length]] as [number, number][], from: 0, to: 1, over: true });
  const of = (...longStretches: ReturnType<typeof long>[]) => ({ ...wholeSide({ pieces: [], jumps: [], longStretches } as unknown as PlanMeasure, [long(8, 0)]), trims: 1, sight: 4 });
  const from = side({ trims: 9, sight: 40 });
  const never = [of(long(3.27, 20)), of(long(7, 20)), of(long(8, 0), long(4, 20))].map((a) => neverWorse(from, a)), kept = [of(), of(long(8, 0))].map((a) => neverWorse(from, a));
  check(never.every((v) => v.keep === "before" && v.by === "tooLong") && kept.every((v) => v.keep === "after"),
    `n.8 a new stretch over the limit: never, not for eight trims less nor with a longer one drawn elsewhere (${never.map((v) => v.keep)} / ${kept.map((v) => v.keep)})`);
}
{
  // … and the thread is cut there: two lines 5 mm apart, joined by two passages in a row of 2.5 mm, with nothing sewn between
  // them; a third line beside the second, 2 mm away, stays joined
  const line = (id: string, type: string, ...p: [number, number][]) => ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, link: "join", stitch: { type, length: 2.5, tolerance: 0.2, repeats: 1 }, paths: [{ closed: false, nodes: p.map((q) => ({ p: q })) }] });
  const design = (...objects: ReturnType<typeof line>[]) => ({ ...emptyDoc(), threads: [{ id: "k", name: "", color: "#000000", brand: "", code: "" }], objects }) as unknown as StitchDocument;
  const eng = optimizerEngine(), sew = (doc: StitchDocument) => { const plan = planWith(eng, doc); return { doc, plan, m: measurePlan(doc.objects, plan, { sewThrough: 3 }) }; };
  const was = sew(design(line("a", "running", [10, 10], [10, 30]), line("a-rp1", "running", [10, 30], [12.5, 30]), line("a-rp2", "running", [12.5, 30], [15, 30]), line("b", "running", [15, 30], [15, 10]), line("b-rp3", "running", [15, 10], [17, 10]), line("c", "running", [17, 10], [17, 30])));
  const now = cutStretches(was, [], sew), kept = now.doc.objects.map((o) => o.id).join();
  check(was.m.longStretches.length === 1 && was.m.longestSight > 4.9 && now.m.trims === was.m.trims + 1 && !now.m.longStretches.length && kept === "a,b,b-rp3,c",
    `n.9 two passages in a row are one stretch: cut there, the others stay (${was.m.longestSight.toFixed(2)} → ${now.m.longestSight.toFixed(2)} mm, trims ${was.m.trims} → ${now.m.trims}, ${kept})`);
  // board B245.4: a jump the program left without a trim is thread on the cloth too, one stretch with the passage before it
  const hop = (last: string) => sew(design(line("a", "running", [10, 10], [10, 30]), { ...line("a-rp1", "running", [10, 30], [12, 30]), link: last } as never, line("b", "running", [14, 30], [14, 10]))).m;
  check(hop("jump").longStretches.length === 1 && Math.abs(hop("jump").longestSight - 4) < 0.15 && hop("jump").trims === 1, `n.11 a passage and a jump without a trim, 2 mm each: one stretch of 4 (${hop("jump").longestSight.toFixed(2)} mm)`);
  // rev 2588, 2090: a way exactly along a line of the same thread is not thread in sight, however long
  const way = sew(design(line("d", "manual", ...Array.from({ length: 9 }, (_, k): [number, number] => [10, 30 - 2.5 * k])), { ...line("d-rp1", "running", [12, 10], [12, 30]), along: { line: "e", from: [12, 10], to: [12, 30] } } as never, line("e", "manual", ...Array.from({ length: 9 }, (_, k): [number, number] => [12, 30 - 2.5 * k]))));
  check(!way.m.longStretches.length && way.m.longestSight < 2.1, `n.10 20 mm along a line of single stitches: not in sight (${way.m.longestSight.toFixed(2)} mm)`);
  // the same when the line is already sewn: the thread goes back over it to the next piece
  const back = sew(design(line("f", "running", [10, 10], [10, 30]), line("f-rp1", "running", [10, 30], [10, 10]), line("g", "running", [10.5, 10], [30, 10])));
  check(!back.m.longStretches.length && back.m.longestSight < 1, `n.10 back along a line just sewn: that line sewn twice (${back.m.longestSight.toFixed(2)} mm)`);
}
done("r mai peggio");
