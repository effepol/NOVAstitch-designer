// Module r: the route knows what is sewn before it (rev 2062, 2066).
// r.2066.1 a move over a column of a thread before (not covered later) is over the sewing: the 1 mm limit (or the thread
// is cut there)
// r.2066.2 a move over the fill of another colour sewn before is in sight (rev 2066 B), not over the sewing
// r.2066.3 without anything before, as before (in sight)

import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import { satin } from "../font-creator/fontkit";
import { stradaA } from "./stradaA";

// two columns on one line, 2.5 mm apart (a move within «Cucitura dritta fino a», 3 mm)
const cols = [satin("A", 0, 0, 10, 0, 2), satin("B", 12.5, 0, 22.5, 0, 2)].map((o) => ({ ...o, thread: "k1" }));
// what lies across the gap, sewn before: a 3 mm wide band
const band: Vec2[][] = [[[10.3, -3], [12.2, -3], [12.2, 3], [10.3, 3]]];
const tot = (before?: { rings: Vec2[][]; fill: boolean; sight?: boolean }[]) => stradaA(cols, { rounds: 3, tries: 4, before })!.tot;

const none = tot(), col = tot([{ rings: band, fill: false }]), fill = tot([{ rings: band, fill: true, sight: true }]);
check(none.overNo === 0 && none.sightLen > 0, `r.2066.3 nothing before: the move in sight (${JSON.stringify(none)})`);
// rev 2307: over the sewing past the limit costs 1e7 per mm, so the route cuts the thread there (one trim more than with
// nothing before); a move with the thread cut is no piece over the sewing
check((col.overNo + col.late > 0 || col.trims > none.trims) && col.sightLen === 0, `r.2066.1 over a column sewn before: over the sewing, or the thread cut there (${JSON.stringify(col)})`);
check(fill.overNo === 0 && fill.late === 0 && Math.abs(fill.sightLen - none.sightLen) < 1e-6, `r.2066.2 over another colour's fill: in sight, as with nothing (${JSON.stringify(fill)})`);

done("r fili prima");
