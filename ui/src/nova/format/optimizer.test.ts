// The path optimizer's fields in the .nsd (module r; agreement of modules a and r
// approved by the human decision-maker, contract rev 1888, «Piano del modulo r: decisioni»):
// nova.optimizer (the current settings and their preset) and nova.optimizations
// (what was optimized, with a copy of the values, the algorithm's version, the
// status and, for letterings, the fills' starts and ends). Everything optional:
// nova.schemaVersion stays 1. They validate against schema/nsd.schema.json (the
// NSD standard's, with strict Ajv) and survive opening and saving untouched.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { readProject } from "./read";
import { nsdText } from "./serialize";
import { NOVA_SCHEMA } from "./nova";
import type { StitchDocument } from "../../types";

const schemaDir = path.resolve(process.cwd(), "..", "schema");
const json = (f: string) => JSON.parse(readFileSync(path.join(schemaDir, f), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const f of ["double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const f of ["uint", "uint8", "uint16", "uint32", "uint64", "int", "int32", "int64"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isInteger(n) });
ajv.addSchema(json("core.schema.json"));
const validate = ajv.compile(json("nsd.schema.json"));
const errors = () => ajv.errorsText(validate.errors, { separator: "; " }).slice(0, 300);

const params = { hiddenRuns: true, runLength: 2.5, fillMargin: 1, coverMinWidth: 1.5, manualSE: "ask", afterEdit: "ask", colorOrder: "keep" };
const optimization = {
  id: "opt1",
  level: "group",
  objectIds: ["o1"],
  group: "g1",
  algorithm: "r/1",
  params,
  status: "optimized",
  dontAsk: false,
  text: { fillEnds: [{ letter: 1, piece: 0, start: 0.25, end: 0.75 }] },
};
const optimizer = { preset: { id: "novastitch.r", rev: 2 }, hiddenRuns: true, runLength: 2.5, fillMargin: 1, manualSE: "ask", afterEdit: "ask", colorOrder: "keep", visitStep: 2.5 };
const base = {
  version: 1,
  name: "Ottimizzato",
  threads: [{ id: "t1", name: "Black", color: "#000000", brand: "", code: "" }],
  objects: [{ id: "o1", name: "A", thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" }, group: "g1" }],
  nova: { schemaVersion: 1, optimizer, optimizations: [optimization] },
};
const doc = (nova: Record<string, unknown>) => ({ ...base, nova: { schemaVersion: 1, ...nova } });

// valid against the standard's schema
check(!!validate(base), `the optimizer's fields validate against nsd.schema.json${validate(base) ? "" : `: ${errors()}`}`);
check(!!validate(doc({})), "without them the design is valid as before (all optional)");
check(!!validate(doc({ optimizer: {} })), "an empty optimizer block is valid (the preset's values)");
check(!!validate(doc({ optimizations: [{ ...optimization, level: "design", status: "following", group: undefined, text: undefined, before: { objects: [] } }] })), "a whole-design optimization, following the user's edits, is valid");
check(NOVA_SCHEMA === 1, "nova.schemaVersion stays 1");

// refused
const refused: [string, unknown][] = [
  ["an unknown level", doc({ optimizations: [{ ...optimization, level: "letter" }] })],
  ["an unknown status", doc({ optimizations: [{ ...optimization, status: "done" }] })],
  ["an empty algorithm", doc({ optimizations: [{ ...optimization, algorithm: "" }] })],
  ["params not all there", doc({ optimizations: [{ ...optimization, params: { hiddenRuns: true } }] })],
  ["a fill end of letter 0 (letters count from 1)", doc({ optimizations: [{ ...optimization, text: { fillEnds: [{ letter: 0, piece: 0 }] } }] })],
  ["a fill end past the outline (start 1.5)", doc({ optimizations: [{ ...optimization, text: { fillEnds: [{ letter: 1, piece: 0, start: 1.5 }] } }] })],
  ["an unknown manualSE in the settings", doc({ optimizer: { manualSE: "maybe" } })],
  ["stops closer than 1 mm (rev 3025)", doc({ optimizer: { visitStep: 0.5 } })],
  ["stops farther than 5 mm (rev 3025)", doc({ optimizer: { visitStep: 5.5 } })],
  ["a preset without rev", doc({ optimizer: { preset: { id: "novastitch.r" } } })],
];
for (const [what, d] of refused) check(!validate(d), `the schema refuses ${what}`);

// opened and saved: the fields come back as they were, and the bytes are stable
const text = JSON.stringify(base, null, 2);
const opened = readProject("Ottimizzato.nsd", new TextEncoder().encode(text));
const saved = JSON.parse(nsdText(opened.doc));
check(JSON.stringify(saved.nova.optimizer) === JSON.stringify(optimizer), "nova.optimizer survives opening and saving, untouched");
check(JSON.stringify(saved.nova.optimizations) === JSON.stringify([optimization]), "nova.optimizations survives opening and saving, untouched");
check(!!validate(saved), `the saved .nsd is valid${validate(saved) ? "" : `: ${errors()}`}`);
const again = nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(nsdText(opened.doc))).doc);
check(again === nsdText(opened.doc), "saved again: identical bytes (a.3)");

// «De-ottimizza» (contract rev 1911): the user's sequence before the optimization stays in the file
const original = { id: "o1", name: "A", thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "satin" }, start: [0, 0], end: [10, 0], group: "g1" };
const deopt = { ...optimization, text: undefined, objectIds: ["o1-v1", "o1-rp1", "o1-v2"], before: { objects: [original] } };
const withOpt = (o: Record<string, unknown>) => doc({ optimizations: [JSON.parse(JSON.stringify(o))] });
check(!!validate(withOpt(deopt)), `an optimization with the objects before is valid${validate(withOpt(deopt)) ? "" : `: ${errors()}`}`);
for (const level of ["selection", "design"]) check(!!validate(withOpt({ ...deopt, level, group: undefined })), `the scope «${level}» is valid`);
check(!!validate(withOpt({ ...deopt, level: "color", thread: "t1", group: undefined })), "the scope «color» with its thread is valid");
check(!!validate(withOpt({ ...deopt, before: undefined, text: { fillEnds: [] } })), "a lettering may have no before (it is made again from its text)");
// before is optional (contract rev 2026-2029, 2031; standard b8f3839): without it De-ottimizza only puts the columns back together
check(!!validate(withOpt({ ...deopt, before: undefined })), "no before, not a lettering: valid (De-ottimizza then only puts the columns back together)");
check(!!validate(withOpt({ ...deopt, level: "design", group: undefined, before: undefined })), "the whole design without before: valid");
const deoptRefused: [string, unknown][] = [
  ["a color without its thread", withOpt({ ...deopt, level: "color" })],
  ["an unknown scope", withOpt({ ...deopt, level: "everything" })],
  ["before without objects", withOpt({ ...deopt, before: {} })],
  ["an object in before without its id", withOpt({ ...deopt, before: { objects: [{ ...original, id: undefined }] } })],
];
for (const [what, d] of deoptRefused) check(!validate(d), `the schema refuses ${what}`);

// opened and saved: before comes back whole, so «De-ottimizza» works after opening the file again
const optimized = { ...base, objects: [{ ...base.objects[0], id: "o1-v1" }, { ...base.objects[0], id: "o1-rp1" }], nova: { schemaVersion: 1, optimizer, optimizations: [JSON.parse(JSON.stringify(deopt))] } };
const reopened = JSON.parse(nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(JSON.stringify(optimized, null, 2))).doc));
check(JSON.stringify(reopened.nova.optimizations[0].before) === JSON.stringify(deopt.before), "before.objects survives saving and opening, untouched");
check(!!validate(reopened), `the saved .nsd with before is valid${validate(reopened) ? "" : `: ${errors()}`}`);

