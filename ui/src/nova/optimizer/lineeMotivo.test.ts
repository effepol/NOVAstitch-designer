// Module r (rev 2440, board B40 point 4; expected values B4 of the bench, rev 2299 and 2305): open lines with a motif or a
// stem enter the route. Three lines 30 mm long, 3 mm apart, drawn 1, 3, 2: the thread was cut between them.
// - lm.1 no trim between the lines, nothing over the sewing not allowed, for every motif and the stem;
// - lm.2 such a line covers nothing: no passage runs along it (before the rule: up to 28 mm in sight counted hidden);
// - lm.3 a ripple and a zigzag line stay out: the design as it was;
// - lm.5 no passage before the first line or after the last (it was there, 3 mm in sight for nothing);
// - lm.4 the motif stays on its side however the line is sewn: the needle points of each line sewn alone.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const line = (id: string, x: number, extra: object): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { ...defaultStitch("running"), ...extra },
     paths: [{ closed: false, nodes: [{ p: [x, 35] }, { p: [x, 65] }] }] }) as unknown as DesignObject;
const design = (extra: object): StitchDocument => {
  const e = emptyDoc();
  return { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: [line("L1", 47, extra), line("L3", 53, extra), line("L2", 50, extra)], machine: { ...e.machine, sewThrough: 3, trimDistance: 5 } } as StitchDocument;
};
type Side = { trims: number; pieces: number; sight: number };
const run = (d: StitchDocument) => stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { before: Side; after: Side; verdict: { keep: string } } };
/** The needle points of a line of `d`, sorted, on a 0.05 mm grid; the two at its ends (ties, joins) left out. */
const needle = (d: StitchDocument, id: string) => {
  const p = planWith(eng, d), k = d.objects.findIndex((o) => o.id === id), out = new Set<string>();
  for (let i = 0; i < p.flags.length; i++) {
    if (p.objects[i] !== k || p.flags[i] & (FLAG.COMMANDS | FLAG.TIE)) continue;
    const y = p.coords[2 * i + 1];
    if (y > 36 && y < 64) out.add(`${Math.round(p.coords[2 * i] * 20)},${Math.round(y * 20)}`);
  }
  return out;
};

const KINDS: [string, object][] = [
  ...(["wave", "zigzag", "scallop", "loop", "diamond", "cross"] as const).map((kind): [string, object] => [`motif ${kind}`, { length: 1.5, motif: { kind, size: 4 } }]),
  ["stem", { stem: { width: 0.8 } }],
];
for (const [name, extra] of KINDS) {
  const d = design(extra), a = run(d), { before, after, verdict } = a.report;
  check(verdict.keep === "after" && after.trims < before.trims && after.pieces === 0, `lm.1 ${name}: no trim between the lines (trims ${before.trims} → ${after.trims})`);
  // a passage along a line: beyond the 3 mm between two lines, in the lines' direction
  const along = a.doc.objects.filter((o) => /-rp\d+$/.test(o.id)).flatMap((o) => o.paths[0].nodes.slice(1).map((n, i) => Math.abs((n.p as Vec2)[1] - (o.paths[0].nodes[i].p as Vec2)[1])));
  check(Math.max(0, ...along) < 3 && after.sight < 8, `lm.2 ${name}: no passage along a line (${Math.max(0, ...along).toFixed(1)} mm; in sight ${after.sight.toFixed(1)})`);
  const ids = a.doc.objects.map((o) => o.id), passage = (id: string) => /-rp\d+$/.test(id);
  check(!passage(ids[0]) && !passage(ids[ids.length - 1]), `lm.5 ${name}: no passage before the first line or after the last (${ids.join(" ")})`);
  const off = ["L1", "L2", "L3"].map((id) => { const u = needle({ ...d, objects: d.objects.filter((o) => o.id === id) }, id), v = needle(a.doc, id); return [...u].filter((q) => !v.has(q)).length + [...v].filter((q) => !u.has(q)).length; });
  check(off.every((n) => n <= 2), `lm.4 ${name}: the same needle points as each line alone (different: ${off.join(", ")})`);
}
// the six orders the three lines may be drawn in: from each line to the one beside it, never past one already sewn (two
// moves one after the other, 6 mm of straight stitch where a trim is due: b's bench of the 24/12)
for (const [name, extra] of KINDS) {
  const L = [line("L1", 47, extra), line("L2", 50, extra), line("L3", 53, extra)], got: string[] = [];
  let ok = true;
  for (const o of [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1]]) {
    const d = { ...design(extra), objects: o.map((k) => L[k]) } as StitchDocument, a = run(d), D = a.report.verdict.keep === "before" ? d : a.doc;
    const long = Math.max(0, ...D.objects.filter((q) => /-rp\d+$/.test(q.id)).map((q) => q.paths[0].nodes.slice(1).reduce((s, n, i) => s + Math.hypot((n.p as Vec2)[0] - (q.paths[0].nodes[i].p as Vec2)[0], (n.p as Vec2)[1] - (q.paths[0].nodes[i].p as Vec2)[1]), 0)));
    const lines = D.objects.filter((q) => !/-rp\d+$/.test(q.id)).map((q) => q.id.slice(0, 2)).join(" ");
    if (long > 3.01 || !["L1 L2 L3", "L3 L2 L1"].includes(lines) || Math.min(a.report.before.trims, a.report.after.trims) !== 1) ok = false;
    got.push(`${o.map((k) => k + 1).join("")}: ${lines}, ${long.toFixed(1)} mm`);
  }
  check(ok, `lm.6 ${name}: in the six orders each line after the one beside it, no passage over 3 mm, 1 trim (${got.join("; ")})`);
}
for (const [name, extra] of [["ripple", { ripple: { lines: 10, minScale: 0, spacing: 2, rotation: 0, reverse: false } }], ["zigzag line", { zigzag: { width: 2, spacing: 0.4, pullComp: 0, angle: 0 } }]] as [string, object][]) {
  const d = design(extra), a = run(d);
  check(JSON.stringify(a.doc.objects.map((o) => o.id)) === JSON.stringify(d.objects.map((o) => o.id)), `lm.3 a ${name} stays out`);
}

done("lineeMotivo");
