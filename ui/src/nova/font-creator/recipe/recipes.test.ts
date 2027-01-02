// Module q (B55): the letters' recipes.
//   q.70 the fingerprint: RFC 8785 as its text writes it, SHA-256 of { objects, start, end } and of nothing else
//   q.71 the pair table: ends of a word, accents, capitals, digits; its counts are whole numbers above zero
//   q.72 the recipes of real letters (Base, a font of columns; module w, B48: it was AGS Garamond): each piece once and whole, one trim, nothing
//        in sight, by the engine; the same answer twice; the letters' own objects not touched
//   q.73 a start and an end set by hand stay; a letter of a fill or of two threads has no recipe
//   q.74 a recipe that names a piece not there, or leaves one out, is ignored as a whole
//   q.75 the recipe's runs are the lettering's links: «Ottimizza» takes them away (isLetterLink)

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import { emptyDoc } from "../../../store";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../../types";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { planWith } from "../../optimizer/stradaAEngine";
import { groupMeasure } from "../../optimizer/gruppo";
import { fillRect, satin, wireAppEngine } from "../fontkit";
import { isLetterLink, pointOf } from "../lettering";
import { applyRecipe } from "./apply";
import { jcs, letterFingerprint } from "./fingerprint";
import table from "./pairs.json";
import { pairWeight } from "./pairs";
import { letterRecipes, recipeFits, sewnClean } from "./recipes";
import type { FontLetter } from "./types";
import { OUR, serveOurFonts } from "../ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();

/** What came out and what was expected, both written when they differ. */
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const LETTERS = "TPcn";
const near = (a: Vec2, b: Vec2, tol = 1e-3) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
/** As in a lettering: the measure tells the runs from embroidered lines by this mark. */
const inText = (objects: DesignObject[]) => objects.map((o) => ({ ...o, text: { group: "g", letter: 0, glyph: "x" } }) as unknown as DesignObject);
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: objects[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects }) as StitchDocument;