// an optimization without before opens and is saved as it was, and the bytes are stable
const noBefore = { ...base, objects: [{ ...base.objects[0], id: "o1-v1" }], nova: { schemaVersion: 1, optimizer, optimizations: [JSON.parse(JSON.stringify({ ...deopt, before: undefined }))] } };
const noBeforeText = nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(JSON.stringify(noBefore, null, 2))).doc);
const noBeforeSaved = JSON.parse(noBeforeText);
check(noBeforeSaved.nova.optimizations.length === 1 && !("before" in noBeforeSaved.nova.optimizations[0]), "an optimization without before opens and is saved, without before");
check(!!validate(noBeforeSaved), `the saved .nsd without before is valid${validate(noBeforeSaved) ? "" : `: ${errors()}`}`);
check(nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(noBeforeText)).doc) === noBeforeText, "without before: identical bytes again (a.3)");

// on saving, an optimization whose objects are all gone is taken out (as patch groups); one with some left stays
const gone = { ...optimized, objects: [{ ...base.objects[0], id: "other" }] };
check(JSON.parse(nsdText(gone as unknown as StitchDocument)).nova.optimizations.length === 0, "on saving, an optimization with none of its objects left is taken out");
const some = { ...optimized, objects: [{ ...base.objects[0], id: "o1-rp1" }] };
check(JSON.parse(nsdText(some as unknown as StitchDocument)).nova.optimizations.length === 1, "on saving, an optimization with some of its objects left stays");
const untouched = nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(nsdText(optimized as unknown as StitchDocument))).doc);
check(untouched === nsdText(optimized as unknown as StitchDocument), "an optimization with its objects: identical bytes again (a.3)");

