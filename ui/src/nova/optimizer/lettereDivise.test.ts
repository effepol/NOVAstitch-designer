// Module r, boards B208, B291: four letters, each a «Dividi e dirigi» group with its contour underlay, in one design.
// The way found left three letters of four out (a walk changed by its underlays, then walked on its old graph: it
// stopped half way), the net threw it away, and the design stayed as drawn: no result for the user.
import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { planSplit } from "../satin-tools/split";
import forme from "../satin-tools/fratello-forme.json";
import { planOf } from "../font-creator/fontkit";
import { measurePlan } from "./planMeasure";
import { netSide } from "./maiPeggio";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const F = forme as unknown as Record<string, { outer: Vec2[]; holes: Vec2[][]; cuts: Vec2[][] }>;
const stitch = { method: "satin", width: 3, swapRails: false, spacing: 0.4, pullComp: 0, pullCompPct: 0, maxStitchLength: 0, shortStitchInset: 0.15, centerWalk: false, contourUnderlay: false, contourInset: 0.4, zigzagUnderlay: false, zigzagUnderlaySpacing: 3, zigzagUnderlayInset: 0.2, underlayAuto: false, multi: false, reverseRails: "none", reverse: false };

let doc: StitchDocument = { ...emptyDoc(), fabric: "cotton" as never, threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [] };
[..."RLUS"].forEach((k, i) => {
  const at = (r: Vec2[]): Vec2[] => r.map((p) => [p[0] + 13 * i, p[1]]), id = `s${i}`;
  const source = { id, name: id, thread: "T1", visible: true, locked: false, paths: [F[k].outer, ...F[k].holes].map((r) => ({ closed: true, nodes: at(r).map((p) => ({ p })) })), stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } } as unknown as DesignObject;
  const plan = planSplit({ ...doc, objects: [...doc.objects, source] }, { id, cuts: F[k].cuts.map(at), directions: [], laps: [], start: null, end: null, stitch: stitch as never } as never);
  if (!plan || plan.blocked.length) throw new Error(`${k} not made`);
  doc = plan.doc;
});
const side = (d: StitchDocument) => netSide(measurePlan(d.objects, planOf(d), { overMax: 1, sewThrough: 3 }));
const { report, doc: out } = stradaAAnswer(optimizerEngine(), { doc, params: { rounds: 30, tries: 40 } }), v = report.verdict;
const b = side(doc), a = side(out);
check(doc.nova!.splitGroups!.length === 4 && v.reds.length === 0, `ld.1 the way found leaves no column out (${v.reds.length} lost)`);
check(v.keep === "after" && a.trims < b.trims && a.pieces === 0, `ld.2 the four letters are optimised: ${b.trims} → ${a.trims} trims, no piece over the sewing beyond 1 mm (${b.pieces} → ${a.pieces})`);

done("lettereDivise");
