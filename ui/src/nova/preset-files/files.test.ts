// Module q: preset files read, written and kept in the folder «preset/», on a
// real disk (a temporary folder).

import { check, done } from "../core/testkit";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { setLanguage } from "../core/i18n";
import { DamagedFileError } from "../format/read";
import { compare, contentKey, copyOf, newId, sameName } from "./identity";
import { fileNameOf, openPresetFolder, PresetRefused, type PresetStore } from "./folder";
import { contentOf, presetFileNotice } from "./notice";
import { NotPresetsError, readPresets } from "./read";
import { docBytes, presetDoc } from "./write";
import { nameIn, type Data, type Preset } from "./types";
import { tempDir } from "../../../scripts/temp-dir.mjs";

setLanguage("it");
const schemaDir = path.resolve(process.cwd(), "../schema");
const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const ajv = new Ajv2020({ strict: true, validateFormats: false });
ajv.addSchema(json(path.join(schemaDir, "core.schema.json")));
const valid = ajv.compile(json(path.join(schemaDir, "nsd.schema.json")));

const bytes = (x: unknown) => new TextEncoder().encode(typeof x === "string" ? x : JSON.stringify(x));
const U = (n: number) => `3f0c2a4e-0000-4000-8000-00000000000${n}`;
const hoop = (n: number, name: string, data: Data = {}, more: Data = {}): Preset => ({ type: "hoop", id: U(n), rev: 1, name, data: { name, width: 200, height: 140, ...data }, ...more }) as Preset;
const variety = (n: number, name: string, data: Data): Preset => ({ type: "variety", id: U(n), rev: 1, name, data }) as Preset;
const file = (presets: unknown[], more: Data = {}): Data => ({ ...presetDoc([]), name: "Preset: prova", presets, ...more });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const fails = (fn: () => unknown): Error | null => {
  try {
    fn();
    return null;
  } catch (e) {
    return e as Error;
  }
};
const refused = async (p: Promise<unknown>): Promise<string> => p.then(() => "saved", (e) => (e instanceof PresetRefused ? e.reason : `? ${e}`));

// ---- written and read
const h1 = hoop(1, "Telaio stondato", { cornerRadius: 20.123456789 }, { names: { en: "Rounded hoop" } });
const v1 = variety(2, "Onde larghe", { type: "fill", carve: "waves", carveSize: 9 });
const doc = presetDoc([h1, v1]);
check(!!valid(JSON.parse(new TextDecoder().decode(docBytes(doc)))), `q.10 the file written is right for the standard ${ajv.errorsText(valid.errors)}`);
const back = readPresets("a.nsd", docBytes(doc));
check(back.writable && !back.problems.length && back.entries.length === 2 && back.entries.every((e) => e.usable), "q.10 written and read: two presets, nothing to say");
check(back.entries[0].preset.data.cornerRadius === 20.123457 && same(back.entries[1].preset, v1), "q.10 the same values (numbers with 6 decimals)");
check(nameIn(h1, "en") === "Rounded hoop" && nameIn(h1, "it") === "Telaio stondato" && nameIn(h1, "toString") === "Telaio stondato", "q.10 the name in each language");
check(String(doc.name).startsWith("Preset: "), "q.10 the name says it holds presets, for the programs that open it as an empty design");

// ---- what is not a preset file
const e1 = fails(() => readPresets("d.nsd", bytes({ version: 1, threads: [], objects: [], presets: [h1], nova: { schemaVersion: 1 } })));
check(e1 instanceof NotPresetsError && e1.content === "design", `q.11 a design with presets in it is a design: ${e1?.message}`);
const e2 = fails(() => readPresets("d.nsd", bytes({ content: "cose", nova: { schemaVersion: 99 } })));
check(e2 instanceof NotPresetsError && e2.message.includes("cose"), `q.11 an unknown content, before the version: ${e2?.message}`);
for (const [what, b] of [["not JSON", bytes("{")], ["not UTF-8", new Uint8Array([0xff, 0xfe, 0x7b])], ["a list", bytes([])], ["no presets", bytes(file([]))], ["presets not a list", bytes(file([], { presets: {} }))], ["empty", new Uint8Array()]] as const)
  check(fails(() => readPresets("x.nsd", b)) instanceof DamagedFileError, `q.11 ${what}: a damaged file`);
check(contentOf({}) === "design" && contentOf(doc) === "presets" && contentOf(null) === "design", "q.11 no content: a design");
check(presetFileNotice("a.nsd", doc) === "“a.nsd” contiene preset (telai, varietà), non un disegno. Il file non è stato toccato.", `q.11 ${presetFileNotice("a.nsd", doc)}`);

