// Module m (r's cause, b's bench, 27/12): after «Ottimizza disegno» a group's pieces are no longer in the order its plan
// gives, so refreshAutoEnds took the group for one to make again at the first change of anything (a move, a turn): new
// ids, «Ottimizza»'s entry left with no live object, the optimization lost without a word.
//   gs.1 on an optimized design refreshAutoEnds leaves every group as it is (the same objects); still optimized;
//   gs.2 «De-ottimizza» after it gives the design before «Ottimizza» back (the same objects, the same stitches);

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { planWith, stradaAAnswer } from "../optimizer/stradaAEngine";
import { deoptimizeDesign, designOptimized, withRecordA } from "../optimizer/deoptimize";
import type { StitchDocument } from "../../types";
import { refreshAutoEnds } from "./group";
import lettere from "./fratello-lettere.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const ids = (d: StitchDocument) => d.objects.map((o) => o.id).join(" ");
const stitches = (d: StitchDocument) => [...planWith(eng, d).coords].join(",");

const before = (lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"];
const a = stradaAAnswer(eng, { doc: before });
check(a.report.verdict.keep === "after", `gs.0 the letter is optimized (${a.report.verdict.keep})`);
const opt = withRecordA(before, a.doc);
check(designOptimized(opt), "gs.0 the design carries «Ottimizza»'s entry");

// gs.1
const after = refreshAutoEnds(opt);
check(ids(after) === ids(opt), `gs.1 refreshAutoEnds leaves the optimized group as it is (${ids(opt).split(" ").length} objects, then ${ids(after).split(" ").length})`);
check(designOptimized(after), "gs.1 still optimized");

// gs.2
const back = deoptimizeDesign(after);
check(ids(back) === ids(before) && stitches(back) === stitches(before), "gs.2 «De-ottimizza» after it: the design before, the same stitches");

done("Il gruppo ottimizzato resta ottimizzato dopo uno spostamento (causa di r, 27/12)");
