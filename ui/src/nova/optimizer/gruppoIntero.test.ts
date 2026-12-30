// Module r (rev 3035, 3038, 3043, human decision-maker): a «Dividi e dirigi» group in «Ottimizza disegno» is one piece.
//   gi.1 a start and an end set by hand: Ottimizza chooses its own, «De-ottimizza» brings the design back, identical;
//   gi.2 pressed again on its result: never worse than the first (stretches, pieces, trims, thread in sight);
//   gi.3 «Non ottimizzare» on the group: its pieces stay stitch by stitch as they are, the rest is optimized;
//   gi.4 the dot of the «i»: up to «Cucitura dritta fino a» sewn, no jump and no trim; beyond it a trim, never a jump;
//   gi.5 a group drawn over a fill of its thread is sewn after it;
//   gi.6 an order rule naming a piece of a group is kept, and comes out as it was written.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { satin } from "../font-creator/fontkit";
import { applySplit, type Line } from "../satin-tools/split";
import { brotherDoc } from "../satin-tools/fratello";
import { limitOf } from "../core/trattoScoperto";
import { deoptimizeDesign, designOptimized } from "./deoptimize";
import { drawnLines } from "./doc";
import { netSide } from "./maiPeggio";
import { optimizerEngine } from "./optimizerEngine";
import { PROGRAM_SEARCH } from "./params";
import { measurePlan } from "./planMeasure";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { contradiction, inOrder, ruleOf } from "./vincoli";
import "../satin-tools/texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const poly = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const rect = (x: number, y: number, w: number, h: number) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const fill = (id: string, paths: SubPath[]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: defaultStitch("fill"), trimAfter: false, stopAfter: false });
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
const column = (id: string, x: number): DesignObject => ({ ...satin(id, x, 0, x, 15, 1.5), id, thread: "T1" });
/** The shape `id` of `doc` divided, its way the brother's. */
const divided = (doc: StitchDocument, id: string, cuts: Line[] = [], ends: { start?: Vec2; end?: Vec2 } = {}): StitchDocument => {
  const d = applySplit(doc, { id, cuts, directions: [], ...ends }), g = d.nova!.splitGroups!.find((x) => !doc.nova?.splitGroups?.some((y) => y.id === x.id))!;
  return brotherDoc(d, g.id, eng) ?? d;
};
const press = (doc: StitchDocument) => stradaAAnswer(eng, { doc, params: PROGRAM_SEARCH });
const kept = (doc: StitchDocument) => { const r = press(doc); return r.report.verdict.keep === "after" ? r.doc : doc; };
const numbers = (d: StitchDocument) => { const n = netSide(measurePlan(d.objects, planWith(eng, d), { overMax: 1, sewThrough: limitOf(d), drawn: drawnLines(d) })); return { long: n.tooLong ? 1 : 0, pieces: n.pieces, trims: n.trims, jumps: n.jumps, sight: Math.round(n.sight * 10) / 10 }; };
const groupOf = (d: StitchDocument) => d.nova!.splitGroups![0];
const inGroup = (d: StitchDocument) => d.objects.filter((o) => o.group === groupOf(d).id);
const clean = (n: ReturnType<typeof numbers>) => n.long === 0 && n.pieces === 0 && n.jumps === 0;

/** An «L», cut at its corner. */
const ell = poly([[5, 0], [8, 0], [8, 12], [14, 12], [14, 15], [5, 15]]);
const cutL: Line[] = [[[8, 12], [8, 15]]];

