// Module q: the check of a preset holds together with the standard's schema
// (schema/nsd.schema.json, $defs/Preset). Thousands of presets, right ones with
// one or two fields spoiled, go through both: a preset the check accepts is
// always valid for the schema, and what the schema accepts and the check
// refuses is only what the program states: its own limits and hoop sizes of 0.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { HOOPS } from "../../lib/hoops";
import { presetHoops } from "../hoops/hoops";
import { machineSettings } from "../core/machineSettings";
import { registerOptimizeRuns } from "../core/optimizeRuns";
import { registerOptimizerSettings } from "../optimizer/install";
import { parseVariety } from "../varieties/varieties";
import { setLanguage } from "../core/i18n";
import { checkPreset, knownData, usable, type Code } from "./check";
import { findingText } from "./texts";
import type { Data, Preset } from "./types";

const schemaDir = path.resolve(process.cwd(), "../schema");
const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const f of ["double", "float", "uint", "uint8", "uint16", "uint32", "uint64", "int32", "int64", "int"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) && (!f.includes("int") || Number.isInteger(n)) && (!f.startsWith("u") || n >= 0) });
ajv.addSchema(json(path.join(schemaDir, "core.schema.json")));
ajv.addSchema(json(path.join(schemaDir, "nsd.schema.json")));
const valid = ajv.getSchema("urn:nsd:schema:nsd#/$defs/Preset")!;

const preset = (type: string, data: Data, more: Data = {}): Preset => ({ type, id: "3f0c2a4e-0000-4000-8000-000000000001", rev: 1, name: "Prova", data, ...more }) as Preset;
const codes = (p: unknown, level = "error"): Code[] => checkPreset(p, { optimizer: machineSettings() }).filter((f) => f.level === level).map((f) => f.code);

// ---- the right ones
const good: Preset[] = [
  preset("hoop", { name: "A", width: 100, height: 80 }),
  preset("hoop", { name: "A", width: 240.5, height: 150, shape: "rect", cornerRadius: 20, outer: { width: 300, height: 200 }, kind: "cap", brand: "M", code: "X1" }, { names: { en: "Test" }, author: "Someone", year: 2026, license: { spdx: "CC0-1.0" }, origin: "x", description: "" }),
  preset("hoop", { name: "A", width: 100, height: 80, shape: "oval" }),
  preset("variety", { type: "fill", lengthPattern: [4, 2], offsetPattern: [0, 0.5] }),
  preset("variety", { type: "fill", offsetPattern: [0, 0.5], maxStitchLength: 4 }),
  preset("variety", { type: "fill", lengthRange: [2.5, 4.5], offsetRange: [0, 1] }),
  preset("variety", { type: "fill", carve: "waves", carveSize: 9 }),
  preset("variety", { type: "satin", splitLengthPattern: [4, 2], splitOffsetPattern: [0, 0.3] }),
  preset("variety", { type: "satin", splitLengthRange: [2.5, 4.5], splitOffsetRange: [0, 1] }),
  preset("variety", { type: "fill", carve: "waves" }, { family: "stone" }),
  preset("variety", { type: "fill", carve: "waves" }, { family: "com.example.boh" }),
  preset("threadChart", { brand: "B", series: "S", threads: [{ name: "Red", color: "#C00000", code: "0012", lab: [40.5, 60, 50] }, { name: "Ecru", color: "#ece2c6" }] }),
];
for (const p of good) check(valid(p) && usable(checkPreset(p)) && !checkPreset(p).length, `q.1 right for the schema and the check: ${JSON.stringify(p.data)}`);

for (const family of [3, "", ["animal"], null]) {
  const p = preset("variety", { type: "fill", carve: "waves" }, { family });
  check(!valid(p) && codes(p).length === 1, `q.1 no family is ${JSON.stringify(family)}: refused by both`);
}

