// Module s, for module r: the speed-ups of road A (ideas 1-3 of studi/percorsi-ottimizzati/velocita, private
// repository) must give the same result as before, to the bit. Small designs with no engine: every candidate of
// stradaA (its route and model numbers) fingerprinted and compared with the fingerprints of the code before the
// speed-ups (claude/r-motore 9662bcb). The bench designs 01, 03, 04 and 13 are checked the same way, with their
// hashes, in the private repository (velocita/02-patch.md).
import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { stradaA } from "./stradaA";

const col = (id: string, a: Vec2, b: Vec2, width = 2): DesignObject => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / len) * (width / 2), ny = ((b[0] - a[0]) / len) * (width / 2);
  return {
    id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false,
    paths: [
      { closed: false, nodes: [{ p: [a[0] + nx, a[1] + ny] }, { p: [b[0] + nx, b[1] + ny] }] },
      { closed: false, nodes: [{ p: [a[0] - nx, a[1] - ny] }, { p: [b[0] - nx, b[1] - ny] }] },
    ],
    stitch: defaultStitch("satin") as DesignObject["stitch"],
  } as DesignObject;
};
/** A fingerprint of a value: FNV-1a over its JSON, numbers to 9 decimals. */
const fp = (x: unknown) => {
  // rev 2093: a candidate's sparseLen (the sparse satin over columns) left out when 0, so the fingerprints stay
  const s = JSON.stringify(x, (_k, v) => (_k === "sparseLen" && v === 0 ? undefined : typeof v === "number" ? Number(v.toFixed(9)) : v));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0") + ":" + s.length;
};

const fill = (id: string, x: number, y: number, w: number, h: number): DesignObject =>
  ({
    id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false,
    paths: [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + w, y] }, { p: [x + w, y + h] }, { p: [x, y + h] }] }],
    stitch: defaultStitch("fill") as DesignObject["stitch"],
  }) as DesignObject;
