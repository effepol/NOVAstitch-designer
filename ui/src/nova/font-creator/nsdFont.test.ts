// Module q (B55, B71, B76, PR 6): a font in one file (.nsd).
//   q.130 the file: valid by the standard's schema, clean letters with their recipes, no outlines, no work, the same bytes
//         every time; a letter without a recipe keeps its runs
//   q.131 read back: the lettering has the same columns in the same places as from the font's folder; right to left too
//   q.132 a recipe that is not the letter's, or can't be read, is ignored; a damaged or newer file is said, never a crash
//   q.201 a recipe that divides a column is read with its stretches; with a wrong one the letter has no recipe (B112)
//   q.133 a word the recipes cut more often than the font of today is sewn as today, and only that word; «Ottimizza»
//         starts from the same clean letters
//   q.134 installed: new, the same, another version, the same name, a font of one's own; nothing without a choice; the
//         letterings made with a replaced font still find it
//   q.135 the window's words and buttons; presets and designs dropped with it go their way
//   q.136 a start set by hand is kept on the font's piece by its id, and by its number where the font has not that id
//   q.137 «Esporta font .nsd»: saved first, Stop, and the file as fontFile makes it
//   q.161 the licence whole goes with the file, and is written beside the installed font, byte for byte (B94)
//   q.162 the author: as written by the person, never filled in; shown by the window

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Ajv2020 from "ajv/dist/2020";
import { loadFont, importedFonts, type EmbroideryFont } from "../../lib/fonts";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { emptyDoc, useStore } from "../../store";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { setLanguage } from "../core/i18n";
import { takeOtherFiles } from "../core/project";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { docBytes, presetDoc } from "../preset-files/write";
import { memStore, run, satin, wasmEngine, wireAppEngine } from "./fontkit";
import { fontZip, saveFont } from "./folder";
import { baseLetters, lettersOf, setManual, withoutTravel, type LetteringNova } from "./lettering";
import { emptyGlyph, newFont, novaBlock, readNovaBlock, type FontProject, type GlyphEntry } from "./model";
import { fontFile, isFontFile, letteringFont, licenceOf, readFontFile } from "./nsdFont";
import { beside, forgetFontFiles, installedFonts, installFont, registerFontFiles, type Beside, type How } from "./nsdStore";
import { NsdInstallWindow, registerFontTaker, setAskFont } from "./NsdInstall";
import { fontRecipes } from "./recipe/fontRecipes";
import { recipeInput } from "./recipe/input";
import { better, forgetMeasures, measuredPass } from "./recipe/measured";
import { withoutRecipe } from "./recipe/without";
import { exportNsd, savedLicence, session, setFontStore, setRecipeRunner, startFont } from "./session";
import { registerUserFonts } from "./source";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const dec = new TextDecoder();
const enc = new TextEncoder();
const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";

// sewn in one go by the font, with its runs. L: a stem, the run under the foot, the foot. H: a post, the bar, the other post
const L: DesignObject[] = [satin("stem", 4, -15, 4, 0, 2), run("under", [[4, -0.3], [9, -0.3]]), satin("foot", 9, -0.8, 4, -0.8, 1.6)];
const H: DesignObject[] = [satin("l", 1, 0, 1, -15, 2), run("up", [[1, -15], [1, -7.5]]), satin("b", 1, -7.5, 9, -7.5, 1.6), run("on", [[9, -7.5], [9, 0]]), satin("r", 9, 0, 9, -15, 2)];
const entry = (objects: DesignObject[], more: Partial<GlyphEntry> = {}): GlyphEntry => ({ ...emptyGlyph(), status: "doing", objects, ...more });
function font(name = "Prova"): FontProject {
  const f = newFont();
  f.info = { ...f.info, name, font_license: "OFL", kerning_pairs: { "L I": 3, "L Z": 2 }, campo_loro: "resta" };
  f.rtl = true;
  f.glyphs = { L: entry(L, { reference: ["M 3 0 H 11 V -15 H 3 Z"] }), H: entry([{ ...H[0], start: [1, 0] } as DesignObject, ...H.slice(1)]), I: entry([satin("i", 1.2, 0, 1.2, -15, 2.2)], { rtlObjects: [satin("ir", 1.2, -15, 1.2, 0, 2.2)] }) };
  return f;
}

