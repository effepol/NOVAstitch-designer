// Module 0 (board B152, rev 2597): the letters as the font's author made them, in a lettering just typed.
// la.1 a line sewn an even number of times ends where it begins: comesBack and realEndsOf say what the engine sews, with no
//      start or end set, with each, with both; three times, once, a closed line: not.
// la.2 the six words of B150, through the program's own way (generateText): trims, jumps, thread in sight. Module w (B48): in
//      the program's own fonts (Lastra, Terminale, Base), the numbers they sew today; they were in Ink/Stitch fonts.
// la.3 a letter the author's way sews worse (Terminale «A», module w; it was Art Nouveau «A»: two trims more) stays as it was, but for the thread
//      over the sewing for more than the design allows (1 mm: module q, human decision-maker, rev 1978, 2931).
//      NOVAstitch (module q, data, Architect, B110): it was Alchemy «0», whose filling is now sewn as its author made it.
// la.4 not touched but for la.13: a start by hand, the rules «near» and «far»; a lettering with a locked object, and without the
//      engine: as before.
// la.5 a design opened: its objects as saved, and its letterings laid out for their letters alone measure nothing.
// la.7 the plans a lettering asks of the program's engine at once are all answered, and the canvas's too.
// la.8 a font with recipes, a lettering of many words: every letter keeps its recipe with the program's own engine (it lost
//      them all from three words on: the plans asked at once took each other's place).
// la.9 authorsLetters: from a lettering sewn as before, also moved, the letters as laid out, piece by piece, with the
//      design's ids and settings; a letter with a piece reshaped is left out.
// la.10 a design saved with the letters of before: its lettering changed (size) is made as a new one, none of the old
//      starts, ends and links taken for the person's; what the person had set stays.
// la.11 a letter of more than one colour is sewn as before, and never measured (B155).
// la.12 the author's letters say how to be undone (nova.letterPiece): the path optimizer finds the ones of before (B156).
// la.14 the same on an «i» drawn here, sewn on or cut by its font: sewn up to 3 mm, cut beyond. The dot is
//      begun at its far end: the last of the thread to it lies under it, and the stretch in sight ends before the dot does.
// la.13 the thread to a dot or an accent longer than the machine sews straight is cut, there and back (boards B232 and B249, a
//      rule of the human decision-maker): Risacca «ù», Base «i», 40 mm (module w: they were learning_curve «ù», auberge_marif «i»); a shorter one stays (at 20 mm); with the machine
//      set to sew farther, none is cut; no other letter changes.
// la.15 (module q, rev 1978, 2931) from a letter to the next, no thread over the sewing for more than 1 mm, and no trim for it: the
//      last column ends on the side of the next letter; where the font or the user chose its end, it is cut.
// la.16 (module q, rev 2908, 2931) «:», a letter of two parts that touch nowhere, jumped or cut by its font: sewn on up to 3 mm, cut
//      beyond, never jumped.
// la.17 (module q, rev 2947) a joined script: the dots that cost two cuts are sewn at the end of the word, the near ones after their
//      letter; not where the letters do not touch or the font does not join them, nor with a link chosen by the user. Without the recipe, whole letters.
// la.6 the same letter elsewhere: the same choice, not measured again; no letter of the six words worse than before.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { defaultStitch, transformObject } from "../../lib/geometry";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { emptyDoc, useStore } from "../../store";
import { finishWriting, updateText } from "../../lib/textOps";
import { comesBack } from "../core/lineEnds";
import { drawnLines } from "../optimizer/doc";
import { measurePlan } from "../optimizer/planMeasure";
import { authorsLetters, authorsPass } from "./authorLetters";
import { lettersTooFar, withinReach } from "./dotCuts";
import { planOf, satin, wireAppEngine } from "./fontkit";
import { install } from "./install";
import { warmBases } from "./letteringBase";
import { letteringPass, lettersOf, linked } from "./lettering";
import { withoutRecipe } from "./recipe/without";
import { forgetMeasures, measuredCount, measuredPass } from "./recipe/measured";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { registerTextPass, type TextPassContext } from "../core/textPasses";
import { appEngine } from "./engine";
import { realEndsOf } from "./rtl";
import { OUR, serveOurFonts } from "./ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones
import { signsLast } from "./signsLast";

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts(undefined, { list: false });
/** Module w (B48): the fonts of the program the test reads, by the name it gives them. */
const FONTS: Record<string, string> = { base: OUR.base, lastra: OUR.lastra, risacca: OUR.risacca, inclinato: OUR.baseInclinato, terminale: OUR.terminale, lineare: OUR.lineare };

