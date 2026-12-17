// Module r: expected results written BEFORE the code (night rev 2290), the manual stitch in a serpentine
// (rev 2260, precise rev 2264: «serpentina, 1 rasafilo, i due collegamenti da 3 mm fra le linee ammessi; nessun
// passaggio lungo una linea»). Design: b's bench file nuovi/manuale.nsd (attesi-manuale.json): 3 manual lines of 30 mm
// at x 47, 50, 53, 13 needle points each, one every 2.5 mm. The four orders of rev 2257: as drawn 1-2-3, reversed
// 3-2-1, mixed-a 2-1-3, mixed-b 1-3-2. Judged on what Ottimizza delivers (the forced design if applied, the design as
// drawn if «lasciato com'è»).
// - sm.1 1 trim (the final one, as b counts it from the DST);
// - sm.2 the two links between lines: exactly 2 stitches from one line to another, each at most 3 mm (+0.01);
// - sm.3 no passage along a line: on each line at most 30 mm of thread plus the tie stitches (1 mm in all); no
//   stitch that leaves the three lines other than the two links;
// - sm.4 serpentine: the lines sewn one after the other in the order of x (47, 50, 53 or 53, 50, 47), each whole in
//   one go, the direction alternating (up, down, up or down, up, down);
// - sm.5 every node of the three lines is a needle point (13 per line), as drawn: no cutting, no resampling;
// - sm.6 the four orders give the same counts (trims, links, thread along the lines).
// Today (r-motore 63b79fa) expected to FAIL sm.3 and sm.4 (b's measure: 27.5 mm down the centre line).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import manuale from "./attesi-manuale.json";

const eng = new StitchEngine() as unknown as StradaAEngine;
const base = manuale as unknown as StitchDocument;
const XS = [47, 50, 53];
const ORDERS: [string, number[]][] = [["com'è", [0, 1, 2]], ["inverso", [2, 1, 0]], ["mescolato-a", [1, 0, 2]], ["mescolato-b", [0, 2, 1]]];
const lineOf = (p: Vec2) => XS.findIndex((x) => Math.abs(p[0] - x) < 0.05 && p[1] > 34.9 && p[1] < 65.1);
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** What Ottimizza delivers (rev 2262): the forced design if applied, else the design as drawn. */
const delivered = (doc: StitchDocument): StitchDocument => {
  const r = stradaAAnswer(eng, { doc, params: { rounds: 150, tries: 400 } as never });
  return r.report.verdict.keep === "after" ? r.doc : doc;
};
const needles = (doc: StitchDocument): Vec2[] => {
  const p = planWith(eng, doc), out: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & FLAG.COMMANDS)) out.push([p.coords[2 * i], p.coords[2 * i + 1]]);
  return out;
};

const counts: string[] = [];
for (const [name, ord] of ORDERS) {
  const doc: StitchDocument = { ...base, objects: ord.map((k) => base.objects[k] as DesignObject) };
  const out = delivered(doc);
  const trims = measurePlan(out.objects, planWith(eng, out)).trims;
  check(trims === 1, `sm.1 ${name}: 1 trim (${trims})`);

  const pts = needles(out);
  // a link: the thread from a needle point on one line to the next needle point on another line, through any points
  // off the lines (the engine may cut a passage into shorter stitches); off: thread that leaves a line and comes back
  // to the same one, or never comes back to a line
  const along = [0, 0, 0], links: number[] = [];
  let off = 0, from = -1, run = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = lineOf(pts[i - 1]), b = lineOf(pts[i]), len = d2(pts[i - 1], pts[i]);
    if (len < 1e-6) continue;
    if (a >= 0 && a === b) { along[a] += len; continue; }
    if (a >= 0) (from = a), (run = 0);
    run += len;
    if (b >= 0) { if (from >= 0 && from !== b) links.push(run); else off += run; from = -1; run = 0; }
  }
  off += run;
  check(links.length === 2 && links.every((l) => l <= 3.01), `sm.2 ${name}: two links between lines, ≤ 3 mm (${links.map((l) => l.toFixed(2)).join(", ") || "none"})`);
  check(along.every((l) => l <= 31.0 + 1e-6) && off < 1e-6, `sm.3 ${name}: no passage along a line (along ${along.map((l) => l.toFixed(1)).join(" / ")} mm; off the lines ${off.toFixed(1)} mm)`);

  // the order the lines are sewn in, and each one's direction (from its first needle point to its last)
  const seq: { line: number; y0: number; y1: number }[] = [];
  for (const p of pts) {
    const k = lineOf(p);
    if (k < 0) continue;
    const last = seq[seq.length - 1];
    if (last && last.line === k) last.y1 = p[1];
    else seq.push({ line: k, y0: p[1], y1: p[1] });
  }
  const lines = seq.map((s) => s.line).join("");
  const dirs = seq.map((s) => Math.sign(s.y1 - s.y0));
  const serp = (lines === "012" || lines === "210") && dirs.every((d) => d !== 0) && dirs[0] !== dirs[1] && dirs[1] !== dirs[2];
  check(serp, `sm.4 ${name}: serpentine (lines ${seq.map((s) => `${XS[s.line]}:${s.y0.toFixed(1)}→${s.y1.toFixed(1)}`).join(" ")})`);

  const missing = XS.flatMap((x) => Array.from({ length: 13 }, (_, j) => [x, 35 + 2.5 * j] as Vec2)).filter((n) => !pts.some((p) => d2(p, n) < 1e-3));
  check(missing.length === 0, `sm.5 ${name}: every node a needle point (missing ${missing.length})`);
  counts.push(`${trims}|${links.length}|${along.map((l) => l.toFixed(1)).join("/")}`);
}
check(new Set(counts).size === 1, `sm.6 the four orders give the same counts (${counts.join(" · ")})`);

done("attesiSerpentina");