const spec = (content: string, key: string, more: object = {}): TextSpec => ({ ...DEFAULT_TEXT, group: "g", content, font: key, size: 15, anchor: [3, 7], thread: "t1", borderThread: "t1", ...more }) as TextSpec;
type Planner = (doc: StitchDocument) => Promise<PlanData>;
const plan = (points: [number, number, number, number][]): PlanData => ({ coords: new Float32Array(points.flatMap((p) => [p[0], p[1]])), flags: new Uint8Array(points.map((p) => p[2])), objects: new Uint32Array(points.map((p) => p[3])), threads: [], stats: { stitches: points.length }, basting: null, links: [] }) as unknown as PlanData;
const quiet: Planner = async () => plan([]);
async function lay(f: EmbroideryFont, content: string, more: object = {}, planner: Planner = quiet): Promise<DesignObject[]> {
  const s = spec(content, f.key, more);
  const places = new Map<number, LetterPlace>();
  const laid = await layoutText(s, f, places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const letters = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  forgetMeasures();
  return measuredPass(s, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters } as never, planner);
}
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects });
const columns = (objs: DesignObject[]) => objs.filter((o) => o.stitch.type === "satin").map((o) => o.paths.flatMap((sp) => sp.nodes.flatMap((n) => n.p.map((v) => Math.round(v * 1e4) / 1e4 + 0))).join()).sort();
const ofLetter = (objs: DesignObject[], n: number) => objs.filter((o) => o.text?.letter === n);

