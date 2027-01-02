// The fabric an optimization was made for (module 0, PR 4 h; contract rev 2222, 2225; standard 2e46e99 / 1684fab):
// t.1 the block from the design: the fabric the standard knows, the preset {id, rev} (rev integer ≥ 0) or null
// t.2 written in strada A's new entry when its result is applied; the document validates against the standard
// t.3 only valid blocks: the standard refuses an unknown fabric, a preset as a string, a preset without rev, a block
//     without fabric or without preset; the writer writes none of them
// t.4 nothing else is written: an entry from before (a file without the field), an entry of a design opened
// t.5 «De-ottimizza» removes it with its entry
// t.6 fabric changed: fabric, preset id, preset rev, piece by piece; without the field: no notice
// t.7 in the app: «Ottimizza disegno» applied (0's replaceAction) writes it in the same Undo step; any other commit
//     (r's «Applica lo stesso» writes its own) is left as it is; the fabric cannot change while optimized (B274): the
//     notice when a file opens with another fabric
// t.8 «Ottimizza di nuovo»: De-ottimizza, then Ottimizza; if De-ottimizza is cancelled, nothing else

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { deoptimizeDesign } from "../optimizer/deoptimize";
import { optimizationsOf } from "../optimizer/doc";
import { fabricChanged, fabricRecordOf, installFabricRecord, optimizeAgain, setFabricNoticeOpener, withFabricRecord } from "./fabricRecord";
import { emit } from "./events";
import { registerDeoptimize } from "./optimizeButton";
import { registerActionReplacement, replaceAction } from "./actionReplacement";
import { setConfirmWholeOpener } from "./confirmWhole";
import { setLanguage } from "./i18n";
import { nsdText } from "../format/serialize";

