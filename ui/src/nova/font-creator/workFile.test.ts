// Module q (B55, B59, PR 4): the work file of a font, FONT/<name>/font-work.nsd.
// q.100 saved beside the Ink/Stitch files, valid by the standard's schema, never in the zip
// q.101 opened again: the letters as drawn (the runs between pieces, a hidden piece, where they stood over the outline),
//       without the protections of ltr.svg; states, outlines, points by hand, right-to-left letters, copyright
// q.102 opened and saved again: the same files, byte for byte; a change: one revision more, the same id
// q.103 the folder's files changed outside: those are read, it is said, and the work of before is kept
// q.104 a save cut off half way, at any file: the font opens as it was before or as it is now, whole
// q.105 a damaged work file: the folder's files, it is said, and the file is kept
//       of a newer version (of the program or of the standard): the same, and said; not a byte of it is lost
// q.106 the lettering reads it: what it sews is the same as from ltr.svg, and does not depend on ltr.svg
// q.107 a font without it opens as before; its folder copied elsewhere takes it along
// q.109 no file is ever written with a dot in front (the app may not, on Linux and Mac); what a save cut off leaves goes
//       at the next save, and is not copied with the font
// q.108 opened as a design: refused, saying that it holds a font

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { getLanguage, setLanguage } from "../core/i18n";
import { readZip } from "../../lib/zip";
import type { DesignObject } from "../../types";
import { readProject } from "../format/read";
import { memStore, run, satin, wasmEngine, wireAppEngine } from "./fontkit";
import { copyFontFolder, fontZip, openFont, saveFont, type FontStore } from "./folder";
import { emptyGlyph, newFont, type FontProject, type GlyphEntry } from "./model";
import { loadUserFont } from "./source";
import { WORK_FILE } from "./workFile";