(async () => {
  setLanguage("it");
  await wireAppEngine();
  const f = font();
  const recipes = await fontRecipes(recipeInput(f), optimizerEngine());
  same("q.130 recipes for the letters of more pieces", [Object.keys(recipes.steps), Object.keys(recipes.others)].map((x) => x.sort().join("")), ["IL", "H"]);

  // --- q.130
  const all = { ...recipes.others, ...recipes.steps };
  const file = await fontFile(f, ID, 4, all);
  const text = dec.decode(file.bytes);
  const doc = JSON.parse(text);
  const schemaOf = (n: string) => JSON.parse(readFileSync(path.resolve(process.cwd(), "..", "schema", n), "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  ajv.addSchema(schemaOf("core.schema.json"));
  const valid = ajv.compile(schemaOf("nsd.schema.json"));
  check(valid(doc) as boolean, `q.130 valid by the standard's schema ${JSON.stringify(valid.errors?.slice(0, 3) ?? "")}`);
  const g = (n: string) => doc.font.glyphs.find((x: { name: string }) => x.name === n);
  same("q.130 clean letters", [g("L"), g("H")].map((x) => x.objects.map((o: DesignObject) => o.id).join()), ["stem,foot", "l,b,r"]);
  check(["L", "H"].every((n) => /^sha256:/.test(g(n).route.for) && g(n).route.steps.length === g(n).objects.length), "q.130 with their recipes");
  same("q.130 today's runs beside the letters that have them", ["L", "H", "I"].map((n) => (g(n).ext?.["app.novastitch.designer.letter"].today ?? []).filter((x: object) => "run" in x).length), [1, 2, 0]);
  same("q.130 the start by hand", [g("H").start, g("H").objects[0].start], [{ object: "l", t: 0 }, undefined]);
  check(!text.includes("reference") && !text.includes("M 3 0 H 11") && !text.includes("fontCreator") && !text.includes("forceLock"), "q.130 no outlines, no work, no forced lock");
  same("q.130 kerning in mm, of letters the font has; Ink/Stitch's other fields", [doc.font.kerning.length, Math.round(doc.font.kerning[0].value * 1000), doc.font.ext["org.inkstitch"]], [1, 794, { campo_loro: "resta" }]);
  same("q.130 the same bytes again", dec.decode((await fontFile(font(), ID, 4, all)).bytes) === text, true);
  const bare = JSON.parse(dec.decode((await fontFile(f, ID, 4, {})).bytes));
  same("q.130 a letter without a recipe keeps its runs", [bare.font.glyphs.find((x: { name: string }) => x.name === "H").objects.length, valid(bare)], [5, true]);

  // --- q.131
  const store = memStore();
  setFontStore(() => store);
  await saveFont(f, store, wasmEngine);
  const offs = [registerUserFonts(() => store), registerFontFiles(() => store)];
  const folder = (await loadFont("user:Prova")) as EmbroideryFont;
  const read = letteringFont(readFontFile(file.bytes), ID);
  for (const [what, more] of [["", {}], [" on an arc", { arc: 60 }], [" smaller", { size: 11 }], [" on two lines, back and forth", { backAndForth: true, content: "LI\nHI" }]] as const) {
    const [a, b] = [await lay(folder, "LIH HL", more), await lay(read, "LIH HL", more)];
    const [x, y] = [columns(a), columns(b)];
    const off = x.length === y.length ? Math.max(...x.map((s, i) => Math.max(...s.split(",").map((v, k) => Math.abs(+v - +y[i].split(",")[k]))))) : NaN;
    // a folder's letters are written in px with three decimals or fewer
    check(off < 0.005, `q.131 the same columns, in the same places${what} (${off.toFixed(5)} mm)`);
  }
  check(ofLetter(await lay(read, "L"), 1).every((o) => o.stitch.type !== "satin" || o.nova?.letterPiece), "q.131 sewn by the recipe");

  // --- q.132
  const change = (fn: (d: typeof doc) => void) => {
    const d = structuredClone(doc);
    fn(d);
    return enc.encode(JSON.stringify(d));
  };
  const routed = async (bytes: Uint8Array) => !!(await letteringFont(readFontFile(bytes), ID).glyph("H"))!.route;
  same("q.132 the recipe counts", await routed(file.bytes), true);
  for (const [what, fn] of [
    ["a point moved by a millionth", (d: typeof doc) => (d.font.glyphs[0].objects[0].paths[0].nodes[0].p[0] += 0.000001, d.font.glyphs.forEach((x: { objects: DesignObject[] }) => ((x.objects[0].paths[0].nodes[0].p as Vec2)[0] += 0.000001)))],
    ["the start by hand taken away", (d: typeof doc) => d.font.glyphs.forEach((x: { start?: unknown }) => delete x.start)],
    ["steps that are not points", (d: typeof doc) => d.font.glyphs.forEach((x: { route?: { steps: { start: unknown }[] } }) => x.route && (x.route.steps[0].start = "no"))],
  ] as const) same(`q.132 ${what}: no recipe, and the letter is there`, [await routed(change(fn)), columns(await lay(letteringFont(readFontFile(change(fn)), ID), "H")).length], [false, 3]);
  // --- q.201: the first piece of the H in two, one stretch after the other
  type Steps = { object: string; start: Vec2; end: Vec2; span?: { from: Vec2; to: Vec2 } }[];
  const divide = (joint: (m: Vec2) => Vec2) =>
    change((d) => {
      const g = d.font.glyphs.find((x: { name: string }) => x.name === "H");
      const [one, ...rest] = g.route.steps as Steps;
      const m: Vec2 = [(one.start[0] + one.end[0]) / 2, (one.start[1] + one.end[1]) / 2];
      g.route.steps = [{ ...one, end: m, span: { from: one.start, to: m } }, { object: one.object, start: m, end: one.end, span: { from: joint(m), to: one.end } }, ...rest];
    });
  const spans = async (bytes: Uint8Array) => (await letteringFont(readFontFile(bytes), ID).glyph("H"))!.route?.map((s) => !!s.span);
  same("q.201 the stretches are read", await spans(divide((m) => m)), [true, true, false, false]);
  same("q.201 with a hole at the joint: no recipe", (await spans(divide(([x, y]) => [x, y + 1]))) ?? null, null);
  const why = (bytes: Uint8Array) => { try { readFontFile(bytes); return "read"; } catch (e) { return (e as Error).message; } };
  same("q.132 newer versions", [why(change((d) => (d.version = 2))), why(change((d) => (d.nova.schemaVersion = 99)))], ["newer", "newer"]);
  same("q.132 damaged ones, saying where", [
    why(file.bytes.slice(0, 3000)),
    why(change((d) => delete d.font.id)),
    why(change((d) => (d.font.glyphs = []))),
    why(change((d) => (d.font.glyphs[1].objects[0].paths = "x"))),
    why(change((d) => (d.font.glyphs[1].objects[0].stitch.type = "laser"))),
    why(change((d) => (d.font.glyphs[1].name = d.font.glyphs[0].name))),
  ], ["damaged", "damaged: id", "damaged: glyphs", `damaged: glyphs ${doc.font.glyphs[1].name}`, `damaged: glyphs ${doc.font.glyphs[1].name}`, `damaged: glyphs ${doc.font.glyphs[0].name}`]);
  const poor = letteringFont(readFontFile(change((d) => { for (const k of ["minScale", "maxScale", "lineHeight", "space", "kerning", "reversible", "guides", "reverseGlyphs", "ext"]) delete d.font[k]; })), ID);
  check(poor.leading > poor.size && poor.space > 0 && poor.minScale === 1 && poor.reversible && columns(await lay(poor, "L I\nH")).length === 6, "q.132 only what the standard asks for: it sews");

  // --- q.133: an engine that cuts every word but the ones sewn as the font does today
  const under = (d: StitchDocument) => d.objects.some((o) => o.stitch.type === "running" && o.paths[0].nodes.length === 2 && Math.abs(o.paths[0].nodes[1].p[0] - o.paths[0].nodes[0].p[0]) > 4.9 && o.link !== "join");
  const cutsRecipes: Planner = async (d) => (under(d) ? plan([[0, 0, 0, 0], [1, 0, 0, 0]]) : plan([[0, 0, 0, 0], [0, 0, FLAG.TRIM, 0], [1, 0, 0, 0]]));
  const back = await lay(read, "LI II", {}, cutsRecipes);
  const wasToday = await lay(folder, "LI II");
  const shape = (objs: DesignObject[]) => objs.map((o) => `${o.stitch.type} ${(o.start ?? []).map((v) => v.toFixed(2))} ${(o.end ?? []).map((v) => v.toFixed(2))} ${o.trimAfter} ${o.link ?? ""}`);
  same("q.133 that word is sewn as today", shape([...ofLetter(back, 1), ...ofLetter(back, 2)]), shape([...ofLetter(wasToday, 1), ...ofLetter(wasToday, 2)]));
  check(ofLetter(back, 3).some((o) => o.nova?.letterPiece), "q.133 the other word keeps its recipes");
  const noRecipe = letteringFont(readFontFile(change((d) => d.font.glyphs.forEach((x: { route?: unknown; ext?: unknown }) => { delete x.route; delete x.ext; }))), ID);
  for (const more of [{}, { arc: 60 }, { nova: { link: "join" } }]) {
    const [a, b] = [withoutRecipe(docOf(await lay(read, "LI H", more, cutsRecipes))).objects, await lay(noRecipe, "LI H", more)];
    // but for the underlay: a column that had the font's lines under it keeps its own, whatever is sewn next (rev 2985)
    const top = ({ centerWalk: _w, contourUnderlay: _c, contourInset: _i, ...stitch }: Record<string, unknown>) => stitch;
    const plainOf = (objs: DesignObject[]) => objs.map((o) => JSON.stringify([o.id, o.trimAfter, o.link, o.nova, top({ ...o.stitch }), o.paths.map((sp) => sp.nodes.map((n) => n.p.map((v) => Math.round(v * 1e5) / 1e5 + 0))), o.start?.map((v) => Math.round(v * 1e5) / 1e5 + 0)]));
    same(`q.133 «Ottimizza» starts from the clean letters ${JSON.stringify(more)}`, plainOf(a), plainOf(b));
  }
  same("q.133 as many cuts as today: the recipe stays", (await lay(read, "L", {}, async () => plan([[0, 0, 0, 0], [1, 0, 0, 0]]))).filter((o) => o.nova?.letterPiece).length, 2);
  same("q.133 a start moved by hand in the lettering: not as today", ofLetter(await lay(read, "LI", { nova: { manual: { "1": { char: "L", start: { piece: 1, t: 1 } } } } }, cutsRecipes), 1).filter((o) => /-ltr9\d\d$/.test(o.id)).length, 0);
  const m = (trims: number, jumps: number, sight: number, pieces = 0, fillPieces = 0) => ({ far: 0, trims, jumps, sight, pieces, fillPieces });
  same("q.133 as today for a trim less, or for less thread in sight with as many trims and no jump more", [better(m(1, 0, 9), m(2, 0, 0)), better(m(1, 0, 1), m(1, 0, 1.5)), better(m(1, 0, 1), m(1, 0, 1)), better(m(1, 1, 1), m(1, 0, 1.5)), better(m(2, 0, 0), m(1, 0, 3))], [true, true, false, false, false]);
  same("q.133 …but not with a piece more over the sewing, or over another colour's fill", [better(m(1, 0, 1, 2), m(1, 0, 4)), better(m(1, 0, 1, 0, 2), m(1, 0, 4)), better(m(1, 0, 1, 2), m(1, 0, 4, 2)), better(m(1, 0, 9, 2), m(2, 0, 0))], [false, false, true, true]);
  check(withoutTravel(L).length === 2, "q.133 the run is the font's own");

  // --- q.134
  same("q.134 not installed yet: one's own font only", (await importedFonts()).filter((x) => x.name === "Prova").map((x) => x.key), ["user:Prova"]);
  const other = memStore();
  forgetFontFiles();
  const put = async (s: typeof other, bytes: Uint8Array, how: How) => { const x = readFontFile(bytes); const b = await beside(s, x); return [b.kind, await installFont(s, x, b, how, bytes)]; };
  same("q.134 new", await put(other, file.bytes, "add"), ["new", "Prova"]);
  same("q.134 …as it was, byte for byte, nothing else", [[...other.files.keys()], dec.decode(other.files.get("FONT/Prova.nsd")) === text], [["FONT/Prova.nsd"], true]);
  same("q.134 the same again", (await beside(other, readFontFile(file.bytes))).kind, "same");
  const v5 = change((d) => { d.font.rev = 5; d.font.glyphs[0].advance += 1; });
  same("q.134 another version, kept both", await put(other, v5, "both"), ["version", "Prova (2)"]);
  let there = await installedFonts(other);
  check(there.length === 2 && there[0].font.font.id !== there[1].font.font.id && there.some((x) => x.font.font.id === ID && x.font.font.rev === 4), "q.134 …each with its id, the first not touched");
  same("q.134 the version in the place of the old", [await put(other, v5, "replace"), (await installedFonts(other)).map((x) => `${x.font.font.name} ${x.font.font.rev}`).sort()], [["version", "Prova"], ["Prova (2) 5", "Prova 5"]]);
  const foreign = change((d) => { d.font.id = "org.example.prova"; d.font.name = "PROVA"; d.font.unknown = { kept: 1 }; });
  same("q.134 another font with that name, in its place", await put(other, foreign, "replace"), ["name", "PROVA"]);
  there = await installedFonts(other);
  check(there.length === 2 && there.some((x) => x.font.font.id === ID && x.font.font.name === "PROVA" && !!x.font.font.unknown), "q.134 …the letterings find it by the old one's id; what is not known stays");
  const mine = memStore();
  await saveFont(f, mine, wasmEngine);
  const before = new Map(mine.files);
  forgetFontFiles();
  same("q.134 one's own font of that name", await put(mine, file.bytes, "both"), ["own", "Prova (2)"]);
  check([...before].every(([k, v]) => mine.files.get(k) === v) && mine.files.size === before.size + 1 && [...mine.files.keys()].every((k) => !k.includes("tmp")), "q.134 …its folder is not touched");
  same("q.134 opened again: it is the same, though its name here is another", (await beside(mine, readFontFile(file.bytes))).kind, "same");
  same("q.134 its next version, in its place: still not two fonts with one name", [await put(mine, v5, "replace"), (await installedFonts(mine)).map((x) => `${x.file} ${x.font.font.name} ${x.font.font.rev}`)], [["version", "Prova (2)"], ["Prova (2).nsd Prova (2) 5"]]);
  mine.files.set("FONT/rotto.nsd", enc.encode('{"content": "font"'));
  forgetFontFiles();
  same("q.134 a damaged file in FONT is not offered, the others are", (await installedFonts(mine)).map((x) => x.file), ["Prova (2).nsd"]);

  // in the lettering's list, and in a design by the font's id
  forgetFontFiles();
  await store.write("FONT/Prova.nsd", file.bytes);
  same("q.134 in the font window, by its id", (await importedFonts()).filter((x) => x.name === "Prova").map((x) => x.key).sort(), [ID, "user:Prova"].sort());
  const byId = (await loadFont(ID)) as EmbroideryFont;
  same("q.134 a lettering names it by its id", [byId.key, byId.names.size], [ID, 3]);
  const missing = await loadFont("org.example.missing").then(() => "", (e: Error) => e.message);
  check(missing.includes("non è installato") && missing.includes("org.example.missing"), `q.134 not installed: ${missing}`);

  // --- q.135
  const html = (b: Beside, d = readFontFile(file.bytes)) => renderToStaticMarkup(createElement(NsdInstallWindow, { file: d, b, onDone: () => {} }));
  const buttons = (h: string) => [...h.matchAll(/data-k-nsd="(\w+)"/g)].map((m) => m[1]).join();
  const found = { file: "x", font: readFontFile(file.bytes) };
  const shown = (["new", "own", "same", "version", "name"] as const).map((kind) => html({ kind, other: "Prova (2)", found } as Beside));
  same("q.135 the buttons", shown.map(buttons), ["add,cancel", "both,cancel", "cancel", "replace,both,cancel", "replace,both,cancel"]);
  check(["Sostituisci", "Tieni tutti e due", "Annulla"].every((x) => shown[4].includes(x)) && shown.every((h) => h.includes("OFL") && !/k\.nsd|undefined/.test(h)), "q.135 the words, and the licence");
  const off = registerFontTaker(() => other);
  const said: string[] = [];
  useStore.setState({ toast: (m: string) => void said.push(m) } as never);
  const asked: string[] = [];
  setAskFont(async (_f, b) => (asked.push(b.kind), null));
  const n = other.files.size;
  const design = { name: "d.nsd", bytes: enc.encode(JSON.stringify(emptyDoc())) };
  const presets = { name: "p.nsd", bytes: docBytes(presetDoc([])) };
  forgetFontFiles();
  const left = await takeOtherFiles([{ name: "f.nsd", bytes: change((d) => (d.font.id = "a.b", d.font.name = "Nuovo")) }, design, presets, { name: "r.nsd", bytes: file.bytes.slice(0, 900) }, { name: "n.nsd", bytes: change((d) => (d.version = 9)) }]);
  same("q.135 the others are given back; cancelled: nothing written", [left.map((x) => x.name), asked, other.files.size], [["d.nsd", "p.nsd"], ["new"], n]);
  check(said.length === 2 && said[0].includes("rovinato") && said[1].includes("più nuova"), `q.135 damaged, newer: ${said.join(" | ")}`);
  setAskFont(async () => "add");
  await takeOtherFiles([{ name: "f.nsd", bytes: change((d) => (d.font.id = "a.b", d.font.name = "Nuovo")) }]);
  check(other.files.has("FONT/Nuovo.nsd") && said[2]?.includes("«Nuovo» installato"), `q.135 installed: ${said[2]}`);
  check(!isFontFile(design) && !isFontFile({ name: "x.nsd", bytes: enc.encode(JSON.stringify({ ...emptyDoc(), nova: { x: { content: "font" } } })) }), "q.135 a design is not a font");
  const until = asked.length;
  setAskFont(async (_f, b) => (asked.push(b.kind), "add"));
  const had = other.files.size;
  said.length = 0;
  await takeOtherFiles([{ name: "font-work.nsd", bytes: mine.files.get("FONT/Prova/font-work.nsd")! }]);
  check(said[0]?.includes("file di lavoro") && said[0].includes("Font Creator"), `q.135 a font's work file is not a font to install: ${said[0]}`);
  for (const id of ["emb:amitaclo", "user:Prova", "inkfont:x"]) await takeOtherFiles([{ name: "f.nsd", bytes: change((d) => (d.font.id = id)) }]);
  check(said.length === 4 && said.slice(1).every((x) => x.includes("rovinato") && x.includes("(id)")), `q.135 an id that names another font: ${said[1]}`);
  same("q.135 …never offered, nothing written", [asked.length - until, other.files.size], [0, had]);
  check(readFontFile(change((d) => (d.font.id = "org.example:prova"))).font.id === "org.example:prova", "q.135 an id of another program, with «:», is fine");
  off();
  setAskFont(null);

  // --- q.136
  const word = await lay(read, "LH");
  const letters = baseLetters("g", word)!;
  const nova = setManual({} as LetteringNova, letters, 0, "start", letters[0].objs[1].paths[0].nodes[0].p);
  same("q.136 by the piece's id and number", [nova.manual!["1"].start!.object, nova.manual!["1"].start!.piece], ["foot", 1]);
  const startOf = async (fnt: EmbroideryFont, start: object) => { const o = lettersOf(await lay(fnt, "LH", { nova: { manual: { "1": { char: "L", start } } } }))![0].objs.find((x) => x.visible !== false)!; return [o.id, o.start?.map((v) => Math.round(v * 100) / 100)]; };
  const want = await startOf(read, nova.manual!["1"].start!);
  same("q.136 the id wins over the number", await startOf(read, { ...nova.manual!["1"].start!, piece: 0 }), want);
  same("q.136 an id the font has not: the number", await startOf(read, { ...nova.manual!["1"].start!, object: "gone" }), want);
  const fromFolder = await lay(folder, "LH");
  void fromFolder;
  same("q.136 a font in a folder: the number only", Object.keys(setManual({} as LetteringNova, baseLetters("g", fromFolder)!, 0, "start", [0, 0]).manual!["1"].start!).sort(), ["piece", "t"]);

  // --- q.137
  let ran = 0;
  setRecipeRunner(async (input) => (ran++, fontRecipes(input, optimizerEngine())));
  startFont(font(), null);
  await exportNsd();
  check(ran === 0 && !!session().message?.text.includes("Prima salva"), "q.137 not saved: said, nothing computed");
  startFont(font(), "FONT/Prova");
  const kept = store.files.size;
  await exportNsd();
  check(ran === 1 && !session().busy && store.files.size === kept + 1 && store.files.has("FONT/Prova/font-recipes.json"), `q.137 saved: computed (${session().message?.text ?? ""})`);
  setRecipeRunner(async (_i, _k, signal) => { throw new DOMException("x", signal.aborted ? "AbortError" : "Error"); });
  await exportNsd();
  check(session().message?.kind === "error" && !session().busy, "q.137 a failure is said");

  // --- q.161
  const LIC = "FONT/Prova.LICENSE.txt";
  const from = memStore();
  const ofl: FontProject = { ...font(), copyright: ["Copyright 2019 The Sorgente Project Authors (https://example.org/è)"] };
  await saveFont(ofl, from, wasmEngine);
  const folderLicence = from.files.get("FONT/Prova/LICENSE")!;
  const hex = (b?: Uint8Array) => b && [...b].join();
  const carried = await fontFile(ofl, ID, 4, all, await savedLicence(from, "FONT/Prova", ofl));
  const said161 = JSON.parse(dec.decode(carried.bytes));
  check(valid(said161) as boolean && licenceOf(readFontFile(carried.bytes)).includes("SIL OPEN FONT LICENSE Version 1.1") && said161.font.copyright.length === 1, `q.161 in the file, valid by the standard: the copyright and the licence whole ${JSON.stringify(valid.errors ?? "")}`);
  same("q.161 the letters are the same as without it", [said161.font.glyphs, said161.font.threads], [doc.font.glyphs, doc.font.threads]);
  const empty = memStore();
  forgetFontFiles();
  same("q.161 installed in an empty folder", [await put(empty, carried.bytes, "add"), [...empty.files.keys()].sort()], [["new", "Prova"], [LIC, "FONT/Prova.nsd"].sort()]);
  check(hex(empty.files.get(LIC)) === hex(folderLicence) && folderLicence.length > 4000, `q.161 …LICENSE byte for byte (${folderLicence.length})`);
  same("q.161 …and it is no font of the list", (await installedFonts(empty)).map((x) => x.file), ["Prova.nsd"]);
  const odd = "\uFEFFLicenza mia\r\nàè\u2028 \"x\"\n\n";
  await from.write("FONT/Prova/LICENSE", enc.encode(odd));
  same("q.161 one written by hand in the folder goes as it is", licenceOf(readFontFile((await fontFile(ofl, ID, 4, all, await savedLicence(from, "FONT/Prova", ofl))).bytes)), odd);
  await from.write("FONT/Prova/LICENSE", new Uint8Array([0xff, 0xfe, 0x41]));
  check((await savedLicence(from, "FONT/Prova", ofl)) === dec.decode(folderLicence), "q.161 one that is no text: the font's own");
  await put(empty, change((d) => { d.font.rev = 5; d.font.glyphs[0].advance += 1; d.nova.ext = { "app.novastitch.designer.licenseFile": "altra\n" }; }), "both");
  same("q.161 kept both: each with its own", [hex(empty.files.get(LIC)) === hex(folderLicence), dec.decode(empty.files.get("FONT/Prova (2).LICENSE.txt"))], [true, "altra\n"]);
  await put(empty, change((d) => { d.font.rev = 6; d.font.glyphs[0].advance += 2; }), "replace");
  same("q.161 replaced by one without: the old licence goes with the old font", [empty.files.has(LIC), empty.files.has("FONT/Prova (2).LICENSE.txt")], [false, true]);
  await put(empty, carried.bytes, "replace");
  await empty.write(LIC, enc.encode("cambiata a mano"));
  await put(empty, change((d) => { d.font.rev = 7; d.font.glyphs[0].advance += 3; }), "replace");
  same("q.161 …not one changed by hand since", dec.decode(empty.files.get(LIC)), "cambiata a mano");
  same("q.161 a file without a licence text: as before, nothing beside it", [licenceOf(readFontFile(file.bytes)), "ext" in doc.nova, "author" in doc], ["", false, false]);
  const none = { ...font(), info: { ...font().info, font_license: "" } } as FontProject;
  ran = 0;
  setRecipeRunner(async (input) => (ran++, fontRecipes(input, optimizerEngine())));
  startFont(none, "FONT/Prova");
  await exportNsd();
  check(ran === 0 && session().message?.kind === "error", `q.161 a font without a licence is not exported, as before: ${session().message?.text}`);

  // --- q.162
  const by: FontProject = { ...font(), author: "  Bottega Ricami " };
  const signed = await fontFile(by, ID, 4, all);
  const signedDoc = JSON.parse(dec.decode(signed.bytes));
  same("q.162 in the file, where the standard has it", [signedDoc.author, valid(signedDoc)], ["Bottega Ricami", true]);
  check(html({ kind: "new", other: "" }, readFontFile(signed.bytes)).includes("Autore: Bottega Ricami") && !shown[0].includes("Autore"), "q.162 the window says it; without one it says nothing");
  same("q.162 saved with the font and read back", [readNovaBlock(novaBlock(by)).author, novaBlock(readNovaBlock(novaBlock(by)))], ["Bottega Ricami", novaBlock(by)]);
  check(!("author" in font()) && !JSON.stringify(novaBlock({ ...font(), author: "  " })).includes("author"), "q.162 never filled in: a font without one is saved as before");
  const z = await fontZip(by, wasmEngine);
  check(z.ok, "q.162 the zip is made as before");
  const again = memStore();
  const revOf = () => JSON.parse(dec.decode(again.files.get("FONT/Prova/font-work.nsd"))).font.rev;
  await saveFont(font(), again, wasmEngine);
  const r1 = revOf();
  await saveFont(by, again, wasmEngine);
  same("q.162 the author changed: a new revision", revOf() - r1, 1);

  for (const x of offs) x();
  done("a font in one file (PR 6)");
})();