// ---- one or two fields spoiled, in every way of the list
const BAD: unknown[] = [undefined, null, "", "x", "rect", "oval", "cap", "waves", "none", "fill", "satin", 0, -1, 0.05, 0.5, 3, 7.25, 60, 1e9, true, [], {}, [1], [0, 1], [1, 0], [4, 2], [0.5, "x"], ["a"], [null, 1], [0.05, 60], Array(70).fill(1), { width: 1, height: 1 }, { width: 0, height: 5 }, { width: 5 }, { spdx: "" }, { url: "u" }, { text: "t" }, { en: "" }, { en: "e" }];
const FIELDS: Record<string, string[]> = {
  hoop: ["name", "width", "height", "shape", "cornerRadius", "outer", "kind", "brand", "code", "zones"],
  variety: ["type", "lengthPattern", "offsetPattern", "lengthRange", "offsetRange", "maxStitchLength", "carve", "carveSize", "splitLengthPattern", "splitOffsetPattern", "splitLengthRange", "splitOffsetRange", "rowSpacing"],
  threadChart: ["brand", "series", "threads", "weight"],
};
const ENVELOPE = ["type", "id", "rev", "name", "family", "names", "description", "author", "year", "license", "origin", "data"];
let tried = 0;
let refusedBySchema = 0;
let ownRules = 0;
const loose: string[] = [];
const strict: string[] = [];
const OWN: Code[] = ["limit", "aboveZero"];
function both(p: Preset): void {
  tried++;
  // through JSON, as a file: an undefined field is not there
  const q = JSON.parse(JSON.stringify(p)) as Preset;
  const s = valid(q) as boolean;
  const found = codes(q);
  if (!s) refusedBySchema++;
  if (!s && !found.length) loose.push(JSON.stringify(q));
  if (s && found.length) {
    if (found.every((c) => OWN.includes(c))) ownRules++;
    else strict.push(`${found} ${JSON.stringify(q)}`);
  }
}
for (const p of good) {
  for (const k of ENVELOPE) for (const v of BAD) both({ ...p, [k]: v } as Preset);
  const fields = FIELDS[p.type];
  for (const [i, k] of fields.entries())
    for (const v of BAD) {
      both({ ...p, data: { ...p.data, [k]: v } });
      for (const k2 of fields.slice(i + 1)) for (const v2 of BAD) both({ ...p, data: { ...p.data, [k]: v, [k2]: v2 } });
    }
}
// a chart's colour, every field spoiled
for (const k of ["name", "color", "code", "lab", "weight"]) for (const v of [...BAD, "#c00000", "#c0000", "#c0000g", "c00000", " #c00000", [1, 2, 3], [1, 2, "3"], [1, 2, 3, 4]]) both(preset("threadChart", { brand: "B", threads: [{ name: "Red", color: "#c00000", [k]: v }] }));
for (const v of BAD) both(preset("threadChart", { brand: "B", threads: [{ name: "Red", color: "#c00000" }, v] }));
check(tried > 100000 && refusedBySchema > 1000, `q.2 ${tried} presets through the schema and the check (${refusedBySchema} refused by the schema)`);
check(!loose.length, `q.2 nothing the schema refuses is accepted (${loose.length}) ${loose.slice(0, 3).join(" ")}`);
check(!strict.length, `q.2 the check refuses more only for the program's own limits (${ownRules} of them, ${strict.length} others) ${strict.slice(0, 3).join(" ")}`);

// ---- the program's own presets of today: hoops and varieties
const hoops = presetHoops().map((h) => preset("hoop", { ...h.hoop, ...(h.kind === "cap" ? { kind: "cap" } : {}) }));
check(hoops.length > HOOPS.length && hoops.every((p) => valid(p) && !checkPreset(p).length), `q.3 the program's hoops as presets: all right (${hoops.length})`);
const lib = path.resolve(process.cwd(), "src/nova/varieties/library");
const varieties = ["piatto", "multicolonna", "rotante", "zigzag", "mattoni", "lungo-corto-tatami", "lungo-corto-satin"].map((f) => parseVariety(readFileSync(path.join(lib, `${f}.json`), "utf8"))!);
const vs = varieties.map((v) => preset("variety", { type: v.type === "tatami" ? "fill" : "satin", ...v.values }));
check(vs.every((p) => valid(p) && !checkPreset(p).length), `q.3 the program's varieties as presets: all right (${vs.length})`);