setLanguage("it");
const schemaDir = path.resolve(process.cwd(), "..", "schema");
const json = (f: string) => JSON.parse(readFileSync(path.join(schemaDir, f), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
const integer = (min: number, max: number) => ({ type: "number" as const, validate: (n: number) => Number.isInteger(n) && n >= min && n <= max });
for (const f of ["double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const [f, min, max] of [["uint", 0, Number.MAX_SAFE_INTEGER], ["uint8", 0, 255], ["uint16", 0, 65535], ["uint32", 0, 4294967295], ["uint64", 0, Number.MAX_SAFE_INTEGER], ["int32", -2147483648, 2147483647], ["int64", Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER], ["int", Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]] as const)
  ajv.addFormat(f, integer(min, max));
ajv.addSchema(json("core.schema.json"));
const validate = ajv.compile(json("nsd.schema.json"));
const valid = (d: StitchDocument) => validate(JSON.parse(nsdText(d))) || (console.log(ajv.errorsText(validate.errors, { separator: "; " }).slice(0, 500)), false);
const blockOf = (d: StitchDocument) => (optimizationsOf(d).at(-1) as { fabric?: unknown } | undefined)?.fabric;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const eng = optimizerEngine();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const base = emptyDoc();
const doc: StitchDocument = {
  ...base,
  fabric: "denim",
  nova: { ...base.nova!, fabricPreset: { id: "nova-denim", rev: 3 } } as StitchDocument["nova"],
  threads: [RED],
  objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })),
};
const out = stradaAAnswer(eng, { doc, params: { rounds: 150, tries: 400 } }).doc;
const withPreset = (d: StitchDocument, p: unknown): StitchDocument => ({ ...d, nova: { ...d.nova, fabricPreset: p } as StitchDocument["nova"] });

// t.1
check(same(fabricRecordOf(doc), { fabric: "denim", preset: { id: "nova-denim", rev: 3 } }), "t.1 the fabric and the preset in force");
check(same(fabricRecordOf(withPreset(doc, null)), { fabric: "denim", preset: null }), "t.1 no preset: null");
for (const p of ["nova-denim", { id: "nova-denim" }, { id: "x", rev: -1 }, { id: "x", rev: 1.5 }, { rev: 2 }])
  check(fabricRecordOf(withPreset(doc, p))?.preset === null, `t.1 a preset not {id, rev ≥ 0 integer} is null (${JSON.stringify(p)})`);
check(fabricRecordOf({ ...doc, fabric: "wool" as never }) === null, "t.1 a fabric the standard does not know: no block");

// t.2
const rec = withFabricRecord(doc, out);
check(same(blockOf(rec), { fabric: "denim", preset: { id: "nova-denim", rev: 3 } }), `t.2 strada A's entry has the fabric (${JSON.stringify(blockOf(rec))})`);
check(rec.objects === out.objects && same({ ...rec, nova: undefined }, { ...out, nova: undefined }), "t.2 only nova.optimizations changes");
check(valid(rec), "t.2 the document validates against the standard (2e46e99)");
const recNull = withFabricRecord(withPreset(doc, null), withPreset(out, null));
check(same(blockOf(recNull), { fabric: "denim", preset: null }) && valid(recNull), "t.2 with no preset: preset null, valid");

// t.3
const entry = optimizationsOf(rec).at(-1)!;
const withBlock = (b: unknown): StitchDocument => ({ ...rec, nova: { ...rec.nova, optimizations: [{ ...entry, fabric: b }] } as StitchDocument["nova"] });
for (const [what, b] of [
  ["an unknown fabric", { fabric: "wool", preset: null }],
  ["a preset as a string", { fabric: "denim", preset: "nova-denim" }],
  ["a preset without rev", { fabric: "denim", preset: { id: "nova-denim" } }],
  ["a block without fabric", { preset: null }],
  ["a block without preset", { fabric: "denim" }],
] as const)
  check(!validate(JSON.parse(nsdText(withBlock(b)))), `t.3 the standard refuses ${what}`);
check(withFabricRecord({ ...doc, fabric: "wool" as never }, { ...out, fabric: "wool" as never }).nova === out.nova, "t.3 an unknown fabric: the writer writes no block");
for (const p of ["nova-denim", { id: "nova-denim" }]) {
  const d = withFabricRecord(withPreset(doc, p), withPreset(out, p));
  check(same(blockOf(d), { fabric: "denim", preset: null }) && valid(withPreset(d, null)), `t.3 a preset ${JSON.stringify(p)}: written as null, a valid block`);
}

// t.4
check(withFabricRecord(out, out) === out, "t.4 an entry that was already there (a file without the field): nothing written");
check(withFabricRecord({ ...doc, objects: [] }, out) === out, "t.4 an entry made from another design (a file opened): nothing written");
check(withFabricRecord(rec, rec) === rec, "t.4 written once");

// t.5
check(optimizationsOf(deoptimizeDesign(rec)).length === 0, "t.5 «De-ottimizza» removes the entry and its fabric");

// t.6
check(!fabricChanged(rec), "t.6 the same fabric: no notice");
check(fabricChanged({ ...rec, fabric: "knit" }), "t.6 another fabric: the notice");
check(fabricChanged(withPreset(rec, { id: "nova-denim", rev: 4 })), "t.6 the preset's rev changed: the notice");
check(fabricChanged(withPreset(rec, { id: "nova-jeans", rev: 3 })), "t.6 the preset's id changed: the notice");
check(fabricChanged(withPreset(rec, null)), "t.6 the preset gone: the notice");
check(!fabricChanged({ ...out, fabric: "knit" }), "t.6 an optimization without the field: no notice");
check(!fabricChanged({ ...deoptimizeDesign(rec), fabric: "knit" }), "t.6 not optimized: no notice");

async function inTheApp(): Promise<void> {
// t.7
let told = 0;
setFabricNoticeOpener(async () => (told++, false));
const off = installFabricRecord();
useStore.setState({ toast: () => {} } as never);
setConfirmWholeOpener(async () => "confirmed");
const offA = registerActionReplacement({ id: "t.strada", module: "t", action: "optimizeOrder", run: () => out });
useStore.getState().setDoc(doc, { history: false });
const pastBefore = useStore.getState().past.length;
await replaceAction("optimizeOrder");
offA();
setConfirmWholeOpener(null);
const applied = useStore.getState();
check(same(blockOf(applied.doc), { fabric: "denim", preset: { id: "nova-denim", rev: 3 } }) && applied.past.at(-1) === doc && applied.past.length === pastBefore + 1, "t.7 «Ottimizza disegno» applied: the fabric in the entry, in the same Undo step");
useStore.getState().setDoc(doc, { history: false });
useStore.getState().commit(() => out);
check(blockOf(useStore.getState().doc) === undefined, "t.7 another commit with the entry (r's «Applica lo stesso»): 0 does not change it after");
useStore.getState().setDoc(doc, { history: false });
useStore.getState().commit(() => applied.doc);
useStore.getState().undo();
check(useStore.getState().doc === doc, "t.7 one Undo: the design before");
useStore.getState().redo();
check(same(blockOf(useStore.getState().doc), blockOf(applied.doc)), "t.7 Redo: the entry with its fabric");
check(told === 0, "t.7 no notice while the fabric is the same");
// B274: the fabric of an optimized design is locked, the change is not done (the lock's notice, not this one)
const kept = useStore.getState().doc;
useStore.getState().commit((d) => ({ ...d, fabric: "knit" }));
await Promise.resolve();
check(useStore.getState().doc === kept && told === 0, "t.7 the fabric changed: not done (B274), no notice");
// a file that opens with another fabric than its optimization's (saved so before 0.8): the notice
useStore.getState().setDoc(structuredClone({ ...kept, fabric: "knit" }), { history: false });
emit("doc.loaded", { path: null, fromSchema: 1, migrated: false, readOnly: false, warnings: [] });
await Promise.resolve();
check(told === 1, "t.7 a file opened with the fabric changed: the notice");
useStore.getState().commit((d) => ({ ...d, objects: [...d.objects] }));
await Promise.resolve();
check(told === 1, "t.7 another edit: no new notice");
useStore.getState().setDoc({ ...out, fabric: "knit" }, { history: false });
emit("doc.loaded", { path: null, fromSchema: 1, migrated: false, readOnly: false, warnings: [] });
await Promise.resolve();
check(told === 1, "t.7 a file without the field: no notice");
off();

// t.8
let optimized = 0;
let deoptimizedOk = true;
const offDe = registerDeoptimize({
  isOptimized: (d) => optimizationsOf(d).length > 0,
  run: async () => {
    if (deoptimizedOk) useStore.getState().commit((d) => deoptimizeDesign(d));
  },
});
// a replacement that refuses at once (no confirmation window in the tests): it counts that Ottimizza was asked
const offOpt = registerActionReplacement({ id: "t.optimize", module: "t", action: "optimizeOrder", canRun: () => (optimized++, "x"), run: () => null });
useStore.getState().setDoc({ ...rec, fabric: "knit" }, { history: false });
deoptimizedOk = false;
await optimizeAgain();
check(optimized === 0 && optimizationsOf(useStore.getState().doc).length === 1, "t.8 De-ottimizza cancelled: nothing else");
deoptimizedOk = true;
await optimizeAgain();
check(optimizationsOf(useStore.getState().doc).length === 0 && optimized === 1, "t.8 «Ottimizza di nuovo»: De-ottimizza, then Ottimizza");
offDe();
offOpt();
setFabricNoticeOpener(null);
}
void inTheApp().then(() => done("fabric of an optimization: t"));
