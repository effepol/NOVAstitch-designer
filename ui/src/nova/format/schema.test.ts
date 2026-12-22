// Contract test a.8 (module a): every test file of the repository validates
// against the schema of the NSD standard in schema/ (JSON Schema 2020-12,
// the same files as effepol/nsd-format; decision of 04/12): core.schema.json
// (urn:nsd:schema:core, generated from the Rust types by crates/schema-gen)
// and nsd.schema.json (urn:nsd:schema:nsd, written by hand: nova and the
// interface-only fields). Every .nsd validates against nsd.schema.json, which
// requires version 1, threads, objects and nova (SPEC §5); a .filum has no nova
// and validates against core.schema.json. The schema refuses what it must refuse.

import { check, done } from "../core/testkit";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { readProject } from "./read";
import { nsdText } from "./serialize";
import type { StitchDocument } from "../../types";

const root = path.resolve(process.cwd(), "..");
const schemaDir = path.join(root, "schema");
const json = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const core = json(path.join(schemaDir, "core.schema.json"));
const nsd = json(path.join(schemaDir, "nsd.schema.json"));

check(core.$schema === "https://json-schema.org/draft/2020-12/schema" && nsd.$schema === core.$schema, "a.8 both parts are JSON Schema 2020-12");
check(core.$id === "urn:nsd:schema:core" && nsd.$id === "urn:nsd:schema:nsd", `a.8 the identifiers of the NSD standard (${core.$id}, ${nsd.$id})`);
check(JSON.stringify(nsd.allOf?.[0]) === JSON.stringify({ $ref: "urn:nsd:schema:core" }), "a.8 nsd.schema.json builds on urn:nsd:schema:core");