// ---- the optimizer: the fields are the ones registered, never a list here
const spec = preset("optimizer", { hiddenRuns: true, optimizeRuns: false, thresholds: { overMax: 1 } });
check(codes(spec).join() === "empty", "q.4 before the program registers its fields, nothing of the optimizer is known");
const offs = [registerOptimizerSettings(), registerOptimizeRuns()];
const keys = machineSettings().map((e) => e.key);
check(keys.length >= 7 && usable(checkPreset(spec, { optimizer: machineSettings() })), `q.4 with them, it is (${keys.join(", ")})`);
const all: Data = {};
for (const e of machineSettings()) {
  if (e.key.startsWith("thresholds.")) all.thresholds = { ...(all.thresholds as Data), [e.key.slice(11)]: e.default };
  else all[e.key] = e.default;
}
check(!checkPreset(preset("optimizer", all), { optimizer: machineSettings() }).length, "q.4 every field at its default: nothing to say");
// the schema wants all four thresholds, the program registers and writes one (overMax): said to the standard's keeper, 22/12
const noThresholds: Data = { ...all };
delete noThresholds.thresholds;
check(valid(preset("optimizer", noThresholds)) as boolean, "q.4 the same without the thresholds: right for the schema");
for (const e of machineSettings()) {
  const v = e.kind === "number" ? "x" : 5;
  const bad: Data = e.key.startsWith("thresholds.") ? { ...all, thresholds: { [e.key.slice(11)]: v } } : { ...all, [e.key]: v };
  check(codes(preset("optimizer", bad)).join() === "wrong", `q.4 ${e.key} of another kind is refused`);
}
check(codes(preset("optimizer", { ...all, runLength: 99 })).join() === "limit", "q.4 a number outside the panel's limits is refused");
const odd = preset("optimizer", { ...all, preset: { id: "x", rev: 1 }, futuro: 3, thresholds: { overMax: 1, altro: 2 } });
const kd = knownData(odd, { optimizer: machineSettings() });
check(JSON.stringify(kd.leftOut.sort()) === JSON.stringify(["futuro", "preset", "thresholds.altro"]) && !("futuro" in kd.data) && usable(checkPreset(odd, { optimizer: machineSettings() })), "q.4 what is not known is left out and said, not refused");
offs.forEach((off) => off());

// ---- warnings, and what is used
const big = preset("hoop", { name: "A", width: 100, height: 80, cornerRadius: 70, outer: { width: 90, height: 200 }, zones: [] });
check(codes(big, "warning").sort().join() === "leftOut,outer,radius" && usable(checkPreset(big)), "q.5 a radius too large, an outer size too small, a field unknown: said, not refused");
check(knownData(big).data.cornerRadius === 40 && !("zones" in knownData(big).data), "q.5 the radius used is half the shorter side");
check(!("cornerRadius" in knownData(preset("hoop", { name: "A", width: 9, height: 9, shape: "oval", cornerRadius: 2 })).data), "q.5 an oval has no radius");
check(big.data.cornerRadius === 70 && "zones" in big.data, "q.5 the preset itself is not touched");
check(codes(preset("stitch", { type: "fill" })).join() === "type" && codes(preset("com.example.sequins", {})).join() === "type", "q.5 a type not read here: not usable, and why");

// ---- the texts: every code and field, in both languages
const said = [big, preset("hoop", { name: "A", width: 0, height: "x" }), preset("variety", { type: "fill", carve: "waves", carveSize: 99, lengthPattern: [] }), preset("variety", { type: "satin" }), preset("stitch", {}), {}];
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const texts = said.flatMap((p) => checkPreset(p).map(findingText));
  check(texts.length >= 12 && texts.every((x) => x && !x.includes("q.") && !/[{}]/.test(x)), `q.6 ${lang}: ${texts.join(" · ")}`);
}
done("preset check");
