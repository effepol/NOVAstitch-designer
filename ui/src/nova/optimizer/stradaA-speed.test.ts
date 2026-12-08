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
  const s = JSON.stringify(x, (_k, v) => (typeof v === "number" ? Number(v.toFixed(9)) : v));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0") + ":" + s.length;
};

const cases: { name: string; satins: DesignObject[]; joints?: { a: string; b: string; at: Vec2 }[] }[] = [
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
];
// the fingerprints of claude/r-motore 9662bcb (before the speed-ups), rounds 40, tries 60, candidates 12
const BEFORE: Record<string, string> = {
  L: "4747e7a3:2349",
  knot: "15de29a5:11802",
  ring: "05a4a4fd:11443",
};

const print = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.STRADA_A_FP;
for (const c of cases) {
  const r = stradaA(c.satins, { joints: c.joints, rounds: 40, tries: 60, candidates: 12 });
  const got = fp(r?.candidates ?? null);
  if (print) console.log(`  ${JSON.stringify(c.name)}: ${JSON.stringify(got)},`);
  else check(got === BEFORE[c.name], `road A, ${c.name}: the same candidates as before the speed-ups (${got}, before ${BEFORE[c.name]})`);
}

done("stradaA-speed");