// ---- a wrong preset does not take the others with it
const mixed = readPresets("m.nsd", bytes(file([null, hoop(1, "A"), hoop(1, "Doppio"), hoop(3, "Rotto", { width: -1 }), { ...hoop(4, "Paillettes"), type: "com.example.sequins" }, { type: "hoop" }, hoop(5, "B")])));
check(same(mixed.entries.map((e) => [e.preset.name, e.usable]), [["A", true], ["Rotto", false], ["Paillettes", false], ["B", true]]) && mixed.problems.length === 3, `q.12 the good ones are read, the rest is said: ${mixed.problems.join(" · ")}`);
const newer = readPresets("n.nsd", bytes(file([hoop(1, "A")], { nova: { schemaVersion: 2 } })));
const drawn = readPresets("o.nsd", bytes(file([hoop(1, "A")], { objects: [{ id: "x" }] })));
check(newer.entries[0].usable && !newer.writable && drawn.entries[0].usable && !drawn.writable, "q.12 a newer version, or objects in it: read, never written over");
const credited = readPresets("c.nsd", bytes(file([hoop(1, "A"), hoop(2, "B", {}, { author: "Altri" })], { author: "Chi", year: 2026, license: { spdx: "CC0-1.0" } })));
check(credited.entries[0].preset.author === "Chi" && credited.entries[1].preset.author === "Altri" && credited.entries[1].preset.license?.spdx === "CC0-1.0", "q.12 the document's credits go to the presets without their own");

// ---- identity
const base = [{ ...hoop(9, "Base", { width: 100, height: 100 }), id: "app.novastitch.designer.hoop.base", names: { en: "Base one" } }];
const own = [hoop(1, "Mio")];
const kind = (p: Preset) => compare(p, base, own).kind;
check(contentKey(hoop(1, "A")) === contentKey(hoop(2, "B", { shape: "rect", cornerRadius: 0, kind: "flat" })), "q.13 a hoop's name and defaults do not count");
check(kind(hoop(1, "Mio")) === "same" && kind(hoop(1, "Mio", { width: 9 })) === "version", "q.13 the same id: the same, or another version");
check(kind(hoop(2, "Altro")) === "copy" && kind(hoop(2, " MIO ", { width: 9 })) === "name" && kind(hoop(2, "Nuovo", { width: 9 })) === "new", "q.13 another id: a copy, a name taken, new");
check(kind({ ...base[0], data: { ...base[0].data, width: 9 } }) === "base" && kind(base[0]) === "same" && kind(hoop(2, "base ONE", { width: 9 })) === "baseName", "q.13 a base preset is never replaced, nor its name taken, in any language");
check(!sameName(variety(1, "Lungo-corto", { type: "fill" }), variety(2, "Lungo-corto", { type: "satin" })) && !sameName(hoop(1, "A"), variety(2, "A", { type: "fill" })), "q.13 a name counts within its own list");
const ids = new Set(Array.from({ length: 1000 }, newId));
check(ids.size === 1000 && [...ids].every((x) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x)), "q.13 new ids are UUIDs, all different");
const c = copyOf(base[0], "Copia");
check(c.origin === base[0].id && c.id !== base[0].id && c.rev === 1 && !c.names && c.data.name === "Copia" && base[0].data.name === "Base", "q.13 a copy: new id and name, origin the first");