const dec = new TextDecoder();
const DIR = "FONT/Lavoro";
const WORK = `${DIR}/${WORK_FILE}`;
type Store = ReturnType<typeof memStore>;
const json = (s: Store) => JSON.parse(dec.decode(s.files.get(WORK)));
const snapshot = (s: Store) => new Map([...s.files].map(([k, v]) => [k, dec.decode(v)]));
const near = (a: unknown, b: unknown): boolean =>
  typeof a === "number" && typeof b === "number"
    ? Math.abs(a - b) < 2e-6
    : a && b && typeof a === "object" && typeof b === "object"
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => near((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
      : a === b;

// L: a stem, the run under the foot, the foot, a hidden line; drawn 3 mm to the right of where it is saved
const L: DesignObject[] = [
  { ...satin("stem", 4, -15, 4, 0, 2), start: [4, -15] },
  run("under", [[4, -0.5], [9, -0.5]]),
  satin("foot", 10, -0.8, 4, -0.8, 1.6),
  { ...run("mark", [[5, -9], [6, -9]]), visible: false },
];
const I: DesignObject[] = [satin("i", 1.2, 0, 1.2, -15, 2.2)];
const entry = (objects: DesignObject[], more: Partial<GlyphEntry> = {}): GlyphEntry => ({ ...emptyGlyph(), status: "doing", objects, ...more });
function font(): FontProject {
  const f = newFont();
  f.info = { ...f.info, name: "Lavoro", description: "Di prova", font_license: "OFL", original_font: "Antico", campo_loro: "resta", kerning_pairs: { "L I": 3 } };
  f.copyright = ["Copyright 1920 Antico"];
  f.rtl = true;
  f.glyphs = { L: entry(L, { reference: ["M 3 0 H 11 V -15 H 3 Z"], edited: ["density"], free: ["end"] }), I: entry(I, { status: "done", rtlObjects: [satin("ir", 1.2, -15, 1.2, 0, 2.2)] }), Q: entry([], { reference: ["M 0 0 H 9 V -9 Z"], status: "todo" }) };
  return f;
}

(async () => {
  setLanguage("it");
  await wireAppEngine();
  const store = memStore();
  const f = font();
  const r = await saveFont(f, store, wasmEngine);

  // --- q.100
  check(r.ok && store.files.has(WORK) && ["font.json", "ltr.svg", "rtl.svg", "preview.png", "LICENSE"].every((n) => store.files.has(`${DIR}/${n}`)), "q.100 the work file is beside the Ink/Stitch files");
  const schemaOf = (n: string) => JSON.parse(readFileSync(path.resolve(process.cwd(), "..", "schema", n), "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addSchema(schemaOf("core.schema.json"));
  const valid = ajv.compile(schemaOf("nsd.schema.json"));
  const doc = json(store);
  check(valid(doc) as boolean, `q.100 valid by the standard's schema ${JSON.stringify(valid.errors?.slice(0, 3) ?? "")}`);
  const letter = doc.font.glyphs.find((g: { name: string }) => g.name === "L");
  check(letter.objects.map((o: DesignObject) => o.id).join() === "stem,foot,mark", `q.100 the letter's objects are its pieces, without the run between them (${letter.objects.map((o: DesignObject) => o.id)})`);
  check(letter.start?.object === "stem" && !letter.end, "q.100 the start by hand is a letter point; an end left to the program is not written");
  const zip = await fontZip(f, wasmEngine);
  const inZip = zip.ok ? (await readZip(zip.bytes)).map((x: { name: string }) => x.name) : [];
  check(inZip.length === 5 && !inZip.some((n: string) => n.endsWith(".nsd")), `q.100 not in the zip (${inZip.join(", ")})`);

  // --- q.101
  const { font: back, notice } = await openFont(store, DIR, wasmEngine);
  check(notice === null, "q.101 opened without a notice");
  check(near(back.glyphs.L.objects, L), "q.101 the letter as drawn: its run, its hidden piece, its place, no protections");
  check(near(back.glyphs.I.rtlObjects, f.glyphs.I.rtlObjects) && back.rtl, "q.101 the right-to-left letter");
  const kept = (g: GlyphEntry) => JSON.stringify([g.status, g.reference, g.edited, g.free ?? null, g.margins]);
  check(["L", "I", "Q"].every((c) => c === "Q" || kept(back.glyphs[c]) === kept(f.glyphs[c])) && back.glyphs.Q?.reference.length === 1, "q.101 states, outlines, what was retouched, the point left to the program");
  check(back.info.campo_loro === "resta" && back.info.name === "Lavoro" && back.copyright?.join() === "Copyright 1920 Antico" && near(back.threads, f.threads), "q.101 Ink/Stitch's fields, the copyright, the threads");

  // --- q.102
  const first = snapshot(store);
  await saveFont(back, store, wasmEngine);
  const second = snapshot(store);
  const differ = [...first.keys()].filter((k) => first.get(k) !== second.get(k));
  check(differ.length === 0 && first.size === second.size, `q.102 opened and saved again: the same files (${differ})`);
  const more = { ...back, glyphs: { ...back.glyphs, I: { ...back.glyphs.I, objects: [satin("i", 1.2, 0, 1.2, -14, 2.2)] } } };
  await saveFont(more, store, wasmEngine);
  check(json(store).font.id === doc.font.id && json(store).font.rev === doc.font.rev + 1, "q.102 a letter changed: the same id, one revision more");
  check(dec.decode(store.files.get(WORK)) !== first.get(WORK) && [...store.files.keys()].every((k) => !k.includes("tmp") && !k.includes("old")), "q.102 no other file left behind");

  // --- q.103
  for (const name of ["ltr.svg", "font.json", "rtl.svg"]) {
    const s = memStore();
    await saveFont(f, s, wasmEngine);
    const work = dec.decode(s.files.get(WORK));
    await s.write(`${DIR}/${name}`, new TextEncoder().encode(`${dec.decode(s.files.get(`${DIR}/${name}`))}\n`));
    const o = await openFont(s, DIR, wasmEngine);
    check(!!o.notice && o.font.glyphs.L.objects.length > 0 && o.font.glyphs.L.objects.every((x) => (x as { minJump?: number }).minJump === 3), `q.103 ${name} changed outside: the folder's letters are read, and it is said`);
    await saveFont(o.font, s, wasmEngine);
    check(dec.decode(s.files.get(`${DIR}/font-work.old.nsd`)) === work && (await openFont(s, DIR, wasmEngine)).notice === null, `q.103 …saved: the work of before is kept, the new one is good (${name})`);
  }
  setLanguage("en");
  check(getLanguage() === "en" && !!(await import("../core/i18n")).t("k.work.changed").match(/work/), "q.103 the notice in English too");
  setLanguage("it");

  // --- q.104: the disk stops at each write (the file half written) or at each rename, one after the other
  const same = (a: FontProject, b: FontProject) => near(a.glyphs.L.objects, b.glyphs.L.objects) && near(a.glyphs.I.objects, b.glyphs.I.objects);
  let steps = 0;
  const seen = { before: 0, now: 0, wrong: [] as number[] };
  for (let stop = 0; ; stop++) {
    const s = memStore();
    await saveFont(f, s, wasmEngine);
    let left = stop;
    const fail = () => {
      if (left-- > 0) return false;
      return true;
    };
    const cut: FontStore = {
      ...s,
      write: async (p, b) => {
        if (fail()) {
          s.files.set(p, b.slice(0, b.length >> 1));
          throw new Error("cut off");
        }
        await s.write(p, b);
      },
      rename: async (a, b) => {
        if (fail()) throw new Error("cut off");
        await s.rename(a, b);
      },
      // nothing works any more once it is cut off
      remove: async (p) => { if (left >= 0) await s.remove(p); },
    };
    const done = await saveFont(more, cut, wasmEngine).then(() => true, () => false);
    if (done) break;
    steps++;
    const o = await openFont(s, DIR, wasmEngine).catch(() => null);
    if (o && o.notice === null && same(o.font, more)) seen.now++;
    else if (o && o.notice === null && same(o.font, f)) seen.before++;
    else seen.wrong.push(stop);
  }
  check(steps === 12 && seen.before === 2 && seen.now === 10 && !seen.wrong.length, `q.104 cut off at each of ${steps} steps: the font as before (${seen.before}) or as now (${seen.now}), whole; wrong: ${seen.wrong}`);
  const s4 = memStore();
  await saveFont(f, s4, wasmEngine);
  s4.files.set(`${DIR}/font.json`, new TextEncoder().encode("{"));
  const o4 = await openFont(s4, DIR, wasmEngine);
  check(!!o4.notice && same(o4.font, f), "q.104 the folder's files unreadable: the work is open, and it is said");

  // --- q.105
  const s5 = memStore();
  await saveFont(f, s5, wasmEngine);
  s5.files.set(WORK, new TextEncoder().encode('{"content": "font", "font": {'));
  const o5 = await openFont(s5, DIR, wasmEngine);
  check(!!o5.notice && o5.font.glyphs.L.objects.length > 0, "q.105 a damaged work file: the folder's letters, and it is said");
  await saveFont(o5.font, s5, wasmEngine);
  check(s5.files.has(`${DIR}/font-work.old.nsd`) && (await openFont(s5, DIR, wasmEngine)).notice === null, "q.105 …and it is kept at the next save");

  for (const [what, change] of [
    ["the standard", (d: Record<string, unknown>) => (d.version = 9)],
    ["the program", (d: Record<string, unknown>) => ((d.nova as Record<string, unknown>).schemaVersion = 999)],
    ["the program, with letters written another way", (d: Record<string, unknown>) => { (d.nova as Record<string, unknown>).schemaVersion = 999; (d.font as Record<string, unknown>).glyphs = {}; }],
  ] as const) {
    const s = memStore();
    await saveFont(f, s, wasmEngine);
    const d = json(s);
    change(d);
    d.font.newField = "stays";
    const newer = JSON.stringify(d);
    s.files.set(WORK, new TextEncoder().encode(newer));
    const o = await openFont(s, DIR, wasmEngine);
    check(!!o.notice?.includes("più nuova") && o.font.glyphs.L.objects.length > 0, `q.105 a newer version of ${what}: the folder's letters, and it is said`);
    await saveFont(o.font, s, wasmEngine);
    check(dec.decode(s.files.get(`${DIR}/font-work.old.nsd`)) === newer && (await openFont(s, DIR, wasmEngine)).notice === null, `q.105 …kept as it was at the next save (${what})`);
  }

  // --- q.106
  const s6 = memStore();
  await saveFont(f, s6, wasmEngine);
  const fromWork = JSON.stringify(await loadUserFont(s6, "Lavoro"));
  const bare = memStore();
  for (const [k, v] of s6.files) if (k !== WORK) await bare.write(k, v);
  check(fromWork === JSON.stringify(await loadUserFont(bare, "Lavoro")), "q.106 the lettering gets the same font from the work file as from ltr.svg");
  // another ltr.svg the font was saved with (the one for Ink/Stitch, with other letters): the lettering does not change
  const other = new TextEncoder().encode(dec.decode(s6.files.get(`${DIR}/ltr.svg`)).replace("GlyphLayer-L", "GlyphLayer-X"));
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", other.slice().buffer))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const w6 = json(s6);
  w6.font["app.novastitch.designer.fontCreator"].saved["ltr.svg"] = [`sha256:${hash}`];
  await s6.write(WORK, new TextEncoder().encode(JSON.stringify(w6)));
  await s6.write(`${DIR}/ltr.svg`, other);
  check(fromWork === JSON.stringify(await loadUserFont(s6, "Lavoro")), "q.106 …and does not depend on what ltr.svg holds");

  // --- q.107
  const old = await openFont(bare, DIR, wasmEngine);
  check(old.notice === null && old.font.glyphs.L.objects.length > 0, "q.107 a font without a work file opens as before, with no notice");
  const s7 = memStore();
  const src = [...store.files].map(([k, v]) => ({ path: k.slice(DIR.length + 1), bytes: async () => v }));
  await copyFontFolder(s7, { name: "Lavoro", files: src }, "Copia");
  check(s7.files.has(`FONT/Copia/${WORK_FILE}`) && near((await openFont(s7, "FONT/Copia", wasmEngine)).font.glyphs.L.objects, L), "q.107 the folder copied from elsewhere takes its work file along");
  const empty = memStore();
  await saveFont({ ...f, glyphs: { Q: f.glyphs.Q } }, empty, wasmEngine);
  check(!empty.files.has(WORK) && (await openFont(empty, DIR, wasmEngine)).font.glyphs.Q.reference.length === 1, "q.107 no letter drawn yet: no work file, the outlines are in font.json");

  // --- q.109
  const names = new Set<string>();
  const s9 = memStore();
  const spy: FontStore = { ...s9, write: async (p, b) => { names.add(p.split("/").pop()!); await s9.write(p, b); } };
  await saveFont(f, spy, wasmEngine);
  check(names.size === 6 && [...names].every((n) => !n.startsWith(".") && n.endsWith("tmp")), `q.109 every file is written beside, with no dot in front (${[...names]})`);
  const waste = ["font.json.tmp", "rtl.svg.tmp", `${WORK_FILE}.abc.nsd-tmp`];
  for (const n of waste) s9.files.set(`${DIR}/${n}`, new Uint8Array([1]));
  s9.files.set(`${DIR}/mine.tmp`, new Uint8Array([1]));
  s9.files.set(`${DIR}/.DS_Store`, new Uint8Array([1]));
  const copied = memStore();
  const res = await copyFontFolder(copied, { name: "Lavoro", files: [...s9.files].map(([k, v]) => ({ path: k.slice(DIR.length + 1), bytes: async () => v })) });
  check(res.ok && copied.files.has(`${DIR}/${WORK_FILE}`) && copied.files.has(`${DIR}/mine.tmp`) && [...waste, ".DS_Store"].every((n) => !copied.files.has(`${DIR}/${n}`)), "q.109 the font is copied without what a save cut off left, nor hidden files");
  await saveFont({ ...f, rtl: false, glyphs: { L: f.glyphs.L } }, s9, wasmEngine);
  check(waste.every((n) => !s9.files.has(`${DIR}/${n}`)) && s9.files.has(`${DIR}/mine.tmp`), "q.109 the next save takes it away, and nothing of others");

  // --- q.108
  const err = (() => { try { readProject(WORK_FILE, store.files.get(WORK)!); return ""; } catch (e) { return (e as Error).message; } })();
  check(err.includes("contiene un font"), `q.108 opened as a design: ${err}`);

  done("the font's work file (PR 4)");
})();
