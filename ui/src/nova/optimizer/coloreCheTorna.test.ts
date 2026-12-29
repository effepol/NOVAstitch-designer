// Module r: a colour that comes back stays where the user drew it (board B82; rev 1881, 1935). «Ottimizza disegno» makes
// one route for each block of colour (the objects of one thread in a row), never one for all of a thread.
// - ct.1 a black ground, the white of an eye on it, a black pupil on the white: sewn in that order, the pupil on top;
// - ct.2 red, blue, red, standing apart: three blocks, no block joined to the other of its colour;
// - ct.3 inside a block the route is still free: two columns of the block that comes back, sewn without a third colour stop;
// - ct.4 buriedByColour(): the pupil sewn before the white is a red, as drawn it is not; one point is not a red;
// - ct.6 the case the program gave back wrong: three black columns out of order, the white, the pupil; fewer trims made the
//   design with the pupil under the white the better one for the net;
// - ct.7 a group of «Dividi e dirigi» with another colour between its pieces: no piece and no underlay lost, each piece in
//   the block it was drawn in;
// - ct.8 a passage hidden under a block of the same thread sewn later: covered, as under another colour;
// - ct.9 a lettering with another colour between two letters, or between two pieces of one letter: each piece in its
//   block, no piece lost, the font's travel run taken off as in one block;
// - ct.5 an object hidden between two of the same colour does not split their block.

import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { run as line, satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { buriedByColour } from "./planMeasure";
import { planSplit } from "../satin-tools/split";
import lettere from "../satin-tools/lettere.json";

const eng = optimizerEngine();
const T = [["k", "Nero", "#000000"], ["w", "Bianco", "#ffffff"], ["r", "Rosso", "#cc0000"], ["b", "Blu", "#0000cc"]].map(([id, name, color]) => ({ id, name, color, brand: "", code: "" }));
const mk = (id: string, thread: string, type: "fill" | "satin", paths: { closed: boolean; pts: number[][] }[], extra: object = {}): DesignObject =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch(type), paths: paths.map((q) => ({ closed: q.closed, nodes: q.pts.map((p) => ({ p })) })), ...extra }) as unknown as DesignObject;
const rect = (id: string, th: string, x: number, y: number, w: number, h: number, extra: object = {}) => mk(id, th, "fill", [{ closed: true, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }], extra);
const col = (id: string, th: string, x: number, y: number, w: number, h: number) => mk(id, th, "satin", [{ closed: false, pts: [[x, y], [x + w, y]] }, { closed: false, pts: [[x, y + h], [x + w, y + h]] }]);
const doc = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: T, objects }) as StitchDocument;
const own = (d: StitchDocument) => d.objects.filter((o) => !/-rp\d+$/.test(o.id)).map((o) => (o as { visitOf?: string }).visitOf ?? o.id);
/** The blocks of colour, in a row. */
const blocks = (d: StitchDocument) => d.objects.filter((o) => o.visible !== false).map((o) => o.thread).filter((t, i, l) => t !== l[i - 1]).join(" ");
const run = (d: StitchDocument) => { const a = stradaAAnswer(eng, { doc: d, params: { rounds: 20, tries: 50 } }); return { doc: a.doc, reds: a.report.verdict.reds, colours: a.report.threads.map((t) => t.thread).join(" ") }; };

