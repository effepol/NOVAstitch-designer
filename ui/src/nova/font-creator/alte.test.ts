// NOVAstitch (module q, data, Architect, B99, rev 2618): joined scripts.
//   q.171 after a letter that ends high, the letter drawn for it («r.alto»); every other place as before
//   q.172 a font that says nothing of it: the same letters as before, whatever its names
//   q.242 the letter drawn to end a word: only where the line has no other word after it, its tail would run over it (rev 2635)
//   q.173 font.link: inside a word, between letters; the letters as the font has them; the person's choices win
//   q.174 the lettering of the whole program: no thread in sight, no trim inside the word
//   q.180 «Ottimizza» has the letters of a joined font free too, not only with every piece's start and end as drawn
//   q.175 the font's folder keeps what it says, and the exported file carries it

import { check, done } from "../core/testkit";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { HIGH_KEY, highLetters, type EmbroideryFont } from "../../lib/fonts";
import { fontSampleText } from "../../lib/letteringTools";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { machineOf, overMaxOf } from "../optimizer/doc";
import { measurePlan } from "../optimizer/planMeasure";
import { memStore, planOf, satin, wasmEngine } from "./fontkit";
import { openFont, saveFont } from "./folder";
import { letteringPass, type LetteringNova } from "./lettering";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { withoutRecipe } from "./recipe/without";
import { fontFile, letteringFont, readFontFile } from "./nsdFont";

