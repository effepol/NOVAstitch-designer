// Module r, strada R (contract rev 2251): «Ottimizza disegno» on the groups of «Dividi e dirigi».
// - rc.1 the tribal made by the «fratello minore»: strada A gets its columns from the recipe, every column sewn (no red),
//        the net compares with the design as it is: «Nessun miglioramento trovato» (keep before, why not red);
// - rc.2 the brother's design is not optimized (no «De-ottimizza», Ottimizza not refused): no entry, no signs;
// - rc.3 the tribal as it is (no passes): a valid result, no red, the columns not made again;
// - rc.4 the group with other objects around it (brother on): no red, every record's pieceIds and linkIds in the result;
// - rc.5 after Ottimizza applied, De-ottimizza goes back to the design before, identical.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { applySplit, type Line } from "../satin-tools/split";
import { brotherDoc } from "../satin-tools/fratello";
import { satin } from "../font-creator/fontkit";
import tribal from "../satin-tools/tribal.json";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { canDeoptimize, deoptimizeDesign, designOptimized } from "./deoptimize";
import { fromRecipe, passesOf } from "./ricetta";
import "../satin-tools/texts";
import { PROGRAM_SEARCH } from "./params";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = new StitchEngine() as unknown as StradaAEngine;
const P = PROGRAM_SEARCH;

type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Lines };
const shape: DesignObject = {
  id: "tri",
  name: "Tribale",
  thread: "T1",
  visible: true,
  locked: false,
  paths: T.paths,
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };
const asIs = applySplit(base, { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions });
const groupOf = (d: StitchDocument): SplitGroup => d.nova!.splitGroups![0];
const brother = brotherDoc(asIs, groupOf(asIs).id, eng) ?? asIs;
check(brother !== asIs && passesOf(brother, groupOf(brother)) && !passesOf(asIs, groupOf(asIs)), "the brother's tribal has its visits and passages, the tribal as it is none");

const columns = (d: StitchDocument) => d.objects.filter((o) => o.group === groupOf(d).id && o.stitch.type === "satin").length;
const reds = (r: ReturnType<typeof stradaAAnswer>) => r.report.verdict.reds;

// rc.1
const r1 = stradaAAnswer(eng, { doc: brother, params: P });
const src1 = fromRecipe(brother);
check(src1 !== brother && !passesOf(src1, groupOf(src1)) && columns(src1) === columns(asIs), `rc.1 the columns from the recipe (${columns(src1)} of ${columns(asIs)})`);
check(reds(r1).length === 0 && r1.report.verdict.keep === "before" && (r1.report.verdict as { why?: string }).why !== "red", `rc.1 no red, the net keeps the brother's route (${JSON.stringify(r1.report.verdict)})`);

// rc.2
check(!designOptimized(brother) && JSON.stringify(canDeoptimize(brother)) === '{"ok":false,"why":"not-optimized"}', `rc.2 the brother's design is not optimized (${JSON.stringify(canDeoptimize(brother))})`);

// rc.3
const r3 = stradaAAnswer(eng, { doc: asIs, params: P });
check(fromRecipe(asIs) === asIs && reds(r3).length === 0 && r3.ok, `rc.3 the tribal as it is: valid (${JSON.stringify(r3.report.verdict)})`);

// rc.4
const others: DesignObject[] = [satin("x1", -30, -30, -10, -30, 2), satin("x2", 120, 120, 140, 120, 2)].map((o) => ({ ...o, thread: "T1" }));
const mixed: StitchDocument = { ...brother, objects: [others[0], ...brother.objects, others[1]] };
const r4 = stradaAAnswer(eng, { doc: mixed, params: P });
const ids = new Set(r4.doc.objects.map((o) => o.id));
const g4 = groupOf(r4.doc);
const named = [...g4.pieceIds, ...(g4.linkIds ?? [])];
check(reds(r4).length === 0, `rc.4 group and other objects: no red (${JSON.stringify(r4.report.verdict)})`);
check(named.length > 0 && named.every((id) => ids.has(id)) && r4.doc.objects.filter((o) => o.group === g4.id).every((o) => named.includes(o.id)), `rc.4 the record names the group's objects in the result (${g4.pieceIds.length} pieces, ${(g4.linkIds ?? []).length} links)`);

// rc.5
const applied = r3.report.verdict.keep === "after" ? r3.doc : r4.doc;
const before = applied === r3.doc ? asIs : mixed;
const back = deoptimizeDesign(applied);
check(designOptimized(applied) && JSON.stringify(back.objects) === JSON.stringify(before.objects) && !designOptimized(back), "rc.5 De-ottimizza: the design before, identical");

done("ricetta");
