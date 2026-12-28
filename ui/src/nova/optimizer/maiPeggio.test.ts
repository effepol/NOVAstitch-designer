// Module r: «mai peggio di oggi» (rev 1970), the rule alone.
// - n.1 after better in a measure, the ones before equal: after stays;
// - n.2 one trim more (the measures before it equal): before stays, by the trims, even with less in sight;
// - n.3 a red in after: before stays, whatever the measures;
// - n.4 parity (lengths within 0.1 mm): before stays;
// - n.5 the order: pieces over 1 mm before trims, trims before thread in sight;
// - n.6 the message's changes: every measure that changes, in the order of importance, lengths to the tenth;
// - n.7 rev 2198: the travel with the thread cut, last: it decides when all the others are equal (less: after stays;
//   more: before stays, by it; within 0.1 mm: parity), never before them (less of it with more in sight: before stays);
//   absent on one side (numbers written before rev 2198): 0.

import { check, done } from "../core/testkit";
import { netChanges, neverWorse, wholeSide, type NetSide } from "./maiPeggio";
import type { PlanMeasure } from "./planMeasure";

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
  // the human decision-maker's rule (rev 2893): over «Cucitura dritta fino a» the thread is cut, no exception
  const none = side({ trims: 9, sight: 40 }), had4 = side({ trims: 9, sight: 40, tooLong: 4 });
  const after = (tooLong?: number) => side({ trims: 1, sight: 4, ...(tooLong ? { tooLong } : {}) });
  const never = [neverWorse(none, after(3.27)), neverWorse(had4, after(8)), neverWorse(had4, after(4.1))], kept = [neverWorse(none, after()), neverWorse(had4, after(4)), neverWorse(had4, after(3.5)), neverWorse(had4, after())];
  check(never.every((v) => v.keep === "before" && v.by === "tooLong") && kept.every((v) => v.keep === "after"),
    `n.8 a passage over the limit and longer than the longest there was: never, not even for eight trims less (${never.map((v) => v.keep)} / ${kept.map((v) => v.keep)})`);
}
{
  const of = (longestSight: number, fillMax?: number) => wholeSide({ pieces: [], jumps: [], longestSight, fillMax } as unknown as PlanMeasure).tooLong;
  check(of(2.99, 3) === undefined && of(3.27, 3) === 3.27 && of(3.27, 4) === undefined && of(9) === undefined, `n.9 the limit is the design's own «Cucitura dritta fino a» (${of(2.99, 3)} ${of(3.27, 3)} ${of(3.27, 4)} ${of(9)})`);
}
done("r mai peggio");
