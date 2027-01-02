// Module r: cases 7–11 of rule 1980 (the human decision-maker, rev 2046), with the three corrections of rev 2016. Small designs, no
// engine; the counters stradaA keeps in its timing.
// - k.1 the knot: visits cut where two columns' rails come nearest (6 cuts), two of them near a node: the node moved
//   instead (correction 2), seven pairs with a passage within the limit already: no cut (correction 1);
// - k.2 two parallel columns with their rails 2,5 mm apart: the passage between them is there already, no cut;
// - k.3 no good passage lost to the entry on the worse rail (correction 3) on these designs; the same result twice.
import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { stradaA } from "./stradaA";
const col = (id: string, a: Vec2, b: Vec2, width = 2): DesignObject => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / len) * (width / 2), ny = ((b[0] - a[0]) / len) * (width / 2);
  return { id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false,
    paths: [ { closed: false, nodes: [{ p: [a[0] + nx, a[1] + ny] }, { p: [b[0] + nx, b[1] + ny] }] }, { closed: false, nodes: [{ p: [a[0] - nx, a[1] - ny] }, { p: [b[0] - nx, b[1] - ny] }] } ],
    stitch: defaultStitch("satin") as DesignObject["stitch"] } as DesignObject; };
const run = (s: DesignObject[]) => stradaA(s, { rounds: 40, tries: 60, candidates: 12 })!;
const knot = [col("A", [0, 0], [20, 0], 2.5), col("B", [10, -8], [10, 12], 2), col("C", [0, 0], [6, 10], 1.8), col("D", [6, 10], [20, 10], 2.2), col("E", [20, 0], [20, 10], 2), col("F", [3, 5], [16, 5], 1.5), col("G", [30, 0], [30, 9], 2)];
const par = [col("A", [0, 0], [10, 0], 4), col("B", [0, 6.5], [10, 6.5], 4)];
const k = run(knot).timing, p = run(par).timing;
check(k.visitCuts === 6 && k.visitMoved === 2 && k.visitAlready === 7, `k.1 knot: cuts ${k.visitCuts}, nodes moved ${k.visitMoved}, pairs with a passage already ${k.visitAlready}`);
check(p.visitCuts === 0 && p.visitAlready === 1 && p.railMoves > 0, `k.2 parallel columns: no cut, the passage there already (cuts ${p.visitCuts}, already ${p.visitAlready}, moves on the rails ${p.railMoves})`);
check(k.entryLost === 0 && p.entryLost === 0, `k.3 entry on the worse rail: no good passage lost (${k.entryLost}, ${p.entryLost})`);
check(JSON.stringify(run(knot).candidates) === JSON.stringify(run(knot).candidates), "k.3 the same result twice");
done("casi711");