const same = (msg: string, a: unknown, b: unknown) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? "" : `: ${JSON.stringify(a)} not ${JSON.stringify(b)}`}`);
const enc = new TextEncoder();

// a made-up joined script: every letter goes from its left, low (or high, «.alto»), to its right, low or (o, v) high
const W = 8;
const high = ["o", "v", "ò"];
const column = (id: string, a: Vec2, b: Vec2) => {
  const { id: _i, ...o } = satin(id, a[0], a[1], b[0], b[1], 1.4);
  void _i;
  return { ...o, id, thread: "filo", start: a, end: b };
};
const piecesOf = (name: string) => {
  const [base, alto] = name.split(".");
  const [from, to]: [Vec2, Vec2] = [[0, alto ? -6 : -2], [W, high.includes(base) ? -6 : -2]];
  if (!/\p{L}/u.test(base)) return [{ ...column("a", [2, 0], [2, -9]), trimAfter: true }];
  // up, down on itself and out: sewn in any other order the letter leaves a line
  return [column("a", from, [4, -9]), column("b", [4, -9], [4, -1]), column("c", [4, -1], to)];
};
const NAMES = [..."aelnorvòàLR1.-'", "a.alto", "e.alto", "n.alto", "o.alto", "r.alto", "v.alto", "ò.alto", "à.alto"];
const ext = { highExit: high, highSuffix: ".alto" };
const fontOf = (names: string[], more: object = {}, of = piecesOf) =>
  letteringFont(readFontFile(enc.encode(JSON.stringify({
    version: 1, content: "font", name: "x", threads: [], objects: [],
    font: { id: "org.example.joined", rev: 1, name: "Joined", capHeight: 12, minScale: 0.5, maxScale: 2, space: 5, direction: "ltr", threads: [{ id: "filo", name: "", color: "#000000" }], ...more, glyphs: names.map((name) => ({ name, advance: W, objects: of(name) })) },
    nova: { schemaVersion: 1, app: { name: "x", version: "1" } },
  }))), "nsd:joined");
const specOf = (content: string, more: object = {}) => ({ ...DEFAULT_TEXT, group: "g", content, font: "nsd:joined", size: 12, anchor: [60, 60] as Vec2, thread: "filo", borderThread: "filo", ...more }) as unknown as TextSpec;
const lay = async (f: EmbroideryFont, content: string, more: object = {}, passes = true) => {
  const places = new Map<number, LetterPlace>();
  const spec = specOf(content, more);
  const objs = await layoutText(spec, f, places);
  return passes ? letteringPass(spec, objs, undefined, undefined, places).objs : objs;
};
const namesIn = (objs: DesignObject[]) => [...new Map(objs.map((o) => [o.text!.letter!, o.text!.glyph!])).entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n).join(" ");
const shape = (objs: DesignObject[]) => objs.map(({ id: _i, name: _n, text, ...o }) => (void _i, void _n, [text!.letter, text!.glyph, o]));
const sewn = (objects: DesignObject[]) => {
  const d = { ...emptyDoc(), threads: [{ id: "filo", name: "", color: "#000000" }], objects } as unknown as StitchDocument;
  const m = measurePlan(objects, planOf(d), { overMax: overMaxOf(d), sewThrough: machineOf(d).sewThrough });
  return { trims: m.trims, sight: Math.round(m.sight * 100) / 100 };
};

void (async () => {
  const f = fontOf(NAMES, { link: "join", ext: { [HIGH_KEY]: ext } });

  // --- q.171
  for (const [word, want] of [
    ["Lorena", "L o r.alto e n a"], ["ovo", "o v.alto o.alto"], ["vovo", "v o.alto v.alto o.alto"], ["nvrò", "n v r.alto ò"], ["òà", "ò à.alto"],
    ["o1", "o 1"], ["o'a", "o ' a"], ["o-o", "o - o"], ["no a", "n o a"], ["noL", "n o L"], ["o?r", "o r"], ["o\nr", "o r"],
  ]) same(`q.171 «${word.replace("\n", "/")}»`, namesIn(await lay(f, word)), want);
  same("q.171 the end of a name is not something to write", namesIn(await lay(f, "r.alo")), "r . a l o");
  same("q.171 back and forth: chosen as it is read, on both lines", namesIn((await lay(f, "or\nor", { backAndForth: true }))), "o r.alto o r.alto");
  const more = fontOf([...NAMES, "re", "n.fina", "n.isol", "n.medi", "n.init"], { ext: { [HIGH_KEY]: ext } });
  same("q.171 a ligature that has no high letter stays one", namesIn(await lay(more, "ore")), "o re");
  same("q.171 …with one, it is that", namesIn(await lay(fontOf([...NAMES, "re", "re.alto"], { ext: { [HIGH_KEY]: ext } }), "ore")), "o re.alto");
  same("q.171 a letter shaped by its place stays so", namesIn(await lay(more, "on")), "o n.fina");
  same("q.171 a font in capitals: the letters as they are sewn", namesIn(await lay(fontOf(["O", "R", "R.alto"], { letterCase: "upper", ext: { [HIGH_KEY]: { highExit: ["O"], highSuffix: ".alto" } } }), "or")), "O R.alto");
  check(!(await fontSampleText(f, 12, 200)).includes("alto"), "q.171 the font's sample does not write the names");

  // --- q.242
  const ending = fontOf([...NAMES, ",", "a.fine", "o.fine", "a.alto.fine"], { ext: { [HIGH_KEY]: { ...ext, finalSuffix: ".fine" } } });
  for (const [word, want] of [
    ["na", "n a.fine"], ["na,", "n a.fine ,"], ["na1", "n a.fine 1"], ["oa", "o a.alto.fine"], ["ln", "l n"], ["a", "a"], ["na na", "n a n a.fine"], ["na 1", "n a 1"], ["na -", "n a.fine -"], ["na-ra", "n a - r a.fine"], ["no\nna", "n o.fine n a.fine"],
  ]) same(`q.242 «${word.replace("\n", "/")}»`, namesIn(await lay(ending, word)), want);
  same("q.242 a font without high letters has them too", namesIn(await lay(fontOf([...NAMES, "a.fine"], { ext: { [HIGH_KEY]: { finalSuffix: ".fine" } } }), "ona")), "o n a.fine");
  check(!(await fontSampleText(ending, 12, 200)).includes("fine"), "q.242 the font's sample does not write the names");

  // --- q.172
  const plain = fontOf(NAMES, {});
  same("q.172 nothing said: the plain letters", namesIn(await lay(plain, "Lorena")), "L o r e n a");
  for (const bad of [undefined, null, 3, {}, { highExit: "o", highSuffix: ".alto" }, { highExit: [], highSuffix: ".alto" }, { highExit: ["o"], highSuffix: "" }, { highExit: ["o"], highSuffix: "alto" }, { highExit: [4], highSuffix: ".alto" }])
    check(highLetters(bad) === undefined, `q.172 not usable: ${JSON.stringify(bad)}`);
  same("q.172 the program's own fonts say nothing", [plain.high, plain.link], [undefined, undefined]);

  // --- q.173
  const lastOf = (objs: DesignObject[]) => [...new Map(objs.map((o) => [o.text!.letter!, o])).values()].map((o) => (o.trimAfter ? "trim" : (o.link ?? "-")));
  same("q.173 joined inside the word, not at its end, nor to a digit or a sign", [lastOf(await lay(f, "ae ne")), lastOf(await lay(f, "a1a")), lastOf(await lay(f, "a-a"))], [["join", "-", "join", "-"], ["-", "trim", "-"], ["-", "trim", "-"]]);
  same("q.173 the lettering's own choice wins", lastOf(await lay(f, "aen", { nova: { link: "trim" } as LetteringNova })), ["trim", "trim", "-"]);
  same("q.173 a trim asked after every letter wins", lastOf(await lay(f, "ae", { trims: "letter" })).slice(0, 1), ["trim"]);
  same("q.173 no link in the font: nothing added", lastOf(await lay(plain, "aen")), ["-", "-", "-"]);
  // without the font's link and the mark for «Ottimizza» (q.180)
  const strip = (objs: DesignObject[]) => shape(objs.map(({ link: _l, nova: _n, ...o }) => (void _l, void _n, o as DesignObject)));
  for (const size of [12, 24]) same(`q.173 the letters as the font has them, at ${size} mm`, strip(await lay(f, "Lorena", { size })), strip(await lay(f, "Lorena", { size }, false)));
  const moved = await lay(f, "ae", { nova: { manual: { "2": { char: "e", start: { piece: 1, t: 0.5 } } } } });
  check(JSON.stringify(strip(moved)) !== JSON.stringify(strip(await lay(f, "ae"))), "q.173 a start moved by the person is kept to");
  // set apart: as far as the design sews straight (3 mm) and no further
  const plainPass = (content: string, more: object, doc?: StitchDocument) => {
    const places = new Map<number, LetterPlace>(), spec = specOf(content, more);
    return layoutText(spec, f, places).then((objs) => letteringPass(spec, objs, undefined, doc, places).objs);
  };
  for (const [letterSpacing, want] of [[0, "join"], [2.5, "join"], [3.5, "-"], [8, "-"]] as const) same(`q.173 letters set ${letterSpacing} mm apart`, lastOf(await lay(f, "ae", { letterSpacing })), [want, "-"]);
  const reach = (sewThrough: number) => ({ ...emptyDoc(), machine: { ...emptyDoc().machine, sewThrough } }) as unknown as StitchDocument;
  same("q.173 …by the design's own value", [lastOf(await plainPass("ae", { letterSpacing: 5 }, reach(6)))[0], lastOf(await plainPass("ae", { letterSpacing: 2.5 }, reach(2)))[0]], ["join", "-"]);
  same("q.173 …the person's choice stays, however far", lastOf(await lay(f, "ae", { letterSpacing: 8, nova: { link: "join" } as LetteringNova })), ["join", "-"]);
  same("q.173 …an end moved by the person, far from the next letter", lastOf(await lay(f, "ae", { nova: { manual: { "1": { char: "a", end: { piece: 0, t: 0 } } } } }))[0], "-");
  // a font that sets a letter's start by hand: kept to, not lost
  const set = letteringFont(readFontFile(enc.encode(JSON.stringify({ version: 1, content: "font", name: "x", threads: [], objects: [], font: { id: "org.example.set", rev: 1, name: "Set", capHeight: 12, direction: "ltr", link: "join", threads: [{ id: "filo", name: "", color: "#000000" }], glyphs: ["a", "e"].map((name) => ({ name, advance: W, objects: piecesOf(name), ...(name === "e" ? { start: { object: "b", t: 0.5 } } : {}) })) }, nova: { schemaVersion: 1, app: { name: "x", version: "1" } } }))), "nsd:joined");
  check(JSON.stringify(strip(await lay(set, "ae"))) !== JSON.stringify(strip(await lay(set, "ae", {}, false))), "q.173 a start the font sets by hand is kept to");
  const trimFont = fontOf(NAMES, { link: "trim" });
  same("q.173 a font that trims between letters", lastOf(await lay(trimFont, "a1e a")), ["trim", "trim", "-", "-"]);

  // --- q.174
  for (const word of ["Lorena", "ovo", "nono", "vera"]) for (const size of [12, 24]) same(`q.174 «${word}» at ${size} mm: the last trim only, nothing in sight`, sewn(await lay(f, word, { size })), { trims: 1, sight: 0 });
  check(sewn(await lay(fontOf(NAMES.filter((n) => !n.includes("alto")), { link: "join", ext: { [HIGH_KEY]: ext } }), "Lorena")).trims > 1, "q.174 without the high letters the word is cut: they are what joins it");

  // --- q.180: with a start and an end on every piece the route can't change their order, and trims more
  const drawn = { ...emptyDoc(), objects: await lay(f, "ovra") } as unknown as StitchDocument;
  const freed = withoutRecipe(drawn).objects.filter((o) => !/-ltr\d+$/.test(o.id));
  check(drawn.objects.every((o) => o.start && o.end), "q.180 as drawn: every piece has its start and its end");
  same("q.180 …for «Ottimizza» none has", freed.filter((o) => o.start || o.end).length, 0);
  same("q.180 …the same pieces, in the same order", freed.map((o) => [o.id, o.paths]), drawn.objects.map((o) => [o.id, o.paths]));

  // --- q.175
  const p = newFont();
  const threads = [{ ...p.threads[0], id: "filo" }];
  const glyphs = Object.fromEntries(["o", "r", "r.alto"].map((n) => [n, { ...emptyGlyph(), status: "done" as const, objects: piecesOf(n) as unknown as DesignObject[] }]));
  const project = { ...p, threads, glyphs, info: { ...p.info, name: "Unito", font_license: "OFL", [HIGH_KEY]: ext, other_field: 7 } } as FontProject;
  const store = memStore();
  await saveFont(project, store, wasmEngine);
  const opened = (await openFont(store, "FONT/Unito", wasmEngine)).font;
  same("q.175 opened again: it is there, with its letters", [opened.info[HIGH_KEY], Object.keys(opened.glyphs).filter((n) => opened.glyphs[n].objects.length).sort()], [ext, ["o", "r", "r.alto"]]);
  await saveFont(opened, store, wasmEngine);
  same("q.175 …and in the font.json saved again", JSON.parse(new TextDecoder().decode(store.files.get("FONT/Unito/font.json")))[HIGH_KEY], ext);
  const file = await fontFile(opened, "a.b", 1, {});
  const doc = JSON.parse(new TextDecoder().decode(file.bytes));
  same("q.175 exported in its own place, the rest where it was", [doc.font.ext[HIGH_KEY], doc.font.ext["org.inkstitch"]?.other_field, HIGH_KEY in (doc.font.ext["org.inkstitch"] ?? {})], [ext, 7, false]);
  same("q.175 …and the lettering uses it", namesIn(await lay(letteringFont(readFontFile(file.bytes), "nsd:joined"), "or")), "o r.alto");

  done("joined scripts (B99)");
})();
