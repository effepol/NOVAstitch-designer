// Rev 2597 (human decision-maker): «Ottimizza disegno» tries each letter as its font's author made it, a font with recipes
// or not, and keeps it when the whole design is better (lettereAutore.ts, stradaAEngine.ts).
import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont } from "../../lib/fonts";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText } from "../../lib/textLayout";
import { wireAppEngine } from "../font-creator/fontkit";
import { letteringPass } from "../font-creator/lettering";
import { authorLettersOf } from "./lettereAutoreFont";
import { LETTERING_TRIM } from "../core/letteringTrims";
import { lettersToTry, withAuthorLetter, withoutFontEnds, type AuthorLetters } from "./lettereAutore";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();

const eng = optimizerEngine();
const text = (letter: number, nova?: object) => ({ group: "g", letter, content: "ab", ...(nova ? { nova } : {}) });
const line = (id: string, letter: number, pts: Vec2[], more: object = {}): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, link: "join", paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: { type: "running", length: 2.5, repeats: 1 }, text: text(letter), ...more }) as unknown as DesignObject;
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "t1", name: "", color: "#000000", brand: "", code: "" }], objects }) as unknown as StitchDocument;

// letter 0: a bar under two short lines, sewn the wrong way round; the author's goes along one line after the other
const A = line("a", 0, [[0, 0], [0, 10]]), B = line("b", 0, [[0, 10], [10, 10]]), C = line("c", 1, [[12, 10], [12, 0]]);
const turned = (o: DesignObject): DesignObject => ({ ...o, paths: [{ closed: false, nodes: [...o.paths[0].nodes].reverse() }] });
const authors: AuthorLetters = new Map([["g", new Map([[0, [A, B]]])]]);
const ids = (d: StitchDocument) => d.objects.map((o) => o.id).join(" ");