// the optimizer's thresholds (contract rev 1912): the current ones in nova.optimizer, the ones used in each optimization
const thresholds = { overMax: 1, sightMax: 3, touch: 0.9, nodeTol: 0.01 };
const withThresholds = doc({ optimizer: { ...optimizer, thresholds }, optimizations: [JSON.parse(JSON.stringify({ ...deopt, thresholds }))] });
check(!!validate(withThresholds), `the thresholds, current and used, are valid${validate(withThresholds) ? "" : `: ${errors()}`}`);
const thresholdsRefused: [string, unknown][] = [
  ["a negative threshold", doc({ optimizer: { thresholds: { ...thresholds, overMax: -1 } } })],
  ["a threshold as text", doc({ optimizations: [JSON.parse(JSON.stringify({ ...deopt, thresholds: { ...thresholds, sightMax: "3" } }))] })],
  ["thresholds with one missing", doc({ optimizations: [JSON.parse(JSON.stringify({ ...deopt, thresholds: { ...thresholds, touch: undefined } }))] })],
];
for (const [what, d] of thresholdsRefused) check(!validate(d), `the schema refuses ${what}`);
const savedThresholds = JSON.parse(nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(JSON.stringify({ ...withThresholds, objects: optimized.objects }, null, 2))).doc));
check(JSON.stringify(savedThresholds.nova.optimizer.thresholds) === JSON.stringify(thresholds) && JSON.stringify(savedThresholds.nova.optimizations[0].thresholds) === JSON.stringify(thresholds), "the thresholds survive saving and opening, untouched");

// coverMinWidth of the optimizer (contract rev 2051): its current value is nova.optimizer.coverMinWidth (options.coverMinWidth is gone)
check(!!validate(doc({ optimizer: { coverMinWidth: 1.5 } })), "nova.optimizer.coverMinWidth is valid");
check(!validate(doc({ optimizer: { coverMinWidth: -1 } })), "the schema refuses a negative nova.optimizer.coverMinWidth");

// «Ottimizza anche punto dritto e triplo» (contract rev 2078): nova.optimizer.optimizeRuns, and its copy in each optimization's params
check(!!validate(doc({ optimizer: { optimizeRuns: false } })), "nova.optimizer.optimizeRuns is valid");
check(!validate(doc({ optimizer: { optimizeRuns: "yes" } })), "the schema refuses optimizeRuns not a boolean in nova.optimizer");
check(!validate(doc({ optimizations: [JSON.parse(JSON.stringify({ ...deopt, params: { ...params, optimizeRuns: "yes" } }))] })), "the schema refuses optimizeRuns not a boolean in an optimization's params");
check(!!validate(doc({ optimizations: [JSON.parse(JSON.stringify({ ...deopt, params: { ...params, optimizeRuns: true } }))] })) && !!validate(doc({ optimizations: [JSON.parse(JSON.stringify(deopt))] })), "params with optimizeRuns, and without it (made before the field), are valid");
const savedRuns = JSON.parse(nsdText(readProject("Ottimizzato.nsd", new TextEncoder().encode(JSON.stringify({ ...base, nova: { schemaVersion: 1, optimizer: { ...optimizer, optimizeRuns: false } } }, null, 2))).doc));
check(savedRuns.nova.optimizer.optimizeRuns === false, "optimizeRuns survives saving and opening, untouched");

done("module a, the optimizer's fields");