// the number formats schemars writes (Rust's types), checked for what they mean
const ajv = new Ajv2020({ allErrors: true, strict: true });
const integer = (min: number, max: number) => ({ type: "number" as const, validate: (n: number) => Number.isInteger(n) && n >= min && n <= max });
ajv.addFormat("double", { type: "number", validate: (n: number) => Number.isFinite(n) });
ajv.addFormat("float", { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const [f, min, max] of [["uint", 0, Number.MAX_SAFE_INTEGER], ["uint8", 0, 255], ["uint16", 0, 65535], ["uint32", 0, 4294967295], ["uint64", 0, Number.MAX_SAFE_INTEGER], ["int32", -2147483648, 2147483647], ["int64", Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER], ["int", Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]] as const)
  ajv.addFormat(f, integer(min, max));
ajv.addSchema(core);
const validate = ajv.compile(nsd);
const validateCore = ajv.getSchema("urn:nsd:schema:core")!;
const errorsOf = (v: { errors?: unknown }) => ajv.errorsText(v.errors as never, { separator: "; " }).slice(0, 400);
const errors = () => errorsOf(validate);

// ---- every test file of the repository: .nsd, .filum and the JSON examples in schema/examples
const skip = new Set(["node_modules", "target", ".git", "dist", "gen"]);
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    if (skip.has(f)) return [];
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const files = walk(root).filter((p) => /\.(nsd|filum)$/i.test(p) || (p.startsWith(path.join(schemaDir, "examples")) && p.endsWith(".json")));
check(files.length >= 3, `a.8 the repository has test files (${files.map((f) => path.relative(root, f)).join(", ")})`);
check(files.some((f) => f.endsWith(".filum")) && files.some((f) => f.endsWith(".nsd")), "a.8 there are .nsd and .filum test files");
for (const f of files) {
  const rel = path.relative(root, f);
  if (/\.filum$/i.test(f)) {
    // a Filum design: no nova block, the core schema
    const ok = validateCore(json(f));
    check(!!ok, `a.8 ${rel} validates against core.schema.json${ok ? "" : `: ${errorsOf(validateCore)}`}`);
    check(!validate(json(f)), `a.8 ${rel} (no nova) is not a valid .nsd`);
  } else {
    const ok = validate(json(f));
    check(!!ok, `a.8 ${rel} validates against nsd.schema.json${ok ? "" : `: ${errors()}`}`);
  }
}

// SPEC §5: version 1, threads, objects and nova are required; {} is not a .nsd
check(!validate({}), "a.8 {} is not valid against nsd.schema.json");
check(JSON.stringify(nsd.required) === JSON.stringify(["version", "threads", "objects", "nova"]), "a.8 nsd.schema.json requires version, threads, objects and nova");

// what module a writes validates too: the Filum sample saved as .nsd
const filum = readFileSync(path.join(schemaDir, "examples", "Stemma.filum"), "utf8");
const written = JSON.parse(nsdText(readProject("Stemma.filum", new TextEncoder().encode(filum)).doc)) as StitchDocument;
check(!!validate(written), `a.8 a .nsd written by module a validates${validate(written) ? "" : `: ${errors()}`}`);

// every .nsd the program writes has version 1, threads, objects and nova (SPEC §5),
// also from a design that lacks some of them (a bare .json, a new design)
const enc = new TextEncoder();
const sources: [string, string][] = [
  ["the Filum sample", filum],
  ["a .json with objects only", JSON.stringify({ objects: [] })],
  ["a .json without threads", JSON.stringify({ version: 1, name: "x", objects: [] })],
  ["a .nsd already complete", nsdText(readProject("Stemma.filum", enc.encode(filum)).doc)],
];
for (const [what, text] of sources) {
  const out = JSON.parse(nsdText(readProject(what.includes(".nsd") ? "x.nsd" : "x.json", enc.encode(text)).doc));
  const ok = out.version === 1 && Array.isArray(out.threads) && Array.isArray(out.objects) && typeof out.nova === "object" && out.nova !== null && !!validate(out);
  check(ok, `a.8 written from ${what}: version 1, threads, objects, nova, valid${ok ? "" : ` (${JSON.stringify(Object.keys(out))}; ${errors()})`}`);
}

// ---- the schema refuses what it must: it is not a schema that accepts anything
const refuse: [string, (d: Record<string, any>) => void][] = [
  ["no version", (d) => delete d.version],
  ["version 2", (d) => (d.version = 2)],
  ["no threads", (d) => delete d.threads],
  ["no objects", (d) => delete d.objects],
  ["no nova", (d) => delete d.nova],
  ["nova.schemaVersion as text", (d) => (d.nova.schemaVersion = "1")],
  ["nova.hoopKind other than flat/cap", (d) => (d.nova.hoopKind = "round")],
  ["nova.mode other than assisted/studio", (d) => (d.nova.mode = "expert")],
  ["nova.hoopRef without id", (d) => (d.nova.hoopRef = { name: "x" })],
  ["a patch group with an unknown order", (d) => (d.nova.patchGroups = [{ id: "g", sourceIds: [], rows: 1, cols: 1, gap: [0, 0], order: "zigzag", colorGrouping: "byColor", cells: [] }])],
  ["an object's nova.edited not a list of names", (d) => (d.objects[0].nova = { edited: "stitch.angle" })],
  ["objects not a list (Filum part)", (d) => (d.objects = {})],
  ["an object without paths (Filum part)", (d) => delete d.objects[0].paths],
  ["an unknown stitch type (Filum part)", (d) => (d.objects[0].stitch = { type: "laser" })],
  ["a hoop with a size as text (Filum part)", (d) => (d.hoop.width = "150")],
  ["a reference picture without src (interface-only part)", (d) => (d.references = [{ id: "r", name: "r", x: 0, y: 0, width: 1, height: 1, rotation: 0, opacity: 1, visible: true, locked: false, placement: "behind" }])],
  ["an object's group not text (interface-only part)", (d) => (d.objects[0].group = 3)],
];
for (const [what, spoil] of refuse) {
  const d = JSON.parse(JSON.stringify(written));
  spoil(d);
  check(!validate(d), `a.8 the schema refuses ${what}`);
}

// preset files (SPEC §15): content "presets" needs the presets; a design needs neither
{
  const file = (over: Record<string, unknown>) => ({ version: 1, content: "presets", threads: [], objects: [], presets: [{ type: "hoop", id: "org.example.hoop", rev: 1, name: "Hoop", data: { name: "Hoop", width: 130, height: 180 } }], nova: { schemaVersion: 1 }, ...over });
  check(!!validate(file({})), `a.8 a preset file is valid${validate(file({})) ? "" : `: ${errors()}`}`);
  check(!validate(file({ presets: undefined })) && !validate(file({ presets: [] })), "a.8 the schema refuses content presets without presets");
  check(!validate(file({ content: "font" })), "a.8 the schema refuses a content the standard does not have");
  check(!validate(file({ presets: [{ type: "hoop", id: "x", rev: 1, name: "Hoop", data: { name: "Hoop", height: 180 } }] })), "a.8 the schema refuses a hoop preset without width");
}

// unknown fields stay allowed (a.4): "foo" at the top, in nova, in an object
{
  const d = JSON.parse(JSON.stringify(written));
  d.foo = 1;
  d.nova.foo = 1;
  d.objects[0].foo = 1;
  check(!!validate(d), `a.8 unknown fields are allowed, as a.4 keeps them${validate(d) ? "" : `: ${errors()}`}`);
}

// a Filum design from before an older field rename (fill "clockwise") is still a valid file
{
  const d = JSON.parse(JSON.stringify(written));
  const fill = d.objects.find((o: { stitch: { type: string } }) => o.stitch.type === "fill");
  delete fill.stitch.contourClockwise;
  fill.stitch.clockwise = false;
  check(!!fill && !!validate(d), "a.8 a fill with the old «clockwise» key is valid (FillParams is read with remote = \"Self\")");
}

done("module a, schema");