(async () => {
  // q.70
  same("q.70 the numbers and the texts as RFC 8785", jcs({ b: [333333333.33333329, 1e30, 4.5, 2e-3, 1e-27, -0], a: "\u20ac$\u000f\nA'\"\\", c: undefined }), '{"a":"€$\\u000f\\nA\'\\"\\\\","b":[333333333.3333333,1e+30,4.5,0.002,1e-27,0]}');
  const small = { objects: [{ id: "a", w: 1.5 }] as unknown as DesignObject[], start: { object: "a", t: 0.25 } };
  same("q.70 the fingerprint", await letterFingerprint(small), "sha256:4bb7ae97b309d39eecd92f0e0ce9d5a02e9d9496932e4eda5ec4aa6d74fcc27b");
  same("q.70 of the clean letter only", await letterFingerprint({ ...small, name: "x", advance: 3 } as FontLetter), await letterFingerprint(small));

  // q.71
  same("q.71 the counts", Object.values(table.pairs).every((n) => Number.isInteger(n) && n > 0), true);
  same("q.71 a pair often seen weighs more", pairWeight("e", "r") > pairWeight("z", "q"), true);
  same("q.71 an accent less than its plain letter", pairWeight("r", "è") < pairWeight("r", "e") && pairWeight("r", "è") > 0, true);
  same("q.71 a capital before a small letter, not after", pairWeight("M", "a") > pairWeight("m", "A"), true);
  same("q.71 digits alike, any sign above zero", [pairWeight("1", "9") === pairWeight("7", "3"), pairWeight("?", "♥") > 0], [true, true]);

  // q.72
  await wireAppEngine();
  const eng = optimizerEngine();
  const font = (await loadFont(OUR.base)) as EmbroideryFont;
  const letters: FontLetter[] = [];
  const glyphIn = async (font: EmbroideryFont, c: string): Promise<FontLetter> => {
    const x = (await font.glyph(c, font.variant))!;
    return {
      name: c,
      advance: font.adv[c] ?? x.width,
      objects: x.objects.filter((o) => o.stitch.type === "satin").map((o, i) => ({ ...o, id: `${c}${i}`, thread: "k1" })),
      drawn: x.objects.map((o, i) => ({ ...o, id: `d${i}`, thread: "k1" })),
    };
  };
  const glyph = (c: string) => glyphIn(font, c);
  for (const c of LETTERS) letters.push(await glyph(c));
  const before = JSON.stringify(letters);
  const p = { minScale: 0.8, tries: 8 };
  const found = letterRecipes(letters, eng, p);
  same("q.72 a recipe for each", [...found.keys()].join(""), LETTERS);
  for (const l of letters) {
    const r = found.get(l.name);
    if (!r) continue;
    same(`q.72 ${l.name}: each piece once`, r.steps.map((s) => s.object).sort(), l.objects.map((o) => o.id).sort());
    const sewn = applyRecipe(l.objects, r.steps)!;
    same(`q.72 ${l.name}: the pieces whole`, l.objects.every((o) => JSON.stringify(sewn.find((s) => s.id === o.id)!.paths) === JSON.stringify(o.paths)), true);
    const m = groupMeasure(docOf(sewn), inText(sewn), eng);
    same(`q.72 ${l.name}: sewn without defects`, [m.trims, m.jumps, sewnClean(m)], [1, 0, true]);
  }
  same("q.72 the same answer twice", JSON.stringify([...letterRecipes(letters, eng, p)]), JSON.stringify([...found]));
  same("q.72 the letters not touched", JSON.stringify(letters), before);

  // a part standing apart, as the dot of an i: no way there is hidden
  const dot = [satin("a", 0, 0, 0, -10, 3), satin("b", 0, -22, 0, -26, 3)];
  same("q.72 a part apart: no recipe", letterRecipes([{ name: "i", advance: 5, objects: dot }], eng, p).size, 0);

  // two columns whose only way is a run on the bare fabric: it is thread in sight, not embroidery
  const apart = [satin("a", 0, 0, 0, -10, 2), satin("b", 7, 0, 7, -10, 2)];
  same("q.72 a run on the fabric: no recipe", letterRecipes([{ name: "x", advance: 9, objects: apart }], eng, p).size, 0);
  // a column drawn to be sewn backwards: its two ends are not swapped
  const w = await glyph("w");
  const back = w.objects.map((o) => ({ ...o, stitch: { ...o.stitch, reverse: !(o.stitch as { reverse?: boolean }).reverse } as DesignObject["stitch"] }));
  const backwards = letterRecipes([{ name: "w", advance: w.advance, objects: back }], eng, p).get("w");
  same("q.72 columns sewn backwards: module r's route", backwards?.from, "whole");
  if (backwards) {
    const sewn = inText(applyRecipe(back, backwards.steps)!);
    same("q.72 columns sewn backwards: without defects", sewnClean(groupMeasure(docOf(sewn), sewn, eng)), true);
  }

  // never worse than drawn: every letter beside itself as the font sews it
  for (const l of letters) {
    const steps = found.get(l.name)?.steps;
    if (!steps) continue;
    const net = (o: DesignObject[]) => groupMeasure(docOf(o), inText(o), eng);
    const [a, b] = [net(applyRecipe(l.objects, steps)!), net(l.drawn!)];
    same(`q.72 ${l.name}: not worse than drawn`, [a.sight <= b.sight + 0.05, a.piecesLen <= b.piecesLen + 0.05], [true, true]);
  }
  // Lastra's K (module w, B48; it was AGS Garamond's E): sewn by the font with nothing in sight, by its best route with thread
  // along a column: it stays the font's
  const E = await glyphIn((await loadFont(OUR.lastra)) as EmbroideryFont, "K");
  same("q.72 K: as the font draws it", letterRecipes([E], eng, p).size, 0);
  // the same letter, badly drawn: its pieces the other way round, nothing hidden between them
  const bad: FontLetter = { ...E, drawn: [...E.objects].reverse().map(({ start: _s, end: _e, ...o }) => (void _s, void _e, o as DesignObject)) };
  // human decision-maker, rev 3030: a run along the satin under it is thread in sight, however badly the letter is drawn
  same("q.72 K badly drawn: no recipe with thread along a column", letterRecipes([bad], eng, p).size, 0);

  // q.73
  const T = letters[0];
  const free = found.get("T")!.steps;
  // by hand: elsewhere than the program's (module w, B48: Base's T, whose two pieces go only one way round)
  const hand: FontLetter = { ...T, start: { object: free[0].object, t: 0.5 }, end: { object: free[free.length - 1].object, t: 0.9 } };
  const at = (q: { object: string; t: number }) => pointOf(T.objects.filter((o) => o.id === q.object), { piece: 0, t: q.t })!;
  const byHand = letterRecipes([hand, ...letters.slice(1)], eng, p).get("T");
  same("q.73 a recipe by hand", !!byHand, true);
  if (byHand) {
    same("q.73 the start by hand stays", [byHand.steps[0].object, near(byHand.steps[0].start, at(hand.start!)), byHand.steps[0].via], [hand.start!.object, true, undefined]);
    const last = byHand.steps[byHand.steps.length - 1];
    same("q.73 the end by hand stays", [last.object, near(last.end, at(hand.end!))], [hand.end!.object, true]);
  }
  same("q.73 a fill", [recipeFits([fillRect("f", 0, -10, 5, 10, 0)]), letterRecipes([{ name: "f", advance: 6, objects: [fillRect("f", 0, -10, 5, 10, 0)] }], eng).size], [false, 0]);
  const two = [satin("a", 0, 0, 0, -10, 3), { ...satin("b", 5, 0, 5, -10, 3), thread: "k2" }];
  same("q.73 two threads", recipeFits(two), false);

  // q.74
  same("q.74 a piece not there", applyRecipe(T.objects, [...free.slice(1), { ...free[0], object: "none" }]), null);
  same("q.74 a piece left out", applyRecipe(T.objects, free.slice(1)), null);
  same("q.74 a piece twice", applyRecipe(T.objects, [...free, free[0]]), null);
  same("q.74 a stretch that is not one", applyRecipe(T.objects, [{ ...free[0], span: { from: free[0].start, to: free[0].end, toPairs: 0.5 } }, ...free.slice(1)]), null);
  same("q.74 a line of one point", applyRecipe(T.objects, [free[0], { ...free[1], via: [[0, 0]] }, ...free.slice(2)]), null);
  // the jump and the trim of another program's recipe: the dot of an i
  const dotted = (link?: "jump" | "trim") => applyRecipe(dot, [{ object: "a", start: [0, 0], end: [0, -10] }, { object: "b", start: [0, -22], end: [0, -26], ...(link ? { link } : {}) }])!;
  const sewnDot = (link?: "jump" | "trim") => { const o = dotted(link), m = groupMeasure(docOf(o), inText(o), eng); return [m.trims, m.jumps, m.sight > 1]; };
  same("q.74 the dot joined: thread on the fabric", sewnDot()[2], true);
  same("q.74 the dot after a trim", sewnDot("trim"), [2, 0, false]);
  same("q.74 the dot after a jump: said to the engine", [dotted("jump")[0].link, sewnDot("jump")[1]], ["jump", 1]);
  same("q.74 an unknown link on the first piece", applyRecipe(dot, [{ object: "a", start: [0, 0], end: [0, -10], link: "fly" as "jump" }, { object: "b", start: [0, -22], end: [0, -26] }]), null);
  same("q.74 an unknown link", applyRecipe(dot, [{ object: "a", start: [0, 0], end: [0, -10] }, { object: "b", start: [0, -22], end: [0, -26], link: "fly" as "jump" }]), null);
  const placed = applyRecipe(T.objects.map((o) => ({ ...o, id: `x-${o.id}` })), free, (id) => `x-${id}`, ([x, y]) => [x + 10, y])!;
  same("q.74 the points placed", placed.find((o) => o.id === `x-${free[0].object}`)!.start, [free[0].start[0] + 10, free[0].start[1]]);

  // a letter that starts with a hidden run, right after a piece near the run's far end: sewn the same way
  const [entry, bar] = [satin("bar", 0, 0, 10, 0, 3), satin("stop", 12, 1, 12, -1, 1)];
  const led = applyRecipe([entry], [{ object: "bar", via: [[0, 0], [10, 0]], start: [10, 0], end: [0, 0] }])!;
  const after = inText([{ ...bar, trimAfter: true }, ...led]);
  const plan = planWith(eng, docOf(after));
  const firstOf = [...plan.objects].findIndex((o, i) => after[o]?.id === led[0].id && !(plan.flags[i] & FLAG.COMMANDS));
  same("q.74 a run at the start of a letter goes its own way", near([plan.coords[2 * firstOf], plan.coords[2 * firstOf + 1]], [0, 0], 0.3), true);

  // q.75
  const runs = applyRecipe(T.objects, free)!.filter((o) => !T.objects.some((x) => x.id === o.id));
  same("q.75 the runs are letter links", [runs.length > 0, runs.every(isLetterLink)], [true, true]);

  done("recipe");
})();
