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
import { lettersToTry, withAuthorLetter, type AuthorLetters } from "./lettereAutore";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));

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
(async () => {
  await wireAppEngine();
  // a word of a font with no recipes, as a design saved before module 0's author letters has it
  const spec = { ...DEFAULT_TEXT, group: "g", content: "Anna", font: "emb:allegria20", size: 20, anchor: [0, 0], thread: "t1" } as unknown as TextSpec;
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
  // aut.4 letters that sew worse (each turned inside out): the design as without them, to the last number
  {
    const bad: AuthorLetters = new Map([["g", new Map([...read.get("g")!].map(([n, o]) => [n, [...o].reverse().map((x) => ({ ...x, link: undefined, trimAfter: true }))]))]]);
    check(JSON.stringify(stradaAAnswer(eng, { doc: d, authors: bad }).doc.objects) === JSON.stringify(plain.doc.objects), "aut.4 the letters worse: the design as without them");
  }
  done("lettereAutore");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
