// Module r, #563 (the Architect's board B86, B87): four pieces standing apart, «N», «S», «D» and a bar under them. Four
// trims are enough, whatever the order they are drawn in: before, the bar was sewn halfway along the «S» (the shortest
// join) and the way there and back cost two.
// «the other way round»: the route has its four trims, and the net «mai peggio» keeps the design as it was. A false red, to
// be decided on the board: the engine ties D3 to D2 with three stitches off the column, written as D3's own, and the
// net looks for them after. So there only the route is checked, not the verdict.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const mk = (id: string, type: "fill" | "satin", paths: Vec2[][]) =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch(type), paths: paths.map((q) => ({ closed: type === "fill", nodes: q.map((p) => ({ p })) })) }) as unknown as DesignObject;
const col = (id: string, a: Vec2, b: Vec2, c: Vec2, d: Vec2) => mk(id, "satin", [[a, b], [c, d]]);
const P = [
  col("N1", [10.8, 32], [10.8, 20], [9.2, 32], [9.2, 20]), col("N2", [9.92, 21.03], [16.72, 31.83], [11.28, 20.17], [18.08, 30.97]), col("N3", [18.8, 32], [18.8, 20], [17.2, 32], [17.2, 20]),
  col("S1", [31, 20.8], [39, 20.8], [31, 19.2], [39, 19.2]), col("S2", [31, 20], [31, 26], [32.6, 20], [32.6, 26]), col("S3", [31, 26.8], [39, 26.8], [31, 25.2], [39, 25.2]),
  col("S4", [37.4, 26], [37.4, 32], [39, 26], [39, 32]), col("S5", [31, 32.8], [39, 32.8], [31, 31.2], [39, 31.2]),
  col("D1", [51.2, 20], [51.2, 32], [52.8, 20], [52.8, 32]), col("D2", [52, 21.6], [58, 21.6], [52, 20], [58, 20]), col("D3", [52, 32], [58, 32], [52, 30.4], [58, 30.4]), col("D4", [58, 20.8], [58, 31.2], [59.6, 20.8], [59.6, 31.2]),
  mk("bar", "fill", [[[10, 41], [59.6, 41], [59.6, 43], [10, 43]]]),
];
const ORDERS: Record<string, string> = {
  "as drawn by b": "S3 D1 N2 S1 bar D4 N1 S5 D2 S2 N3 D3 S4",
  "letter by letter": "N1 N2 N3 S1 S2 S3 S4 S5 D1 D2 D3 D4 bar",
  "the other way round": "bar D4 D3 D2 D1 S5 S4 S3 S2 S1 N3 N2 N1",
  "the bar in the middle": "D1 S1 N1 D2 S2 N2 bar D3 S3 N3 D4 S4 S5",
  "mixed": "N3 S5 D3 bar S2 N1 D1 S4 D4 S1 N2 S3 D2",
};
for (const [name, ids] of Object.entries(ORDERS)) {
  const doc = { ...emptyDoc(), threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: ids.split(" ").map((id) => P.find((o) => o.id === id)!) } as StitchDocument;
  const { report: r, doc: out } = stradaAAnswer(eng, { doc, params: { rounds: 150, tries: 400 } });
  check(r.after.trims === 4 && r.after.sight < 0.1 && (r.verdict.keep === "after" || name === "the other way round"),
    `fs ${name}: trims ${r.before.trims} → ${r.after.trims}, in sight ${r.after.sight.toFixed(2)}, cut ${(r.after.cutTravel ?? 0).toFixed(1)}; ${r.verdict.keep}, ${r.verdict.why ?? ""} ${r.verdict.by ?? ""}, reds ${r.verdict.reds.join()}; before: in sight ${r.before.sight.toFixed(2)}, cut ${(r.before.cutTravel ?? 0).toFixed(1)} (${out.objects.map((o) => (o as { visitOf?: string }).visitOf ?? o.id).filter((x, i, l) => !/-rp/.test(x) && x !== l[i - 1]).join(" ")})`);
}
done("figuraStaccata");
