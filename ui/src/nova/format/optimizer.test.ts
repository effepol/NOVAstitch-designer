// The path optimizer's fields in the .nsd (module r; agreement of modules a and r
// approved by Signor Poletti, contract rev 1888, «Piano del modulo r: decisioni»):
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

const schemaDir = path.resolve(process.cwd(), "..", "schema");
const json = (f: string) => JSON.parse(readFileSync(path.join(schemaDir, f), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const f of ["double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const f of ["uint", "uint8", "uint16", "uint32", "uint64", "int", "int32", "int64"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isInteger(n) });
ajv.addSchema(json("core.schema.json"));
const validate = ajv.compile(json("nsd.schema.json"));
const errors = () => ajv.errorsText(validate.errors, { separator: "; " }).slice(0, 300);

const params = { linkMax: 3, hiddenRuns: true, runLength: 2.5, fillMargin: 1, coverMinWidth: 1.5, manualSE: "ask", afterEdit: "ask", colorOrder: "keep" };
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
const optimizer = { preset: { id: "novastitch", rev: 1 }, linkMax: 3, hiddenRuns: true, runLength: 2.5, fillMargin: 1, manualSE: "ask", afterEdit: "ask", colorOrder: "keep" };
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
check(!!validate(doc({ optimizations: [{ ...optimization, level: "design", status: "following", group: undefined, text: undefined }] })), "a whole-design optimization, following the user's edits, is valid");
check(NOVA_SCHEMA === 1, "nova.schemaVersion stays 1");

// refused
const refused: [string, unknown][] = [
  ["an unknown level", doc({ optimizations: [{ ...optimization, level: "letter" }] })],
  ["an unknown status", doc({ optimizations: [{ ...optimization, status: "done" }] })],
  ["an empty algorithm", doc({ optimizations: [{ ...optimization, algorithm: "" }] })],
  ["params not all there", doc({ optimizations: [{ ...optimization, params: { linkMax: 3 } }] })],
  ["a fill end of letter 0 (letters count from 1)", doc({ optimizations: [{ ...optimization, text: { fillEnds: [{ letter: 0, piece: 0 }] } }] })],
  ["a fill end past the outline (start 1.5)", doc({ optimizations: [{ ...optimization, text: { fillEnds: [{ letter: 1, piece: 0, start: 1.5 }] } }] })],
  ["an unknown manualSE in the settings", doc({ optimizer: { manualSE: "maybe" } })],
  ["a preset without rev", doc({ optimizer: { preset: { id: "novastitch" } } })],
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

done("module a, the optimizer's fields");
