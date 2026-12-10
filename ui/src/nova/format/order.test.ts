// The user's order constraints (contract rev 1904, form approved 08/12 with module r): an object's
// nova.order { before?, after?, inColor? }; an entry is an object's id or «group:<value>». On saving,
// entries no longer in the design are removed (module a); nothing else changes, and a design whose
// entries are all there is written byte for byte as before (a.3).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { readProject } from "./read";
import { nsdText } from "./serialize";

const schemaDir = path.resolve(process.cwd(), "..", "schema");
const json = (f: string) => JSON.parse(readFileSync(path.join(schemaDir, f), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const f of ["double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const f of ["uint", "uint8", "uint16", "uint32", "uint64", "int", "int32", "int64"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isInteger(n) });
ajv.addSchema(json("core.schema.json"));
const validate = ajv.compile(json("nsd.schema.json"));

const obj = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" }, ...extra });
const design = (objects: Record<string, unknown>[]) => ({ version: 1, name: "Vincoli", threads: [{ id: "t1", name: "Black", color: "#000000", brand: "", code: "" }], objects, nova: { schemaVersion: 1 } });
const save = (d: unknown) => JSON.parse(nsdText(readProject("Vincoli.nsd", new TextEncoder().encode(JSON.stringify(d, null, 2))).doc));

// valid against the standard's schema
const full = design([obj("o1", { nova: { order: { before: ["o2", "group:ciglia"], inColor: "last" } } }), obj("o2", { group: "ciglia" }), obj("o3", { nova: { order: { after: ["o1"], inColor: "first" } } })]);
check(!!validate(full), `nova.order validates against nsd.schema.json${validate(full) ? "" : `: ${ajv.errorsText(validate.errors)}`}`);
for (const [what, order] of [["an unknown place in the color", { inColor: "middle" }], ["before not a list", { before: "o2" }], ["an empty entry", { after: [""] }]] as const)
  check(!validate(design([obj("o1", { nova: { order } })])), `the schema refuses ${what}`);

// on saving: every entry there, nothing changes (bytes included)
const kept = save(full);
check(JSON.stringify(kept.objects.map((o: { nova?: unknown }) => o.nova ?? null)) === JSON.stringify(full.objects.map((o) => o.nova ?? null)), "every entry still in the design: nova.order saved as it was");
const text = nsdText(readProject("Vincoli.nsd", new TextEncoder().encode(JSON.stringify(full, null, 2))).doc);
check(nsdText(readProject("Vincoli.nsd", new TextEncoder().encode(text)).doc) === text, "saved again: identical bytes (a.3)");

// on saving: an object gone, a group gone
const gone = save(design([obj("o1", { nova: { order: { before: ["o2", "o9", "group:ciglia", "group:sparito"], after: ["o8"], inColor: "last" } } }), obj("o2", { group: "ciglia" })]));
check(JSON.stringify(gone.objects[0].nova.order) === JSON.stringify({ before: ["o2", "group:ciglia"], inColor: "last" }), "entries no longer in the design are removed; a list left empty goes; inColor stays");
const empty = save(design([obj("o1", { nova: { order: { after: ["o8"] }, edited: ["ties"] } })]));
check(JSON.stringify(empty.objects[0].nova) === JSON.stringify({ edited: ["ties"] }), "an order left with nothing goes; the rest of the object's nova block stays");
check(!!validate(gone) && !!validate(empty), "the cleaned design is valid");

// a lettering is a group too: «group:<value>» also names the letters whose text.group is that value
const lettering = save(design([obj("o1", { nova: { order: { after: ["group:txt1", "group:txt9"] } } }), obj("l1", { text: { group: "txt1", content: "A", font: "f", size: 10 } })]));
check(JSON.stringify(lettering.objects[0].nova.order) === JSON.stringify({ after: ["group:txt1"] }), "«group:» of a lettering (text.group) stays while its letters are there; a lettering gone is removed");

done("module a, the order constraints");