const threads = [{ id: "t1", name: "x", color: "#000000", brand: "", code: "" }];
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads, objects }) as unknown as StitchDocument;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const json = (x: unknown) => JSON.stringify(x);
const measured = (objs: DesignObject[]) => {
  const d = docOf(objs);
  const m = measurePlan(objs, planOf(d), { overMax: 1, sewThrough: 3, drawn: drawnLines(d) });
  return { trims: m.trims, pieces: m.pieces.filter((x) => x.length > 1).length, jumps: m.jumps.length, sight: m.sight, longest: m.longestSight, over: m.over, far: m.longStretches.reduce((mm, x) => mm + x.length, 0) };
};
/** The threads over the sewing for more than 1 mm. */
const overOne = (objs: DesignObject[]) => {
  const d = docOf(objs);
  return measurePlan(objs, planOf(d), { overMax: 1, sewThrough: 3, drawn: drawnLines(d) }).pieces.map((x) => +x.length.toFixed(2)).filter((x) => x > 1);
};
const specOf = (font: string, content: string, nova?: unknown, size = 0): TextSpec => ({ ...DEFAULT_TEXT, group: "g", content, font: FONTS[font] ?? font, size: size || 20, anchor: [0, 0], thread: "t1", ...(nova ? { nova } : {}) }) as unknown as TextSpec;