// --- gi.1, gi.2 ------------------------------------------------------------------------------------------------------
{
  const d = divided(docOf([column("B", 17.5), fill("L", [ell]), column("A", 1.5)]), "L", cutL, { start: [14, 13.5], end: [6.5, 0] });
  const first = press(d), out = first.doc, n = numbers(out);
  check(first.report.verdict.keep === "after" && designOptimized(out) && clean(n) && n.trims < numbers(d).trims, `gi.1 optimized (${JSON.stringify(numbers(d))} -> ${JSON.stringify(n)})`);
  check(JSON.stringify([groupOf(out).start, groupOf(out).end]) === JSON.stringify([groupOf(d).start, groupOf(d).end]), "gi.1 the start and the end set by hand stay in the group's record");
  check(groupOf(d).pieceIds.length > 1 && inGroup(d).every((o) => out.objects.some((x) => x.id === o.id || (x as { visitOf?: string }).visitOf === ((o as { visitOf?: string }).visitOf ?? o.id)) || o.stitch.type !== "satin"), "gi.1 every column keeps its name");
  const back = deoptimizeDesign(out);
  check(JSON.stringify(back.objects) === JSON.stringify(d.objects) && JSON.stringify(back.nova!.splitGroups) === JSON.stringify(d.nova!.splitGroups) && !designOptimized(back), "gi.1 «De-ottimizza»: the design before, identical, its group too");
  const twice = numbers(kept(out));
  check(clean(twice) && (twice.trims < n.trims || (twice.trims === n.trims && twice.sight <= n.sight + 0.1)), `gi.2 pressed again: never worse (${JSON.stringify(twice)})`);
}

// --- gi.3 ------------------------------------------------------------------------------------------------------------
{
  const d0 = divided(docOf([fill("L", [ell]), column("A", 40), column("C", 60), column("B", 44)]), "L", cutL);
  const d = { ...d0, objects: d0.objects.map((o) => (o.group === groupOf(d0).id ? { ...o, nova: { ...o.nova, noOptimize: true as const } } : o)) };
  const r = press(d);
  check(r.report.verdict.keep === "after" && numbers(r.doc).trims < numbers(d).trims, `gi.3 the rest is optimized (${numbers(d).trims} -> ${numbers(r.doc).trims} trims)`);
  const shape = (x: StitchDocument) => JSON.stringify(inGroup(x).map((o) => [o.id, o.paths, o.start, o.end, o.stitch]));
  check(shape(r.doc) === shape(d), "gi.3 the group held: its pieces as they were");
}

// --- gi.4 ------------------------------------------------------------------------------------------------------------
for (const gap of [2, 5]) {
  const i = [rect(5, 0, 3, 15), rect(5, -gap - 3, 3, 3)];
  for (const around of [false, true]) {
    const d = divided(docOf(around ? [column("A", 1.5), fill("i", i), column("B", 11.5)] : [fill("i", i)]), "i"), out = kept(d), n = numbers(out);
    const name = `gi.4 the dot at ${gap} mm, ${around ? "between two columns" : "alone"}`;
    check(clean(n), `${name}: no jump, nothing over the sewing, no stretch over the limit (${JSON.stringify(n)})`);
    if (!around) check(n.trims === (gap > limitOf(d) ? 2 : 1), `${name}: ${gap > limitOf(d) ? "cut" : "sewn"} (${n.trims} trims)`);
  }
}

// --- gi.5 ------------------------------------------------------------------------------------------------------------
{
  const d = divided(docOf([fill("under", [rect(0, -5, 20, 25)]), column("far", 40), fill("L", [ell])]), "L", cutL), out = press(d).doc;
  const at = (f: (o: DesignObject) => boolean) => out.objects.findIndex(f);
  check(at((o) => o.id === "under") >= 0 && at((o) => o.id === "under") < at((o) => o.group === groupOf(d).id), "gi.5 the group over a fill of its thread is sewn after it");
}

// --- gi.6 ------------------------------------------------------------------------------------------------------------
{
  const d0 = divided(docOf([fill("L", [ell]), column("A", 1.5), column("B", 17.5)]), "L", cutL), piece = groupOf(d0).pieceIds[0], order = { before: [piece] };
  const d = { ...d0, objects: d0.objects.map((o) => (o.id === "A" ? { ...o, nova: { ...o.nova, order } as DesignObject["nova"] } : o)) }, out = press(d).doc;
  const mine = out.objects.map((o, k) => [o, k] as const), last = Math.max(...mine.filter(([o]) => ((o as { visitOf?: string }).visitOf ?? o.id) === "A").map(([, k]) => k));
  check(last < Math.min(...mine.filter(([o]) => o.group === groupOf(d).id).map(([, k]) => k)), "gi.6 the column with the rule is sewn before the group");
  check(JSON.stringify(ruleOf(out.objects[last])) === JSON.stringify(order) && !contradiction(out.objects) && inOrder(out.objects) === out.objects, "gi.6 the rule as it was written");
}

done("gruppoIntero");