const EYE = doc([rect("fondo", "k", 0, 0, 30, 30), rect("bianco", "w", 8, 8, 14, 14), col("pupilla", "k", 12, 13, 6, 4)]);
{
  const a = run(EYE);
  check(blocks(a.doc) === "k w k" && own(a.doc).join(" ") === "fondo bianco pupilla" && !buriedByColour(EYE.objects, { objects: a.doc.objects, plan: planWith(eng, a.doc) }).length && !a.reds.length,
    `ct.1 ground, white, pupil on it: the pupil stays on top (${own(a.doc).join(" ")}; colours ${blocks(a.doc)})`);
}
{
  const d = doc([rect("R1", "r", 0, 0, 8, 8), rect("B1", "b", 20, 0, 8, 8), rect("R2", "r", 40, 0, 8, 8)]), a = run(d);
  check(blocks(a.doc) === "r b r" && own(a.doc).join(" ") === "R1 B1 R2" && a.colours === "r b r", `ct.2 red, blue, red standing apart: ${own(a.doc).join(" ")}; routes ${a.colours}`);
}
{
  const d = doc([rect("fondo", "k", 0, 0, 40, 30), rect("bianco", "w", 5, 8, 30, 14), col("p1", "k", 8, 13, 6, 4), col("p2", "k", 24, 13, 6, 4), col("p3", "k", 16, 13, 6, 4)]), a = run(d), seq = [...new Set(own(a.doc))];
  check(blocks(a.doc) === "k w k" && seq.slice(0, 2).join(" ") === "fondo bianco" && ["p1 p3 p2", "p2 p3 p1"].includes(seq.slice(2).join(" ")), `ct.3 three columns in the block that comes back, one after the one beside it (${seq.join(" ")})`);
}
{
  const [f, w, p] = EYE.objects, under = doc([f, p, w]);
  const bad = buriedByColour(EYE.objects, { objects: under.objects, plan: planWith(eng, under) }), good = buriedByColour(EYE.objects, { objects: EYE.objects, plan: planWith(eng, EYE) });
  const hand = (pts: number[][]): PlanData => { const all = [...pts.map((q) => [...q, 0]), [10, 10, 1], [20, 10, 1]]; return { coords: Float32Array.from(all.flatMap((q) => [q[0], q[1]])), flags: new Uint8Array(all.length), objects: Uint32Array.from(all.map((q) => q[2])), threads: T, stats: {} } as unknown as PlanData; };
  const by = (pts: number[][]) => buriedByColour(EYE.objects, { objects: [p, w], plan: hand(pts) });
  const one = by([[2, 2], [14, 14]]), two = by([[14, 14], [15, 14]]), edge = by([[8.1, 14], [8.15, 15]]);
  check(bad.length === 1 && bad[0].red && bad[0].id === "pupilla" && bad[0].under === "bianco" && !good.length && one.length === 1 && !one[0].red && two.length === 1 && two[0].red && !edge.length,
    `ct.4 buriedByColour(): the pupil before the white ${bad.map((x) => `${x.id} under ${x.under}, ${x.points} points${x.red ? " red" : ""}`).join(", ")}; as drawn ${good.length}; one point ${one.map((x) => x.red).join()}, two ${two.map((x) => x.red).join()}, on the edge ${edge.length}`);
}
{
  const d = doc([col("p1", "k", 8, 13, 6, 4), rect("nascosto", "w", 40, 8, 10, 10, { visible: false }), col("p2", "k", 16, 13, 6, 4)]), a = run(d);
  check(a.colours === "k" && a.doc.objects.some((o) => o.id === "nascosto" && o.visible === false), `ct.5 a hidden object between two of one colour: one route (${a.colours}; ${a.doc.objects.map((o) => o.id).join(" ")})`);
}
{
  const d = doc([col("c1", "k", 0, 40, 8, 4), col("c3", "k", 20, 40, 8, 4), col("c2", "k", 10, 40, 8, 4), rect("bianco", "w", 5, 8, 20, 14), col("pupilla", "k", 12, 13, 6, 4)]);
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 20, tries: 50 } }), v = a.report.verdict;
  check(v.keep === "after" && blocks(a.doc) === "k w k" && own(a.doc).slice(-2).join(" ") === "bianco pupilla" && a.report.after.trims < a.report.before.trims,
    `ct.6 columns out of order, white, pupil: optimized, the pupil on the white (${own(a.doc).join(" ")}; trims ${a.report.before.trims} → ${a.report.after.trims})`);
}
{
  const I = (lettere as unknown as Record<string, { fabric: string; stitch: unknown }>).i;
  // the «ü» of sottopuntoParti.test.ts: the main part and two dots
  const rings = [[[0, 8], [1.8, 8], [1.8, 2], [4.2, 2], [4.2, 8], [6, 8], [6, 0], [0, 0]], [[0, 10], [2, 10], [2, 12], [0, 12]], [[4, 10], [6, 10], [6, 12], [4, 12]]];
  const source = { ...rect("s", "k", 0, 0, 1, 1), paths: rings.map((r) => ({ closed: true, nodes: r.map((q) => ({ p: q })) })) } as unknown as DesignObject;
  const plan = planSplit({ ...doc([source]), fabric: I.fabric as never }, { id: "s", cuts: [], directions: [], laps: [], start: null, end: null, stitch: I.stitch as never });
  if (!plan || plan.blocked.length) throw new Error("not made");
  const g = plan.doc, cols = g.objects.filter((o) => o.stitch.type === "satin"), mid = cols[Math.floor(cols.length / 2)].id;
  const d: StitchDocument = { ...g, objects: g.objects.flatMap((o) => (o.id === mid ? [rect("blu", "b", 40, 0, 6, 6), o] : [o])) };
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 20, tries: 50 } }), out = a.doc.objects, cut = d.objects.findIndex((o) => o.id === "blu"), now = out.findIndex((o) => o.id === "blu");
  const side = cols.every((o) => { const k = out.flatMap((x, i) => (((x as { visitOf?: string }).visitOf ?? x.id) === o.id ? [i] : [])); return k.length > 0 && k.every((i) => (i < now) === (d.objects.indexOf(o) < cut)); });
  const us = g.nova!.splitGroups![0].contourUnderlayIds ?? [];
  check(cols.length > 1 && !a.report.verdict.reds.length && side && us.every((id) => out.some((o) => o.id === id)) && blocks(a.doc) === "k b k",
    `ct.7 a group with blue between its ${cols.length} pieces: each in its block (${out.map((o) => o.name || o.id).join(", ")}; ${a.report.verdict.keep}, reds ${a.report.verdict.reds.join()})`);
}
{
  const d = doc([col("a", "k", 0, 13, 5, 4), col("c", "k", 30, 13, 5, 4), rect("bianco", "w", 60, 0, 8, 8), rect("sopra", "k", 4, 5, 27, 20)]), a = stradaAAnswer(eng, { doc: d, params: { rounds: 20, tries: 50 } });
  check(blocks(a.doc) === "k w k" && a.report.after.sight < 0.5 && a.report.after.pieces === 0 && a.report.after.trims < a.report.before.trims, `ct.8 two columns, white, a black fill over the way between them: hidden, trims ${a.report.before.trims} → ${a.report.after.trims}, in sight ${a.report.after.sight.toFixed(2)} (${own(a.doc).join(" ")})`);
}
{
  // the «H» and the «T» of input-letters.test.ts
  const lettered = (objs: DesignObject[], letter: number, glyph: string) => objs.map((o) => ({ ...o, thread: "k", text: { letter, glyph, group: "g" } }) as unknown as DesignObject);
  const L = [...lettered([satin("hl", 0, 0, 0, 10, 1.6), satin("hr", 6, 0, 6, 10, 1.6), satin("hb", 0, 5, 6, 5, 1.6)], 1, "H"),
    ...lettered([satin("ta", 12, 0, 12, 10, 1.6), line("tt", [[12.7, 10], [15, 9.8], [18, 9.4]]), satin("tb", 18, 10, 12, 10, 1.6)], 2, "T")];
  for (const [what, cut] of [["two letters", 3], ["two pieces of the T", 5]] as const) {
    const d = doc([...L.slice(0, cut), rect("blu", "b", 40, 0, 6, 6), ...L.slice(cut)]), a = stradaAAnswer(eng, { doc: d, params: { rounds: 20, tries: 50 } });
    const ids = a.doc.objects.map((o) => (o as { visitOf?: string }).visitOf ?? o.id), blu = ids.indexOf("blu");
    const side = L.filter((o) => o.stitch.type === "satin").every((o) => ids.includes(o.id) && ids.every((id, i) => id !== o.id || (i < blu) === (L.indexOf(o) < cut)));
    check(blu >= 0 && side && blocks(a.doc) === "k b k" && !a.report.verdict.reds.length, `ct.9 a lettering, blue between ${what}: each piece in its block (${ids.join(" ")}; ${a.report.verdict.keep}, reds ${a.report.verdict.reds.join()})`);
  }
}
done("coloreCheTorna");