// ---- the folder
async function folder(): Promise<void> {
  const root = tempDir("nova-preset-");
  const dir = path.join(root, "preset");
  let broken: "" | "write" | "rename" = "";
  const store: PresetStore = {
    list: async () => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).map((e) => ({ name: e.name, isDirectory: e.isDirectory() })) : []),
    read: async (n) => new Uint8Array(readFileSync(path.join(dir, n))),
    write: async (n, b) => {
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, n), broken === "write" ? b.slice(0, 10) : b);
    },
    rename: async (a, b) => {
      if (broken === "rename") throw new Error("disk");
      renameSync(path.join(dir, a), path.join(dir, b));
    },
    remove: async (n) => rmSync(path.join(dir, n)),
  };
  const names = () => (existsSync(dir) ? readdirSync(dir).sort() : []);
  const disk = (n: string) => json(path.join(dir, n));

  const f = await openPresetFolder(store, () => base);
  check(!f.list().length && !existsSync(dir), "q.14 no folder: no presets, and reading makes none");
  let told = 0;
  const stop = f.subscribe(() => told++);
  const s1 = await f.save(hoop(1, "Mio: 1/2"));
  check(s1.rev === 1 && same(names(), ["Mio_ 1_2.nsd"]) && f.get(U(1))?.name === "Mio: 1/2" && told === 1, "q.14 a new preset: its own file, in the list");
  const s2 = await f.save({ ...s1, name: "Mio", data: { ...s1.data, name: "Mio", width: 210 } });
  check(s2.rev === 2 && f.get(U(1))?.data.width === 210 && names().length === 1 && disk("Mio_ 1_2.nsd").presets[0].rev === 2, "q.14 changed: the same file, the revision up");
  const before = told;
  check((await f.save({ ...s2 })).rev === 2 && told === before, "q.14 nothing changed: nothing written");
  check((await f.install(hoop(1, "Mio", { width: 220 }, { rev: 7 }))).rev === 7 && f.get(U(1))?.rev === 7, "q.14 put in from a file: its own revision");
  stop();
  check((await refused(f.save(hoop(2, "mio", { width: 5 })))) === "name" && (await refused(f.save(hoop(2, "BASE")))) === "baseName" && (await refused(f.save({ ...base[0], name: "Z" }))) === "base" && (await refused(f.save(hoop(2, "Z", { width: -1 })))) === "wrong", "q.14 refused: a name taken, a base name, a base preset, wrong values");
  check(names().length === 1, "q.14 what is refused writes nothing");

  // a failed write leaves everything as it was
  for (const how of ["write", "rename"] as const) {
    broken = how;
    const old = readFileSync(path.join(dir, "Mio_ 1_2.nsd"), "utf8");
    const r = await refused(f.save({ ...f.get(U(1))!, data: { ...f.get(U(1))!.data, width: 333 } }));
    broken = "";
    check(r.startsWith("?") && readFileSync(path.join(dir, "Mio_ 1_2.nsd"), "utf8") === old && f.get(U(1))?.data.width === 220 && names().length === 1, `q.15 a ${how} that fails: the old file, nothing left behind`);
  }

  // files put there by hand
  writeFileSync(path.join(dir, "aa-rotto.nsd"), "{ non è JSON");
  writeFileSync(path.join(dir, "note.txt"), "x");
  writeFileSync(path.join(dir, "disegno.nsd"), JSON.stringify({ version: 1, threads: [], objects: [] }));
  const pack = file([{ ...hoop(3, "Uno", { width: 50 }), futuro: [1] }, { ...hoop(4, "Paillettes"), type: "com.example.sequins" }, hoop(5, "Due", { width: 60 }), null], { author: "Chi", altro: { x: 1 } });
  writeFileSync(path.join(dir, "pacco.nsd"), JSON.stringify(pack));
  writeFileSync(path.join(dir, "vecchio.nsd"), JSON.stringify(file([hoop(6, "Con oggetti", { width: 70 })], { objects: [{}] })));
  await f.reload();
  check(same(f.list("hoop").map((p) => p.name), ["Mio", "Uno", "Due", "Con oggetti"]) && f.entries().length === 5 && f.problems().length === 4, `q.16 files put there by hand: read, and what is wrong is said: ${f.problems().join(" · ")}`);
  await f.save({ ...f.get(U(3))!, data: { ...f.get(U(3))!.data, width: 55 } });
  const p2 = disk("pacco.nsd");
  check(p2.presets[0].data.width === 55 && same(p2.presets[0].futuro, [1]) && same(p2.presets.slice(1), (pack.presets as unknown[]).slice(1)) && same(p2.altro, { x: 1 }) && p2.author === "Chi", "q.16 a change in a file of several: the others, and what is not known, stay");
  check((await refused(f.save({ ...f.get(U(6))!, description: "x" }))) === "readOnly" && (await refused(f.remove(U(6)))) === "readOnly", "q.16 a file only to read is not written nor deleted");
  check((await f.remove(U(3))) && disk("pacco.nsd").presets.length === 3 && !f.get(U(3)), "q.16 deleted from a file of several: the others stay");
  check((await f.remove(U(1))) && !names().includes("Mio_ 1_2.nsd") && !(await f.remove(U(1))), "q.16 the last of a file: the file goes; a second time, nothing");
  writeFileSync(path.join(dir, "pacco.nsd"), "rovinato");
  check((await refused(f.save({ ...f.get(U(5))!, description: "x" }))) === "gone" && readFileSync(path.join(dir, "pacco.nsd"), "utf8") === "rovinato", "q.16 a file spoiled meanwhile is not written over");

  // many at once, one after the other
  const many = await Promise.all(Array.from({ length: 30 }, (_, i) => f.save({ ...hoop(1, "Stesso?", { width: 300 + i }), id: newId(), name: `Tanti ${i % 2 ? "/" : ":"} ${i >> 1}` })).map((p) => p.catch((e) => e)));
  check(many.every((x) => !(x instanceof Error)) && f.list("hoop").filter((p) => p.name.startsWith("Tanti")).length === 30, "q.17 thirty saved at once: thirty files, those with the same file name too");
  const again = await openPresetFolder(store, () => base);
  check(again.list("hoop").filter((p) => p.name.startsWith("Tanti")).length === 30 && !names().some((n) => n.endsWith("tmp")), "q.17 opened again: all there, no temporary file left");
  check([["CON", "_CON"], ["con.x", "_con.x"], ["  .a. ", "a"], ["", "preset"], ["a\u0000/b", "a__b"], ["..", "preset"]].every(([a, b]) => fileNameOf(a) === b) && fileNameOf("x".repeat(200)).length === 80, "q.17 names no file system refuses");
}

folder().then(
  () => done("preset files"),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
