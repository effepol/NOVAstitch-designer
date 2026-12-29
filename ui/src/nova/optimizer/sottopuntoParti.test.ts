// Module r, #409 (m's rev 2187-2188, the Architect's tests): a part standing apart (the dot of an «i», «j», «:», «;»,
// «!», «?») has its own contour underlay; «Ottimizza disegno» sews it just before the part's pieces, part by part: the
// main part (after the group's underlay), then the underlay of the part apart and its pieces. No way back and forth
// between the parts, no underlay lost, no trim more than the group as m makes it. A part farther than «Sew straight up
// to» is entered with the thread cut (board B245.4, human decision-maker, rev 2896: before, a jump without a trim, at any
// distance): one trim there («:», «;»). The underlays are pieces of the search (board B241, rev 2891): the «!» ends at its dot and goes there straight. The «ü» (two dots): only that nothing breaks.
// Before this: the part's underlay was taken for a connection and dropped (the net found it unsewn: red, design as it was).
import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { planSplit } from "../satin-tools/split";
import { groupGraph } from "../satin-tools/group";
import lettere from "../satin-tools/lettere.json";
import { planOf } from "../font-creator/fontkit";
import { measurePlan } from "./planMeasure";
import { netSide } from "./maiPeggio";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const I = (lettere as unknown as Record<string, { fabric: string; stitch: unknown }>).i;
const R = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const shapes: Record<string, Vec2[][]> = {
  i: [R(0, 0, 2, 8), R(0, 10, 2, 12)],
  j: [[[2, 8], [4, 8], [4, -2], [3, -3], [0, -3], [0, -1.5], [2, -1.5]], R(2, 10, 4, 12)],
  ":": [R(0, 0, 2, 2), R(0, 6, 2, 8)],
  ";": [[[0, 2], [2, 2], [1, -2], [-0.2, -1.5]], R(0, 6, 2, 8)],
  "!": [[[0, 12], [2, 12], [1.4, 3], [0.6, 3]], R(0, 0, 2, 2)],
  "?": [[[0, 9], [0, 12], [5, 12], [5, 7], [3, 7], [3, 4], [1.6, 4], [1.6, 8.5], [3.5, 8.5], [3.5, 10.5], [1.5, 10.5], [1.5, 9]], R(1.3, 0, 3.3, 2)],
  ü: [[[0, 8], [1.8, 8], [1.8, 2], [4.2, 2], [4.2, 8], [6, 8], [6, 0], [0, 0]], R(0, 10, 2, 12), R(4, 10, 6, 12)],
};
/** The jumps of m's group that are cut now. */
const CUT: Record<string, number> = { ":": 1, ";": 1, "!": 0 };
const made = (rings: Vec2[][]): StitchDocument => {
  const source = { id: "s", name: "s", thread: "T1", visible: true, locked: false, paths: rings.map((r) => ({ closed: true, nodes: r.map((p) => ({ p })) })), stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true }, trimAfter: false, stopAfter: false } as unknown as DesignObject;
  const doc: StitchDocument = { ...emptyDoc(), fabric: I.fabric as never, threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [source] };
  const plan = planSplit(doc, { id: "s", cuts: [], directions: [], laps: [], start: null, end: null, stitch: I.stitch as never });
  if (!plan || plan.blocked.length) throw new Error("not made");
  return plan.doc;
};
const measure = (d: StitchDocument) => measurePlan(d.objects, planOf(d), { overMax: 1, sewThrough: 3 }), side = (d: StitchDocument) => netSide(measure(d));

for (const [k, rings] of Object.entries(shapes)) {
  const doc = made(rings);
  const g = doc.nova!.splitGroups![0], gg = groupGraph(doc, g.id)!;
  const us = g.contourUnderlayIds ?? [];
  const parts = rings.length - 1;
  check(us.length === parts + 1 && (gg.partUnderlays ?? []).length === parts, `${k}: m's group has ${parts + 1} contour underlays, ${parts} for the parts apart`);
  const out = stradaAAnswer(eng, { doc, params: { rounds: 3, tries: 4 } }).doc;
  const objs = out.objects, of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
  check(us.every((id) => objs.some((o) => o.id === id)), `${k}: no contour underlay lost`);
  // each part, its underlay just before its pieces (passages between them allowed), and its pieces all after it,
  // together: once a part is left it is never come back to
  const partOf = new Map<string, number>();
  gg.parts.forEach((ps, p) => ps.forEach((id) => partOf.set(id, p)));
  const pu = new Map((gg.partUnderlays ?? []).map((u) => [u.id, u.part]));
  const seq = objs.flatMap((o): string[] => (pu.has(o.id) ? [`U${pu.get(o.id)}`] : partOf.has(of(o)) ? [`P${partOf.get(of(o))}`] : o.id === us[0] ? ["U*"] : []));
  const runs = seq.filter((x, i) => i === 0 || x !== seq[i - 1]);
  const pieceRuns = runs.filter((x) => x.startsWith("P"));
  check(new Set(pieceRuns).size === pieceRuns.length, `${k}: no way back and forth between the parts (${runs.join(" ")})`);
  for (const [, p] of pu) {
    const i = runs.indexOf(`U${p}`);
    check(i >= 0 && runs[i + 1] === `P${p}`, `${k}: the underlay of part ${p} just before its pieces (${runs.join(" ")})`);
  }
  // board B241 (rev 2891): its only duty is to be sewn before the columns of its own part; which part comes first the search says
  const mainAt = runs.indexOf("U*"), main = seq.findIndex((x) => x === `P${gg.parts.findIndex((_, p) => !(gg.partUnderlays ?? []).some((u) => u.part === p))}`);
  check(mainAt >= 0 && main > seq.indexOf("U*"), `${k}: the group's own underlay before the pieces of its part (${runs.join(" ")})`);
  const b = side(doc), a = side(out);
  const left = measure(out).longStretches.length, cut = CUT[k] ?? 0;
  check(a.trims <= b.trims + cut && !left, `${k}: no trim more than m's group${cut ? ", but where the thread would lie over the limit" : ""} (${b.trims} → ${a.trims}, over 3 mm ${left})`);
  check(a.jumps <= b.jumps && a.pieces === 0, `${k}: no jump more, no piece over the sewing beyond 1 mm (jumps ${b.jumps} → ${a.jumps}, pieces ${a.pieces})`);
}

done("sottopuntoParti");
