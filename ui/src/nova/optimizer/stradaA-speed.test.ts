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
  // `col` came later too: the name of a stretch's column (#640), no part of the candidate's way
  const s = JSON.stringify(x, (_k, v) => (_k === "col" || (_k === "sparseLen" && v === 0) ? undefined : typeof v === "number" ? Number(v.toFixed(9)) : v));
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
// Rev 2140–2141 (prova B, the human decision-maker): a piece over the sewing not allowed costs more than a trim and stays priced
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
// Rev 2368 (the human decision-maker, module r): the joint stitch between two visits of the same column, over the satin already
// sewn, allowed up to VISIT_JOIN_OVER_SEWN (3 mm): comb changes, a better best with the same trim and no piece over not
// allowed (empty 22.93 → 22.45 mm off, 22.45 → 20.58 mm on; were comb 37e7b94c:87699 off, 8e344b95:43867 on); the others stay
// Rev 2457 and board B64 (module r: the mm in sight, the judge follows the thread as it is sewn, a move over the sewing
// changed in the same round): knot, fillhub and comb change. Best walks, before → now: knot the same 2 trims and nothing in
// sight (empty 37.15 → 37.41 mm); fillhub in sight 4.60 → 3.96 mm; comb the same trim, over allowed 2.61 → 0 off, 0 → 0 on,
// its covered way longer (17.88 → 35.03 off, 17.19 → 35.03 on) (were knot 5bf156e7:11501, fillhub 25677d54:2522, comb
// 8194fd10:28948 off, 0a6dd104:28856 on)
// Rev 2465 (board B67, module r): «cucitura dritta fino a» counts to a fill's border, not to the entry FILL_SE inside: in
// fillhub the column's node 2.87 mm from the fill has its move too, a second candidate (in sight 3.96 → 3.89 mm; the plan
// delivered by Ottimizza stays the one from the column's end) (was fillhub d4652be4:2554); the others stay
// Board B75, B88 (module r): the best rounds walked again with their joins' trims changed, after the search: in knot the first
// two candidates are the same as before (2 trims, nothing in sight, empty 37.41; 37.30) and two more come after them,
// 2 trims with some thread in sight (was knot 3fca2324:23092 for both); the others stay
// Board B226, B227 (module r): more routes checked at the end, chosen with the thread over sewn pieces counted. Every
// candidate of before is still there, first and the same to the bit; one more comes after them in knot (4 → 5) and in comb
// (1 → 2) (were knot 08827527:44232 off, d60a1073:44443 on, comb 5ff5940f:8125); the others stay
const BEFORE: Record<string, string | { off: string; on: string }> = {
  L: "4747e7a3:2349",
  knot: { off: "ebcd56b8:54803", on: "628cbe5b:55185" },
  ring: "bab51113:11221",
  fillhub: "816692fd:5288",
  barbell: "21ed60f8:9708",
  comb: "680925e1:15259",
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

// The steps of a line the moves go along are worked out once each, not once for every pair of points (10 GB kept on a
// snowflake of 99 columns): counted, never timed. The numbers do not grow with the walks tried.
{
  const N = 200, line = (id: string, nodes: Vec2[], closed: boolean): DesignObject =>
    ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed, nodes: nodes.map((p) => ({ p })) }], stitch: defaultStitch("running") as DesignObject["stitch"] }) as DesignObject;
  // six columns in a fan with their contour underlay, sewn before them (board B241)
  const fan = Array.from({ length: 6 }, (_, k) => { const t = (k * Math.PI) / 3; return col(`F${k}`, [Math.cos(t), Math.sin(t)], [9 * Math.cos(t), 9 * Math.sin(t)], 3); });
  const round: Vec2[] = Array.from({ length: N }, (_, k) => { const t = (2 * Math.PI * k) / N; return [5 * Math.cos(t), 5 * Math.sin(t)]; });
  const under = (rounds: number, tries: number) => stradaA(fan, { lines: [line("U", round, true)], sewnAfter: Object.fromEntries(fan.map((o) => [o.id, ["U"]])), rounds, tries })!.timing.lineSteps ?? 0;
  const few = under(5, 20), many = under(40, 200);
  check(few > 0 && many <= 2 * N, `an underlay's line: each step once a way (${few}, ${many} with more walks, the line has ${N})`);
  // eight columns apart, a line of the next thread sewn over them: the moves go along it from any column to any other
  const row = Array.from({ length: 8 }, (_, k) => col(`C${k}`, [k * 5, 0], [k * 5, 6]));
  const over = Array.from({ length: N + 1 }, (_, k): Vec2 => [(k * 35) / N, 3]);
  const r = stradaA(row, { later: [{ id: "V", line: over, bb: [0, 3, 35, 3] } as never], rounds: 5, tries: 20 })!;
  check((r.timing.alongLines ?? 0) > 100 && r.timing.lineSteps > 0 && r.timing.lineSteps <= 6 * N, `a line sewn later: ${r.timing.alongLines} moves along it, ${r.timing.lineSteps} steps worked out for ${N}`);
}

done("stradaA-speed");
