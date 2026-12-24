// Module r: a colour that comes back stays where the user drew it (board B82; rev 1881, 1935). «Ottimizza disegno» makes
// one route for each block of colour (the objects of one thread in a row), never one for all of a thread.
// - ct.1 a black ground, the white of an eye on it, a black pupil on the white: sewn in that order, the pupil on top;
// - ct.2 red, blue, red, standing apart: three blocks, no block joined to the other of its colour;
// - ct.3 inside a block the route is still free: two columns of the block that comes back, sewn without a third colour stop;
// - ct.4 buriedByColour(): the pupil sewn before the white is a red, as drawn it is not; one point is not a red;
// - ct.6 the case the program gave back wrong: three black columns out of order, the white, the pupil; fewer trims made the
//   design with the pupil under the white the better one for the net;
// - ct.5 an object hidden between two of the same colour does not split their block.

import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { buriedByColour } from "./planMeasure";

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
done("coloreCheTorna");