(async () => {
  // --- la.1
  const [A, B]: Vec2[] = [[0, 0], [12, 0]];
  const line = (repeats: number, more: Partial<DesignObject> = {}, closed = false): DesignObject =>
    ({ id: "l", name: "", thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed, nodes: (closed ? [A, B, [6, 8] as Vec2] : [A, B]).map((p) => ({ p })) }], stitch: { ...defaultStitch("running"), repeats }, ...more }) as unknown as DesignObject;
  const sewn = (o: DesignObject): [Vec2, Vec2] => {
    const p = planOf(docOf([o]));
    const pts = [...p.flags].flatMap((f, i) => (f & 31 ? [] : [[p.coords[2 * i], p.coords[2 * i + 1]] as Vec2]));
    return [pts[0], pts[pts.length - 1]];
  };
  await wireAppEngine();
  for (const n of [2, 4])
    for (const [what, more] of Object.entries({ "nothing set": {}, "start at the end": { start: B }, "end at the end": { end: B }, "end at the start": { end: A }, "both": { start: A, end: B }, "both, turned": { start: B, end: A } }) as [string, Partial<DesignObject>][]) {
      const o = line(n, more);
      const [e, s] = [realEndsOf(o)!, sewn(o)];
      // the locks take the needle a little way along the line
      check(comesBack(o) && dist(e[0], s[0]) < 1.5 && dist(e[1], s[1]) < 1.5 && dist(e[0], e[1]) < 1e-9, `la.1 sewn ${n} times, ${what}: ends where it begins, as the engine sews it (${json(e)}; ${json(s)})`);
    }
  check([1, 3].every((n) => !comesBack(line(n)) && dist(realEndsOf(line(n))![1], B) < 1e-9 && dist(sewn(line(n))[1], B) < 1.5), "la.1 sewn once or three times: ends at the other end");
  check(!comesBack(line(2, {}, true)), "la.1 a closed line: not one that comes back");

  // --- la.7
  {
    const { plan } = await appEngine();
    const { engine } = await import("../../engine/client");
    const canvas = [engine.plan(docOf([line(1)])), engine.plan(docOf([line(2)]))];
    const got = await Promise.allSettled([...canvas, ...[1, 2, 3, 4, 5].map((n) => plan(docOf([line(n)])))]);
    check(got.every((x) => x.status === "fulfilled"), `la.7 five plans asked at once for a lettering, two for the canvas: all answered (${got.map((x) => x.status).join(", ")})`);
  }

  // --- la.8
  {
    const H = () => [satin("l", 0.8, 0, 0.8, -10, 1.6), satin("r", 6.8, 0, 6.8, -10, 1.6), satin("b", 0.8, -5, 6.8, -5, 1.6)];
    const route = [{ object: "l", start: [0.8, 0], end: [0.8, -10] }, { object: "b", start: [0.8, -5], end: [6.8, -5], via: [[0.8, -10], [0.8, -5]] }, { object: "r", start: [6.8, -10], end: [6.8, 0], via: [[6.8, -5], [6.8, -10]] }];
    const names = new Set(["H"]);
    const f = { kind: "embroidery", key: "emb:q", name: "Q", size: 10, minScale: 0.5, maxScale: 2, leading: 18, space: 4, advDefault: 9, adv: {}, kerning: {}, letterCase: "", defaultGlyph: "", direction: "ltr", colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true, autoSatin: false, namesOf: () => names, glyph: async (n: string) => (n === "H" ? { name: n, objects: H(), colors: [0, 0, 0], width: 7.6, minX: 0, route } : null) } as unknown as Parameters<typeof layoutText>[1];
    for (const content of ["HH", "HH HH", "HH HH HH", "HH HH HH HH"]) {
      const s = { group: "g", content, font: "emb:q", size: 10, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t1", borderThread: "t1" } as unknown as TextSpec;
      const n: number[] = [];
      for (const p of [async (d: StitchDocument) => planOf(d), undefined]) { const letters = new Map<number, LetterPlace>(); const laid = await layoutText(s, f, letters); forgetMeasures(); const o = await measuredPass(s, laid, { letters }, p); n.push(new Set(o.filter((x) => x.nova?.letterPiece).map((x) => x.text!.letter)).size); }
      check(n[0] === n[1], `la.8 «${content}»: letters by the font's recipe, with the program's engine as with one that answers all (${n[1]} of ${n[0]})`);
    }
  }

  // --- la.2
  install();
  forgetMeasures();
  const words: [string, string, number, number, number][] = [
    ["lastra", "Hotel", 5, 0, 0.5],
    ["terminale", "CASA 35", 8, 0, 3],
    ["base", "TEF 57", 5, 0, 0.5],
    ["base", "Jofft", 5, 0, 0.5],
    ["lastra", "Città", 6, 0, 3],
    ["lastra", "è là", 3, 0, 5.5],
  ];
  const { loadFont } = await import("../../lib/fonts");
  for (const [font, word, trims, jumps, sight] of words) {
    const f = (await loadFont(FONTS[font] ?? font)) as { size: number };
    const spec = specOf(font, word, undefined, f.size);
    const objs = await generateText(spec);
    const m = measured(objs);
    check(m.trims <= trims && m.jumps <= jumps && m.sight <= sight, `la.2 «${word}» in ${font}: ${m.trims} trims, ${m.jumps} jumps, ${m.sight.toFixed(1)} mm in sight (at most ${trims}, ${jumps}, ${sight})`);
  }

  // what the layout gives the passes, before any
  const laid = async (spec: TextSpec) => {
    let raw: DesignObject[] = [];
    const off = registerTextPass({ id: "test.raw", module: "test", order: -1, pass: (_s, o) => ((raw = structuredClone(o)), o) });
    await generateText(spec);
    off();
    return raw;
  };
  const plan = async (d: StitchDocument) => planOf(d);

  // --- la.3
  {
    const spec = specOf("terminale", "A");
    const raw = await laid(spec);
    const was = letteringPass(spec, raw).objs;
    const author = letteringPass(spec, raw, undefined, undefined, undefined, [lettersOf(raw)![0].objs]).objs;
    const [a, b] = [measured(author), measured(was)];
    check(a.trims > b.trims, `la.3 Terminale «A» as its author made it: more trims (${a.trims}, was ${b.trims})`);
    const now = await authorsPass(spec, raw, {}, plan), long = (o: DesignObject[]) => overOne(o);
    check(json(now.map((o) => o.id)) !== json(author.map((o) => o.id)) && long(was).length > long(now).length && now.length <= was.length, `la.3 …so it stays as it was, but for the thread over the sewing (${long(was).join(" ")} → ${long(now).join(" ")} mm)`);
  }

  // --- la.15
  {
    const of = (o: DesignObject, letter: number) => ({ ...o, text: { group: "g", letter, glyph: "ab"[letter] } }) as unknown as DesignObject;
    const two = [of({ ...satin("a", 0, 0, 0, 10, 4), end: [0, 10], link: "join" }, 0), of({ ...satin("b", 3.5, 8, 9, 8, 2), start: [3.5, 8] }, 1)];
    const [chosen, freeEnd] = [await withinReach(two, docOf(two), plan, () => true), await withinReach(two, docOf(two), plan, () => true, true, () => true)];
    const n = (o: DesignObject[]) => measured(o).trims - measured(two).trims;
    check(overOne(two).length > 0 && !overOne(freeEnd).length && n(freeEnd) === 0, `la.15 to the next letter: ${overOne(two).join(" ")} mm over the sewing, none after, ${n(freeEnd)} trims more`);
    check(!overOne(chosen).length && n(chosen) === 1, `la.15 the end chosen by the font or the user: cut (${n(chosen)} trim more)`);
    // rev 2980 (the human decision-maker): the run to the next letter begins on the column. A cut would tie there, on the
    // sewing: it is not made. The same, begun beside the column, is cut
    const joined = (x: number) => [{ ...two[0], end: [-2, 10] as Vec2 }, of({ ...satin("b-ltr1", 0, 0, 1, 1, 1), paths: [{ closed: false, nodes: [{ p: [x, 9.5] }, { p: [6, 9.5] }] }], stitch: defaultStitch("running") }, 1), of(satin("c", 6, 6.5, 6, 12.5, 2), 1)];
    const cuts = async (o: DesignObject[]) => (await withinReach(o, docOf(o), plan, () => true)).filter((x) => x.trimAfter).length;
    for (const [where, x, n] of [["on the column", 0.5, 0], ["beside it", 2.6, 1]] as const)
      check(overOne(joined(x)).length > 0 && (await cuts(joined(x))) === n, `la.15 the run to the next letter begins ${where}, ${overOne(joined(x)).join(" ")} mm over it: ${n ? "cut" : "not cut"}`);
    // rev 2988: how many pieces over 1 mm, not how long. The letter's stroke ends on its column, the font cuts there; sewn on to
    // the dot the piece over the column is only a little longer: the font's cut goes
    const i = (o: DesignObject) => ({ ...o, text: { group: "g", letter: 0, glyph: "i" } }) as unknown as DesignObject;
    const line = (id: string, p: [number, number][]) => i({ ...satin(id, 0, 0, 1, 1, 1), stitch: defaultStitch("running"), paths: [{ closed: false, nodes: p.map((q) => ({ p: q })) }] });
    const font = [i({ ...satin("a", 0, 0, 0, 10, 4), end: [-2, 10], link: "join" }), { ...line("b", [[-1.9, 9.8], [1.5, 9]]), trimAfter: true }, i({ ...satin("c", 3, 9, 3, 11, 1), start: [3, 9] })];
    const sewn = await withinReach(font, docOf(font), plan, () => true);
    const [was, is] = [overOne(font), overOne(sewn)];
    check(was.length === 1 && is.length === 1 && is[0] > was[0] && measured(sewn).trims === measured(font).trims - 1, `la.15 one piece over the sewing with the font's cut and without, ${was[0]} and ${is[0]} mm: the cut goes (rev 2988)`);
  }

  // --- la.16
  for (const [gap, trims] of [[2, 0], [5, 1]])
    for (const link of ["jump", "trim"] as const) {
      const dot = (id: string, y: number) => ({ ...satin(id, 0, y, 0, y + 2, 2), text: { group: "g", letter: 0, glyph: ":" } }) as unknown as DesignObject;
      const colon = [...linked([dot("a", 0)], link), dot("b", 2 + gap)], one = measured([dot("a", 0)]).trims;
      const out = await withinReach(colon, docOf(colon), plan, () => true), m = measured(out);
      check(m.trims - one === trims && m.jumps === 0, `la.16 «:», ${gap} mm between its dots, a ${link} in the font: ${m.trims - one} trims, ${m.jumps} jumps`);
    }

  {
    // the upper line of «=» ends on its far side: sewn on from there the thread would cross it, 3 mm over the sewing
    const line = (id: string, y: number, w: number) => ({ ...satin(id, 0, y, 8, y, w), text: { group: "g", letter: 0, glyph: "=" } }) as unknown as DesignObject;
    const equal = [...linked([{ ...line("a", 0, 3), end: [8, -1.5] as Vec2 }], "trim"), { ...line("b", 4.5, 2), start: [8, 3.5] as Vec2 }], one = measured([line("a", 0, 3)]).trims;
    const out = await withinReach(equal, docOf(equal), plan, () => true), m = measured(out);
    check(m.trims === one && m.over <= 1, `la.16 «=», its line ends on the other side: ${m.trims - one} trims, ${m.over} over the sewing`);
  }

  // --- la.17
  {
    // «inin», joined at the foot, each dot `gap` mm above its stem
    const word = (gap: number, wide = 4.5) =>
      [1, 2, 3, 4].flatMap((letter) => {
        const x = (letter - 1) * 5, dotted = letter % 2 === 1;
        const text = { group: "g", letter, glyph: dotted ? "i" : "n" };
        const one = [satin(`s${letter}`, x, 0, x + wide, 0, 1.2), ...(dotted ? [satin(`d${letter}`, x + 2, -2 - gap, x + 4, -2 - gap, 1.2)] : [])];
        return one.map((o, piece) => ({ ...o, text, trimAfter: dotted && !piece && gap > 3, nova: { letterPiece: { piece } } }) as unknown as DesignObject);
      });
    const ctx = (link?: string) => ({ letters: new Map([1, 2, 3, 4].map((l) => [l, { word: 1, link }])) }) as unknown as TextPassContext;
    const last = (objs: DesignObject[], link?: string, nova?: object, endFree: (l: number) => boolean = () => true) => signsLast({ ...specOf("x", "inin"), ...(nova ? { nova } : {}) } as TextSpec, objs, ctx(link), docOf([]), plan, new Set(), endFree);
    const ids = (objs: DesignObject[]) => objs.map((o) => o.id).join(" ");
    const far = word(8, 5), got = await last(far, "join"), [was, now] = [measured(far), measured(got)];
    check(/^s1 s2 s3 s4 (d1 d3|d3 d1)$/.test(ids(got)) && now.trims < was.trims && now.far <= was.far, `la.17 far dots at the end of the word: ${ids(got)}, trims ${was.trims} → ${now.trims}`);
    const ended = far.map((o) => (o.id === "s1" || o.id === "s3" ? { ...o, end: [o.id === "s1" ? 4 : 14, 0] as Vec2 } : o)), kept = await last(ended, "join", undefined, (l) => l !== 1);
    const endOf = (id: string) => json(kept.find((o) => o.id === id)?.end);
    check(ids(kept) !== ids(far) && endOf("s1") === "[4,0]" && endOf("s3") !== "[14,0]", `la.17 a letter whose end the font or the user chose keeps it (${endOf("s1")}, ${endOf("s3")})`);
    const block = word(8, 3.5);
    check((await last(block, "join")) === block, "la.17 letters that do not touch: as they were, though the font sews one on to the other");
    const near = word(1.5);
    check((await last(near, "join")) === near, "la.17 near dots: each after its letter");
    check((await last(far)) === far && (await last(far, "join", { link: "trim" })) === far, "la.17 letters not joined, or linked as the user chose: as they were");
    const [plain, same] = [got, far].map((x) => withoutRecipe(docOf(x)).objects);
    check(json(plain) === json(same) && ids(far).split(" ").every((id) => plain.some((o) => o.id === id)), `la.17 without the recipe every letter is whole again, as if its dot had never moved: ${ids(plain)}`);
  }

  // --- la.4
  /** The letters of a choice not made: only the rule on the thread in sight touches them (board B253: no letter is left out). */
  const cutToo = (objs: DesignObject[]) => withinReach(objs, docOf([]), plan, () => true);
  const hotel = specOf("lastra", "ot");
  const raw = await laid(hotel);
  const today = json(letteringPass(hotel, raw).objs);
  check(json(await authorsPass(hotel, raw, {}, plan)) !== today, "la.4 «ot» in Lastra: the author's letters taken");
  for (const nova of [{ ends: "near" }, { ends: "far" }, { manual: { "1": { char: "o", start: { piece: 0, t: 0.5 } }, "2": { char: "t", end: { piece: 0, t: 0.5 } } } }]) {
    const spec = specOf("lastra", "ot", nova);
    const r = await laid(spec);
    check(json(await authorsPass(spec, r, {}, plan)) === json(await cutToo(letteringPass(spec, r).objs)), `la.4 as before with ${json(nova).slice(0, 50)}, but for the thread too far (la.13)`);
  }
  const locked = raw.map((o, i) => ({ ...o, locked: i === 0 }));
  check(json(await authorsPass(hotel, raw, { before: locked }, plan)) === json(letteringPass(hotel, raw, locked).objs), "la.4 as before with a locked object");
  const warn = console.warn;
  console.warn = () => {};
  forgetMeasures();
  check(json(await authorsPass(hotel, raw, {}, async () => Promise.reject(new Error("no engine")))) === today, "la.4 the engine does not answer: as before");
  console.warn = warn;

  // --- la.5
  {
    forgetMeasures();
    const saved = docOf(letteringPass({ ...hotel, group: "saved" }, raw.map((o) => ({ ...o, text: { ...o.text!, group: "saved" } }))).objs.map((o) => ({ ...o, text: { ...o.text!, group: "opened" } })) as DesignObject[]);
    const file = json(saved);
    const n = measuredCount();
    await warmBases(saved);
    check(json(saved) === file && measuredCount() === n, `la.5 a design saved with the letters of before, opened: the same objects, nothing measured (${measuredCount() - n})`);
  }

  // --- la.9
  {
    let whole = 0, letters = 0, wrong = 0;
    for (const [font, word] of [...words, ["inclinato", "Rosa"], ["terminale", "Anna"]] as [string, string][]) {
      const spec = specOf(font, word);
      const r = await laid(spec);
      for (const d of [0, 13.5]) {
        const before = letteringPass(spec, r).objs.map((o) => (d ? transformObject(o, [1, 0, 0, 1, d, -d]) : o));
        const got = await authorsLetters(docOf(before), "g");
        for (const l of lettersOf(r)!) {
          letters++;
          const mine = got?.get(l.letter);
          if (!mine) continue;
          whole++;
          const near = (a?: Vec2, b?: Vec2) => (!a && !b) || (!!a && !!b && dist([a[0] + d, a[1] - d], b) < 0.01);
          if (mine.length !== l.objs.length || !l.objs.every((o, i) => near(o.start, mine[i].start) && near(o.end, mine[i].end) && o.link === mine[i].link && o.trimAfter === mine[i].trimAfter && near(o.paths[0].nodes[0].p, mine[i].paths[0].nodes[0].p) && mine[i].text?.letter === l.letter)) wrong++;
        }
      }
    }
    check(whole === letters && !wrong, `la.9 the author's letters from the design: ${whole} of ${letters}, ${wrong} not as laid out`);
    const sewnHotel = letteringPass(hotel, raw).objs;
    const bent = sewnHotel.map((o, i) => (i ? o : { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n, k) => (k ? n : { ...n, p: [n.p[0] + 1, n.p[1]] as Vec2 })) })) })) as DesignObject[];
    const got = await authorsLetters(docOf(bent), "g");
    check(!!got && !got.has(1) && got.has(2), "la.9 a piece reshaped: that letter left out, the other told");
  }

  // --- la.13
  for (const [font, word, cuts, size] of [["risacca", "ù", 2, 40], ["base", "i", 1, 40], ["base", "i", 0, 20], ["lineare", "i", 0, 20], ["risacca", "a", 0, 20]] as const) {
    // cut by the font, by the rule or by the trim distance: the same to the eye
    const cutIn = async () => (planOf({ ...useStore.getState().doc, objects: await generateText(specOf(font, word, undefined, size)) } as StitchDocument).links ?? []).filter((l) => l.kind === "trim").length;
    useStore.setState({ doc: docOf([]) });
    const now = await cutIn();
    check(now === cuts, `la.13 ${font} «${word}», ${size} mm: ${cuts} cuts to the dot or the accent and back (${now})`);
    const far = docOf([]);
    useStore.setState({ doc: { ...far, machine: { ...far.machine, sewThrough: 50 } } as StitchDocument });
    const none = await cutIn();
    check(none === 0, `la.13 ${font} «${word}», ${size} mm, a machine that sews farther: no cut (${none})`);
  }
  useStore.setState({ doc: docOf([]) });

  // --- la.10
  for (const [font, word] of [["lastra", "Hotel"], ["lastra", "Città"]] as const) {
    const spec = specOf(font, word, undefined, 20);
    const old = letteringPass(spec, await laid(spec)).objs;
    const way = (objs: DesignObject[]) => json(objs.map((o) => [o.text?.letter, o.paths[0].nodes[0].p, o.start ?? null, o.end ?? null, o.link ?? null, o.trimAfter]));
    check(way(old) !== way(await generateText(spec)), `la.10 «${word}»: the saved letters are not today's`);
    useStore.setState({ doc: docOf(old) });
    void updateText("g", { size: 22 });
    await finishWriting();
    const now = useStore.getState().doc.objects;
    check(now[0].text?.size === 22 && way(now) === way(await generateText({ ...spec, size: 22 })), `la.10 «${word}» saved as before, then made bigger: as one written now`);
    useStore.setState({ doc: docOf(old.map((o) => ({ ...o, minJump: 7 }))) });
    void updateText("g", { size: 21 });
    await finishWriting();
    check(useStore.getState().doc.objects.every((o) => o.minJump === 7), `la.10 «${word}»: what the person had set on it stays`);
  }

  // --- la.11
  {
    const spec = specOf("terminale", "HH");
    const r = await laid(spec);
    const second = r.map((o) => (o.text?.letter === 2 ? o : { ...o, text: { ...o.text!, colorIndex: 0 } }));
    const at = second.findIndex((o) => o.text?.letter === 2), objs = second.map((o, i) => (i >= at ? { ...o, text: { ...o.text!, colorIndex: i === at ? 1 : 0 } } : o)) as DesignObject[];
    let plans = 0;
    forgetMeasures();
    const got = await authorsPass(spec, objs, {}, async (d) => { plans++; return planOf(d); });
    const today = letteringPass(spec, objs).objs;
    const of = (l: DesignObject[], n: number) => json(l.filter((o) => o.text?.letter === n));
    check(plans > 0 && of(got, 1) !== of(today, 1), "la.11 a letter of one colour: the author's");
    check(of(got, 2) === of(today, 2), "la.11 the same letter with two colours of its font: as before");
    plans = 0;
    const all = objs.filter((o) => o.text?.letter === 2);
    const alone = await authorsPass({ ...spec, content: "H" }, all, {}, async (d) => { plans++; return planOf(d); });
    check(!plans && json(alone) === json(letteringPass({ ...spec, content: "H" }, all).objs), "la.11 …and nothing is measured for it");
  }

  // --- la.12
  for (const [font, word] of [["base", "TEF"]] as const) {
    const spec = specOf(font, word), letters = new Map<number, LetterPlace>();
    const r = await layoutText(spec, await loadFont(spec.font), letters);
    const got = await authorsPass(spec, r, { letters });
    const today = letteringPass(spec, r, undefined, undefined, letters).objs;
    const shape = (l: DesignObject[]) => json(l.map((o) => [o.text?.letter, o.stitch.type, o.paths[0].nodes[0].p, o.paths[0].nodes.length, o.start ?? null, o.end ?? null, o.link ?? null, o.trimAfter]));
    const taken = new Set(got.filter((o) => o.nova?.letterPiece).map((o) => o.text?.letter));
    check(taken.size > 0 && shape(got) !== shape(today), `la.12 «${word}»: ${taken.size} letters as their author made them, and written so`);
    // NOVAstitch (module q, data, Architect, B137): a letter that meets the next one side to side has runs of its own in place of
    // the font's; the font's come back with authorsLetters, that the optimizer is given too
    const [clean, authors] = [withoutRecipe(docOf(got)).objects, await authorsLetters(docOf(got), "g")];
    const of = (l: DesignObject[], n: number) => shape(l.filter((o) => o.text?.letter === n));
    const missing = [...letters.keys()].filter((n) => of(clean, n) !== of(today, n) && shape(authors?.get(n) ?? []) !== of(today, n));
    check(letters.size === word.length && !missing.length, `la.12 «${word}»: the path optimizer has the letters as sewn before among its own (${missing.join()})`);
  }

  // --- la.6
  {
    forgetMeasures();
    await authorsPass(hotel, raw, {}, plan);
    const n = measuredCount();
    const shift = (p: Vec2): Vec2 => [p[0] + 31.7, p[1] - 4.3];
    const there = raw.map((o) => ({ ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((q) => ({ ...q, p: shift(q.p), ...(q.i ? { i: shift(q.i) } : {}), ...(q.o ? { o: shift(q.o) } : {}) })) })), ...(o.start ? { start: shift(o.start) } : {}), ...(o.end ? { end: shift(o.end) } : {}) })) as DesignObject[];
    const again = await authorsPass(hotel, there, {}, plan);
    check(measuredCount() - n <= 2, `la.6 the lettering moved: its letters known, only the word measured where it stands (${measuredCount() - n})`);
    check(again.length === (await authorsPass(hotel, raw, {}, plan)).length, "la.6 …the same choice");
    let worse = 0, letters = 0;
    for (const [font, word] of [...words, [OUR.risacca, "Città"], [OUR.risacca, "è là"]] as const) {
      const spec = specOf(font, word);
      for (const l of lettersOf(await laid(spec))!) {
        const one = l.objs.map((o) => ({ ...o, text: { ...o.text!, letter: 1 } })) as DesignObject[];
        const sewn = await authorsPass(spec, one, {}, plan);
        const [a, b] = [measured(letteringPass(spec, one).objs), measured(sewn)];
        // the cuts to a dot or an accent and back are asked (la.13)
        const cuts = sewn.slice(0, -1).filter((o) => o.trimAfter).length;
        letters++;
        // the rule in its order (human decision-maker, rev 2898, 2908, 2988): less thread over the limit (mm); no piece more over the
        // sewing longer than 1 mm, how many and not how long all together; no trim more; with as many, no more thread in sight. A jump
        // that goes leaves its thread sewn, in sight: not worse
        const same = b.trims === a.trims && b.jumps === a.jumps;
        if (b.far > a.far + 0.02 || b.pieces > a.pieces || b.jumps > a.jumps || (b.far > a.far - 0.02 && (b.trims > a.trims + cuts || (same && b.sight > a.sight + 0.02)))) worse++;
      }
    }
    check(!worse && letters > 20, `la.6 none of the ${letters} letters of the words worse than before (${worse})`);
  }
  // --- la.14
  {
    const i = (gap: number, dot: Partial<DesignObject>): DesignObject[] =>
      [satin("stem", 0, 0, 0, -8, 1.6), { ...satin("dot", 0, -12 - gap, 0, -8 - gap, 1.6), start: [0, -12 - gap], end: [0, -8 - gap] }].map((o, k) => ({ ...o, text: { group: "g", letter: 1, glyph: "i", char: "i" }, ...(k ? {} : dot) }) as unknown as DesignObject);
    for (const [gap, link, cut] of [[5, { link: "join" }, 1], [5, { trimAfter: true }, 1], [2, { trimAfter: true }, 0], [2, { link: "join" }, 0]] as const) {
      const got = await withinReach(i(gap, link), docOf([]), plan, () => true);
      const cuts = got.slice(0, -1).filter((o) => o.trimAfter).length;
      check(cuts === cut && !(await lettersTooFar(got, docOf([]), plan)).size, `la.14 a dot ${gap} mm above its stem, ${json(link)} in the font: ${cut ? "cut" : "sewn on"} (${cuts})`);
    }
    // the stem sewn down to its foot, the dot 2 mm above it: sewn on from there, the thread would lie over the stem for its whole length
    // (rev 1978): the stem ends at its top instead, and the dot is sewn on (rev 2908)
    {
      const [stem, dot] = i(2, { trimAfter: true });
      const down = [{ ...stem, start: [0, -8], end: [0, 0] }, dot] as DesignObject[];
      const got = await withinReach(down.map((o, k) => (k ? o : { ...o, trimAfter: true })), docOf([]), plan, () => true);
      const m = measured(got);
      check(!got[0].trimAfter && m.over <= 1 && !m.far && !m.jumps, `la.14 a dot above a stem sewn down to its foot: sewn on from the top, ${m.over} mm over the sewing`);
    }
    // a run left from the body to the dot, after a cut or without one: it goes, and the thread is cut once
    for (const trimAfter of [true, false]) {
      const [stem, dot] = i(5, trimAfter ? { trimAfter } : { link: "join" });
      const run = { ...stem, id: "x-ltr1", trimAfter: false, link: "join", stitch: { ...stem.stitch, type: "running" }, start: undefined, end: undefined, paths: [{ closed: false, nodes: [{ p: [0, -8] }, { p: [0, -13] }] }] } as unknown as DesignObject;
      const got = await withinReach([stem, run, dot], docOf([]), plan, () => true);
      check(got.length === 2 && got[0].trimAfter === true && !(await lettersTooFar(got, docOf([]), plan)).size, `la.14 a run in sight to the dot, ${trimAfter ? "after a cut" : "sewn on"}: only the cut stays (${got.length} pieces)`);
      // the letter begins with the run (found by module q in a font with recipes): the letter before is cut
      const [before, second] = [stem, dot].map((o, k) => ({ ...o, text: { ...o.text!, letter: k + 1 } })) as DesignObject[];
      const two = await withinReach([before, { ...run, text: second.text }, second], docOf([]), plan, () => true);
      check(two.length === 2 && two[0].trimAfter === true, `la.14 the run begins the letter, ${trimAfter ? "after a cut" : "sewn on"}: the letter before is cut (${two.length} pieces)`);
    }
  }

  done("the letters as their author made them (B152)");
})();