const cases: { name: string; satins: DesignObject[]; fills?: DesignObject[]; joints?: { a: string; b: string; at: Vec2 }[] }[] = [
  { name: "L", satins: [col("A", [0, 0], [10, 0]), col("B", [10, 0], [10, 10])] },
  {
    // a knot: crossings, heads on sides, a column apart (a trim), contacts given as m's group graph gives them
    name: "knot",
    satins: [
      col("A", [0, 0], [20, 0], 2.5), col("B", [10, -8], [10, 12], 2), col("C", [0, 0], [6, 10], 1.8),
      col("D", [6, 10], [20, 10], 2.2), col("E", [20, 0], [20, 10], 2), col("F", [3, 5], [16, 5], 1.5),
      col("G", [30, 0], [30, 9], 2),
    ],
    joints: [
      { a: "A", b: "B", at: [10, 0] }, { a: "B", b: "F", at: [10, 5] }, { a: "C", b: "F", at: [3, 5] },
      { a: "D", b: "B", at: [10, 10] }, { a: "E", b: "F", at: [16, 5] },
    ],
  },
  {
    // a ring of six columns, two spokes
    name: "ring",
    satins: [
      col("R1", [0, 0], [8, 0]), col("R2", [8, 0], [12, 7]), col("R3", [12, 7], [8, 14]),
      col("R4", [8, 14], [0, 14]), col("R5", [0, 14], [-4, 7]), col("R6", [-4, 7], [0, 0]),
      col("S1", [4, 0], [4, 14], 1.6), col("S2", [-4, 7], [12, 7], 1.6),
    ],
    joints: [{ a: "S1", b: "S2", at: [4, 7] }],
  },
  {
    // a fill between two columns (rev 1922): the fill is a hub node with a loop of its own in the walks' graph,
    // sewn the last time the route passes there
    name: "fillhub",
    satins: [col("A", [0, 0], [10, 0]), col("B", [24, 0], [34, 0])],
    fills: [fill("F", 12, -3, 10, 6)],
  },
  {
    // a barbell: two rings joined by one column. The middle column's pieces are bridges of the walk's graph,
    // so Fleury's check in ordered() decides here; the F speed-ups of the check must not move a single draw.
    name: "barbell",
    satins: [
      col("P1", [0, 0], [8, 0]), col("P2", [8, 0], [8, 8]), col("P3", [8, 8], [0, 8]), col("P4", [0, 8], [0, 0]),
      col("Q1", [20, 0], [28, 0]), col("Q2", [28, 0], [28, 8]), col("Q3", [28, 8], [20, 8]), col("Q4", [20, 8], [20, 0]),
      col("M", [8, 0], [20, 0], 1.6),
    ],
  },
  {
    // a comb: a spine with three teeth, no cycle at all - every edge is a bridge
    name: "comb",
    satins: [
      col("SP", [0, 0], [30, 0], 2.2),
      col("T1", [5, 0], [5, 9], 1.8), col("T2", [15, 0], [15, 9], 1.8), col("T3", [25, 0], [25, 9], 1.8),
    ],
  },
];
// the fingerprints of claude/r-motore 9662bcb (before the speed-ups), rounds 40, tries 60, candidates 12;
// fillhub, barbell and comb: taken on 6e43843 (fills in road A), before the speed-ups of the Fleury check.
// Rev 1980 (module r): «cucitura dritta fino a» measured on the rails adds straight moves between columns whose centres
// are 3-5 mm apart: knot, ring and comb have such columns and their candidates change by that rule (was knot
// 15de29a5:11802, ring 05a4a4fd:11443, comb c777d995:14383); L, fillhub and barbell have none and stay as they were.
// Rev 2046 (module r, cases 7–11 of rule 1980): visits cut where two columns' rails come nearest, short moves whose
// needle points are farther than the limit dropped, the entry on the worse rail: knot and comb have columns whose rails
// come within the limit and change (were knot ef5d3e0a:11509, comb 2ecd8a87:14319); L, ring, fillhub, barbell stay
// Rev 2140–2141 (prova B, Signor Poletti): a piece over the sewing not allowed costs more than a trim and stays priced
// so in every later round: comb's best walk had one (overNo 1, every candidate); now the walks without it are found
// (overNo 0, the same trim), and sparse off and on differ (was comb 5e79396f:14279 for both); the others stay
// PR 5 (b) (module r, Architect 15/12): a fill left by a move ends on its outline where the move crosses it. In fillhub
// the fill F's E goes from 21.7 (FILL_SE inside) to 22 (its outline) and the move to B starts there, 2.3 → 2 mm; nothing
// else in any candidate moves (was fillhub f4d45a1f:2528); the other cases have no fill and stay
// Rev 2197, defect 1 (module r): the Euler walks start from the other end too (every other shuffled one). Comb (no
// cycle: where a walk starts decides it) changes: sparse off the same best (empty 22.93 mm) and 12 candidates (were 10),
// sparse on a better best (empty 22.93 → 22.45 mm) (were comb efd75989:72841 off, c96c5399:50901 on); the others stay
// With #413 (the judge divides a passage with the written passage length) under it, comb on keeps the same walk: one
// sparse piece of T2 ends 0.001 mm away (15.33288 → 15.33302), sight 1.19923 → 1.19820 mm (was c02b4b36:43867 on)
// Rev 2305, 2307 (module r): every weight in the metro's unit (thread in sight 100 per mm for every move, over not
// allowed 1e7 per mm, sparse per mm; no spare trim) and the model's numbers with them (overNo in mm; sightLen with the
// moves over not allowed and the stretches in sight of the moves covered but for them), and every move read with the
// metro's rule on its line (rev 2300 a: its stitches and the metro's tries, not «in sight whole»): knot, ring, fillhub and comb
// change (were knot 5bf156e7:11501, ring bab51113:11221, fillhub 25677d54:2522, comb 37e7b94c:87699 off,
// 8e344b95:43867 on); L and barbell stay
// Rev 2368 (Signor Poletti, module r): the joint stitch between two visits of the same column, over the satin already
// sewn, allowed up to VISIT_JOIN_OVER_SEWN (3 mm): comb changes, a better best with the same trim and no piece over not
// allowed (with rev 2305/2307 above: were comb c08b9767:96190 off, b9c13a88:39359 on); the others stay
// Rev 2366 point 1 (module r, rz13.5): the way on after a sparse satin starts at its last stitch as the engine sews it
// (sparseAsSewn), not at span.to; with the three above, comb: the same numbers as with rev 2368 alone (empty 22.45 mm off,
// 20.58 mm on, 1 trim, no piece over not allowed), a different walk among the equal ones; the others stay
const BEFORE: Record<string, string | { off: string; on: string }> = {
  L: "4747e7a3:2349",
  // cause 6 of the judge-metro test (23/12): the moves of a candidate carry the line the judge walks (walkedLine:
  // the exit from visitStarts end, the entry where the engine enters the column), so knot, ring, fillhub and comb have
  // new fingerprints. Without the moves' lines (a, b, line) the fingerprints are the same before and after: the same
  // route and numbers (knot ee4c228e:5707, ring 0bcca55e:4789, fillhub d16e555b:1341, comb f98d5fed:16178 / 24fb8a8b:16063)
  knot: "6d577472:12062",
  ring: "d8041ec9:11530",
  fillhub: "4ee46254:2634",
  barbell: "21ed60f8:9708",
  comb: { off: "2c2f22e6:31803", on: "74506619:31538" },
};

const print = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.STRADA_A_FP;
// Rev 2093, 2113, 2117, 2122 (module r, the sparse satin): with the sparse satin off and on every case is as before (rev
// 2113 changed comb, e670df53:14277, by a piece on a column's head; with the copy priced as the engine sews it and its
// ways in and out as the metro's, rev 2122, that route is no better)
for (const sparse of [false, true])
  for (const c of cases) {
    const r = stradaA(c.satins, { joints: c.joints, fills: c.fills, rounds: 40, tries: 60, candidates: 12, sparse });
    const b = BEFORE[c.name], got = fp(r?.candidates ?? null), want = typeof b === "string" ? b : sparse ? b.on : b.off;
    if (print) console.log(`  ${sparse ? "on " : "off"} ${JSON.stringify(c.name)}: ${JSON.stringify(got)},`);
    else check(got === want, `road A, ${c.name}, sparse satin ${sparse ? "on" : "off"}: the same candidates as before the speed-ups (${got}, before ${want})`);
  }

done("stradaA-speed");