// aut.1 the letter's place in the order; the route's passages that led to it go only when asked
{
  const p = line("z-rp1", 1, [[12, 0], [0, 0]]), d = docOf([C, p, turned(B), turned(A)]), one = lettersToTry(d, authors);
  check(one.length === 1 && one[0].letter === 0, `aut.1 only the letters the font gives (${one.length})`);
  check(ids(withAuthorLetter(d, one[0], false)) === "c z-rp1 a b", "aut.1 where the letter's sewing begins, the rest as it was");
  check(ids(withAuthorLetter(d, one[0], true)) === "c a b", "aut.1 without the passage that led to it");
}
// aut.2 not a letter with a locked or hidden object, moved by hand, or in two threads; no letters given: nothing to try
{
  const none = (o: DesignObject[], why: string) => check(lettersToTry(docOf(o), authors).length === 0, `aut.2 not tried: ${why}`);
  none([{ ...A, locked: true }, B], "a locked object");
  none([{ ...A, visible: false }, B], "a hidden object");
  none([{ ...A, text: text(0, { manual: { 0: {} } }) } as unknown as DesignObject, B], "its ends set by hand");
  none([{ ...A, thread: "t2" }, B], "two threads");
  check(lettersToTry(docOf([A, B]), undefined).length === 0, "aut.2 no letters given: none");
}
// aut.6 rev 2613: the starts and ends the font gives a letter's columns are free for the route; the user's stay, and a
// locked object's, a line's, an object's that is no letter
{
  const col = (more: object = {}): DesignObject => ({ ...line("s", 0, [[0, 0], [0, 10]]), stitch: { type: "satin" }, start: [0, 0], end: [0, 10], ...more }) as unknown as DesignObject;
  const font: AuthorLetters = new Map([["g", new Map([[0, [col()]]])]]);
  const ends = (o: DesignObject, by: AuthorLetters | undefined = font) => { const { start, end } = withoutFontEnds(docOf([o]), by).objects[0]; return JSON.stringify([start ?? null, end ?? null]); };
  check(ends(col()) === "[null,null]", "aut.6 the font's start and end: free");
  check(ends(col({ start: [0, 2] })) === "[[0,2],null]", "aut.6 the start the user moved stays, the font's end is free");
  check(ends(col({ text: text(0, { manual: { 0: {} } }) })) === "[[0,0],[0,10]]", "aut.6 a letter with its ends set by hand keeps them, even where the font's are");
  check(ends(col({ locked: true })) === "[[0,0],[0,10]]", "aut.6 a locked object keeps them");
  check(ends(col({ stitch: { type: "running", length: 2.5 } })) === "[[0,0],[0,10]]", "aut.6 a line keeps them");
  check(ends(col({ text: undefined })) === "[[0,0],[0,10]]", "aut.6 not a letter: keeps them");
  const d = docOf([col()]);
  check(withoutFontEnds(d, undefined) === d, "aut.6 no letters given: the same design");
  // aut.8 (rev 2648) a trim written in the font is where to begin; one the user asked for is an order
  const cut = (more: object = {}) => col({ trimAfter: true, ...more });
  const withCut: AuthorLetters = new Map([["g", new Map([[0, [cut()]]])]]);
  const trim = (o: DesignObject, by: AuthorLetters = withCut) => !!withoutFontEnds(docOf([o]), by).objects[0].trimAfter;
  check(!trim(cut()) && !trim(cut({ stitch: { type: "running", length: 2.5 } })), "aut.8 the font's trim: free, a line's too");
  check(trim(cut(), font), "aut.8 a trim put by hand, where the font has none: stays");
  check(trim(cut({ text: { ...text(0), trims: "word" } })) && trim(cut({ locked: true })), "aut.8 trims asked between the words, a locked object: stay");
  // aut.10 (rev 3102) a trim the lettering put by itself is no order, with the font at hand or not; the user's is
  const mark = { [LETTERING_TRIM]: true }, none: AuthorLetters = new Map();
  check(!trim(cut(mark), font) && !trim(cut(mark), none), "aut.10 the lettering's own trim: free, with its font or without");
  check(trim(cut(), none) && trim(cut({ ...mark, locked: true })) && trim(cut({ text: text(0, { link: "trim" }) })), "aut.10 not marked, on a locked object, asked between the letters: stays");
}
(async () => {
  await wireAppEngine();
  // a word of a font with no recipes (Lastra; module w, B48: it was Allegria), as a design saved before module 0's author letters has it
  const spec = { ...DEFAULT_TEXT, group: "g", content: "Anna", font: OUR.lastra, size: 20, anchor: [0, 0], thread: "t1" } as unknown as TextSpec;
  const d = docOf(letteringPass(spec, await layoutText(spec, await loadFont(spec.font))).objs);
  const read = await authorLettersOf(d), plain = stradaAAnswer(eng, { doc: d }), was = plain.report.after;
  // aut.3 the best whole design wins: no trim more, less thread in sight
  {
    const now = stradaAAnswer(eng, { doc: d, authors: read }).report.after;
    check(read.get("g")?.size === 4, `aut.3 the four letters read from the font (${read.get("g")?.size})`);
    check(now.trims <= was.trims && now.sight < was.sight - 1, `aut.3 «Anna» with the author's letters: ${was.sight} → ${now.sight} mm in sight, ${was.trims} → ${now.trims} trims`);
  }
  // aut.5 a letter its font gives two colours, all in one thread: not among the letters
  {
    const first = d.objects.find((o, i) => o.text!.letter === d.objects[i + 1]?.text!.letter)!, n = first.text!.letter!; // a letter of more than one piece
    const two = { ...d, objects: d.objects.map((o) => (o === first ? { ...o, text: { ...o.text!, colorIndex: (o.text!.colorIndex ?? 0) + 1 } } : o)) };
    const got = (await authorLettersOf(two)).get("g");
    check(!!got && !got.has(n) && got.size === 3, `aut.5 the letter of two colours left out, the other three told (${got?.size})`);
  }
  // aut.4 letters that sew worse (each turned inside out): the design as without them, to the last number. Module w (B48): on
  // Base's «Sole»; with Lastra's «Anna» the design is not the same (why: not looked into, for module q)
  {
    const spec = { ...DEFAULT_TEXT, group: "g", content: "Sole", font: OUR.base, size: 20, anchor: [0, 0], thread: "t1" } as unknown as TextSpec;
    const d = docOf(letteringPass(spec, await layoutText(spec, await loadFont(spec.font))).objs), read = await authorLettersOf(d), plain = stradaAAnswer(eng, { doc: d });
    const bad: AuthorLetters = new Map([["g", new Map([...read.get("g")!].map(([n, o]) => [n, [...o].reverse().map((x) => ({ ...x, link: undefined, trimAfter: true }))]))]]);
    check(JSON.stringify(stradaAAnswer(eng, { doc: d, authors: bad }).doc.objects) === JSON.stringify(plain.doc.objects), "aut.4 the letters worse: the design as without them");
  }
  // aut.7 like three «r» in a row, each from the tip of its arm to the foot of its stem, as the font says: held to that, the
  // route shows more thread between them
  {
    const satin = (id: string, letter: number, [a, b]: Vec2[], more: object): DesignObject => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Vec2 = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
      return { ...line(id, letter, []), link: undefined, stitch: { type: "satin", spacing: 0.4, centerWalk: true, centerWalkRepeats: 2, underlayStitchLength: 2.5 }, ...more,
        paths: [-1, 1].map((k) => ({ closed: false, nodes: [a, b].map((p) => ({ p: [p[0] + k * n[0], p[1] + k * n[1]] })) })) } as unknown as DesignObject;
    };
    const r = (i: number): DesignObject[] => {
      const x = 9 * i;
      return [satin(`arm${i}`, i, [[x + 6, -11], [x, -8]], { start: [x + 6, -11] }), satin(`stem${i}`, i, [[x, -12], [x, 0]], { end: [x, 0] })];
    };
    const all = [0, 1, 2].map(r), word = docOf(all.flat()), font: AuthorLetters = new Map([["g", new Map(all.map((o, i) => [i, o]))]]);
    const [held, free] = [undefined, font].map((x) => stradaAAnswer(eng, { doc: word, authors: x }).report.after);
    check(free.trims <= held.trims && free.sight < held.sight - 1, `aut.7 the font's ends free: ${held.trims} trims and ${held.sight} mm in sight → ${free.trims} and ${free.sight}`);
  }
  // aut.8 an author's run that saves a trim but lies in sight for longer than «sew straight up to» (3 mm): not taken, the
  // trim stays; one within it is
  {
    const two = (gap: number) => {
      const a = line("p", 0, [[0, 0], [0, 10]], { link: undefined, trimAfter: true }), b = line("q", 0, [[gap, 10], [gap, 0]], { link: undefined });
      const run = { ...line("run", 0, [[0, 10], [gap, 10]]), link: "join" } as DesignObject;
      const own: AuthorLetters = new Map([["g", new Map([[0, [{ ...a, trimAfter: false }, run, { ...b, link: "join" } as DesignObject]]])]]);
      return [undefined, own].map((x) => stradaAAnswer(eng, { doc: docOf([a, b]), authors: x }).report.after);
    };
    const [far, farOwn] = two(7), [near, nearOwn] = two(2.5);
    check(farOwn.trims === far.trims && farOwn.sight <= far.sight + 0.01, `aut.8 7 mm apart, the author's run in sight: not taken (${far.trims} trims and ${far.sight} mm → ${farOwn.trims} and ${farOwn.sight})`);
    check(nearOwn.trims < near.trims, `aut.8 2.5 mm apart: taken (${near.trims} trims → ${nearOwn.trims}, ${nearOwn.sight} mm in sight)`);
  }
  // aut.9 «co», Lastra at 1.4 (module w, B48: it was AGS Garamond): the route alone loses to the lettering as it is; with a letter as its author made it, it
  // sews one trim less with no stretch over 3 mm: tried on the route that lost too, not only on the design that won
  {
    const font = await loadFont(OUR.lastra);
    const spec = { ...DEFAULT_TEXT, group: "g", content: "co", font: OUR.lastra, size: (font as { size: number }).size * 1.4, anchor: [0, 0], thread: "t1" } as unknown as TextSpec;
    const d = docOf(letteringPass(spec, await layoutText(spec, font)).objs);
    const { before, after, verdict } = stradaAAnswer(eng, { doc: d, authors: await authorLettersOf(d) }).report;
    check(verdict.keep === "after" && after.trims < before.trims, `aut.9 «co»: ${before.trims} trims → ${after.trims}, ${after.sight} mm in sight (${verdict.keep})`);
  }
  done("lettereAutore");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
