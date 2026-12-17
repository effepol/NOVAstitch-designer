// Module r: strada A's record and «De-ottimizza» (rev 2031, 2034, 2038), pure part.
// - d.1 «Ottimizza disegno» on strada A writes one entry «r/A», level design, with the design before whole;
// - d.2 designOptimized / canDeoptimize: not optimized, whole (with before), columns (without it), running; rev 2251:
//   visits and passages without an entry (the «fratello minore»'s) are not an optimization;
// - d.3 De-ottimizza «whole»: the objects before, identical, and no entry;
// - d.4 De-ottimizza «columns»: one column per visited one, with its id, no visits or passages, no entry;
// - d.5 editedSince: false as optimized; true after a manual edit (nova.edited) or an object moved;
// - d.6 strada A's entry owns no lettering (the old way does not optimize its letters again);
// - d.7 the objects are strada A's as before (the record touches only nova).

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, optimizeDesignAWith, type StradaAEngine } from "./stradaAEngine";
import { canDeoptimize, deoptimizeDesign, designOptimized, editedSince, recordA } from "./deoptimize";
import { ALGORITHM_A, optimizationsOf } from "./doc";
import { ownsLettering } from "./commands";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })) };
const P = { rounds: 150, tries: 400 };

const out = stradaAAnswer(eng, { doc, params: P }).doc;
const rec = recordA(out);
check(optimizationsOf(out).length === 1 && rec?.algorithm === ALGORITHM_A && rec.level === "design" && rec.status === "optimized" && JSON.stringify(rec.before?.objects) === JSON.stringify(doc.objects) && rec.objectIds.join() === out.objects.map((o) => o.id).join(), `d.1 one entry «r/A» with the design before (${JSON.stringify({ ...rec, before: rec?.before?.objects.length, params: undefined })})`);

const noBefore: StitchDocument = { ...out, nova: { ...out.nova, optimizations: optimizationsOf(out).map(({ before: _b, ...x }) => x) } as StitchDocument["nova"] };
const signsOnly: StitchDocument = { ...out, nova: { schemaVersion: 1 } as StitchDocument["nova"] };
const c = (d: StitchDocument, r = false) => JSON.stringify(canDeoptimize(d, r));
check(
  !designOptimized(doc) && c(doc) === '{"ok":false,"why":"not-optimized"}' && designOptimized(out) && c(out) === '{"ok":true,"kind":"whole"}' && c(noBefore) === '{"ok":true,"kind":"columns"}' && c(signsOnly) === '{"ok":false,"why":"not-optimized"}' && !designOptimized(signsOnly) && deoptimizeDesign(signsOnly) === signsOnly && c(out, true) === '{"ok":false,"why":"running"}',
  `d.2 canDeoptimize: ${c(doc)} ${c(out)} ${c(noBefore)} ${c(signsOnly)} ${c(out, true)}`,
);

const back = deoptimizeDesign(out);
check(JSON.stringify(back.objects) === JSON.stringify(doc.objects) && optimizationsOf(back).length === 0 && !designOptimized(back) && deoptimizeDesign(doc) === doc, `d.3 whole: the design before, identical (${back.objects.map((o) => o.id).join()})`);

const cols = deoptimizeDesign(noBefore);
check(cols.objects.map((o) => o.id).sort().join() === "A,B,C" && cols.objects.every((o) => !(o as { visitOf?: string }).visitOf && !(o as { span?: unknown }).span && !/-rp\d+$/.test(o.id)) && optimizationsOf(cols).length === 0, `d.4 columns: ${cols.objects.map((o) => o.id).join()}`);

const edited: StitchDocument = { ...out, objects: out.objects.map((o, i) => (i === 0 ? { ...o, nova: { ...o.nova, edited: ["stitch.density"] } } : o)) };
const moved: StitchDocument = { ...out, objects: [...out.objects].reverse() };
check(!editedSince(out) && editedSince(edited) && editedSince(moved), `d.5 editedSince: ${editedSince(out)} ${editedSince(edited)} ${editedSince(moved)}`);

const lettered: StitchDocument = { ...out, objects: out.objects.map((o) => ({ ...o, text: { group: "g" } as never })) };
check(!ownsLettering({ group: "g" } as never, lettered), "d.6 strada A's entry owns no lettering");

const plain = optimizeDesignAWith(eng, doc, P).doc;
check(JSON.stringify(plain.objects) === JSON.stringify(out.objects), "d.7 the objects are strada A's, the record touches only nova");
done("deoptimize");
