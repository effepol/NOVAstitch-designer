// NOVAstitch (module 0, rev 2552–2559): «Distanza fra le lettere».
//   dl.1 the same distance between every two letters of a word; as asked, in every font tried
//   dl.2 the engine's own stitches stand at that distance, within half a millimetre
//   dl.3 beside a sign and across a space: the font's distance
//   dl.4 the spacing by hand is added afterwards; right-aligned, the end of the word stays where it was
//   dl.5 the value to start from: the mean of the font's, whatever the spacing, the arc or the value now
//   dl.6 by the font, or on an arc or a path: nothing changes
//   dl.7 a lettering made larger on the canvas keeps its shape when laid out again
//   dl.8 an outline font; a font from right to left (module w, B49: of letters made here)
//   dl.9 the panel: «Uguale» starts from the average, saved once; the text changes, the distance stays; back to the font's
import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { finishWriting, textSpec, updateText } from "../../lib/textOps";
import { chooseEqual, withGap } from "./letterGapChoice";
import { layoutText, fontLetterGap } from "../../lib/textLayout";
import { loadFont } from "../../lib/fonts";
import { transformObject } from "../../lib/geometry";
import { gapsOf, outlineOf, signName, type GapLetter } from "./letterGap";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { planOf, satin, wireAppEngine } from "../font-creator/fontkit";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

declare const process: { cwd(): string };
const pub = existsSync("public") ? "public" : `${process.cwd()}/ui/public`;
globalThis.fetch = (async (u: unknown) => {
  const f = `${pub}/${String(u).replace(/^.*?(embroidery-fonts|fonts)\//, "$1/").split("?")[0]}`;
  return existsSync(f) ? new Response(readFileSync(f)) : new Response("", { status: 404 });
}) as typeof fetch;
serveOurFonts();

/** Module w (B49): a font from right to left of four letters made here (it was Ink/Stitch's hebrew_font_large): each a satin
 *  column, of its own width, as a bundled font has its letters. */
const RTL = ["ש", "ל", "ו", "ם"];
const rtlFont = () => {
  const names = new Set(RTL);
  const width: Record<string, number> = { "ש": 9, "ל": 7, "ו": 3, "ם": 8 };
  return { kind: "embroidery", key: "emb:rtl", name: "RTL", size: 10, minScale: 0.5, maxScale: 2, leading: 14, space: 4, advDefault: 9, adv: Object.fromEntries(RTL.map((c) => [c, width[c] + 1])), kerning: {}, letterCase: "", defaultGlyph: "", direction: "rtl", colors: ["#000000"], names, variant: "rtl", variants: ["rtl"], reversible: true, autoSatin: false, namesOf: () => names,
    glyph: async (n: string) => (names.has(n) ? { name: n, objects: [satin(`${n}0`, width[n] / 2, 0, width[n] / 2, -10, width[n])], colors: [0], width: width[n], minX: 0 } : null) } as unknown as Awaited<ReturnType<typeof loadFont>>;
};

const specOf = async (id: string, content: string, more: object = {}): Promise<TextSpec> => {
  const font = await loadFont(id);
  return { ...DEFAULT_TEXT, group: "g", content, font: font.key, size: font.kind === "embroidery" ? font.size : 20, anchor: [0, 0] as Vec2, thread: "t", borderThread: "t", ...more } as unknown as TextSpec;
};
const lay = async (s: TextSpec) => layoutText(s, await loadFont(s.font));
const lettersOf = (objs: DesignObject[], breaks: number[] = []): GapLetter[] => {
  const m = new Map<number, DesignObject[]>();
  for (const o of objs) m.set(o.text!.letter!, [...(m.get(o.text!.letter!) ?? []), o]);
  return [...m].sort((a, b) => a[0] - b[0]).map(([letter, os], i) => ({ letter, follows: i > 0 && !breaks.includes(letter), sign: signName(os[0].text!.glyph!), outline: os.flatMap(outlineOf), at: [0, 0] }));
};
const r2 = (v: number) => Math.round(v * 100) / 100;
const left = (objs: DesignObject[], n: number) => Math.min(...objs.filter((o) => o.text!.letter === n).flatMap((o) => outlineOf(o).flatMap((x) => x.pts.map((p) => p[0]))));
const json = (o: unknown) => JSON.stringify(o, (k, v) => (k === "id" || k === "nova" ? undefined : v));

void (async () => {
  await wireAppEngine();
  const words = [[OUR.base, "Tavola"], [OUR.lastra, "James"], [OUR.baseInclinato, "Rosa"], [OUR.terminale, "Hotel"]] as const;
  for (const [id, word] of words) {
    const s = await specOf(id, word);
    for (const gap of [1, 2, 4]) {
      const objs = await lay({ ...s, nova: { letterGap: gap } });
      const got = gapsOf(lettersOf(objs));
      // «ovoid»: a letter may be kept off by one before the last: then farther from the last
      check(got.length === word.length - 1 && got.every((g) => g >= gap - 0.05) && got.filter((g) => Math.abs(g - gap) <= 0.05).length >= got.length - 1, `dl.1 «${word}» at ${gap}: ${got.map(r2).join(" ")}`);
      if (gap !== 2) continue;
      const plan = (n: number) => {
        const p = planOf({ ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000" }], objects: objs.filter((o) => o.text!.letter === n).map((o) => ({ ...o, text: undefined })) } as unknown as StitchDocument) as unknown as { coords: ArrayLike<number>; flags: ArrayLike<number> };
        const out: Vec2[] = [];
        for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & 31)) out.push([p.coords[2 * i], p.coords[2 * i + 1]]);
        return out;
      };
      const [a, b] = [plan(1), plan(2)];
      let d = Infinity;
      for (const p of a) for (const q of b) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]));
      check(Math.abs(d - gap) < 0.5, `dl.2 «${word.slice(0, 2)}»: ${r2(d)} mm between the stitches, ${gap} asked`);
    }
  }

  // --- dl.3
  {
    const s = await specOf(OUR.lastra, "Lo l'Am ab");
    const [was, now] = [await lay(s), await lay({ ...s, nova: { letterGap: 1 } })];
    const n = [...new Map(was.map((o) => [o.text!.letter!, o.text!.glyph!]))].sort((a, b) => a[0] - b[0]);
    const step = (o: DesignObject[], i: number) => left(o, n[i][0]) - left(o, n[i - 1][0]);
    n.forEach(([, g], i) => {
      if (!i) return;
      const beside = i === 2 || i === 6 || signName(g) || signName(n[i - 1][1]);
      const same = Math.abs(step(was, i) - step(now, i)) < 0.01;
      if (beside) check(same, `dl.3 before «${g}» (${i + 1}): as the font has it`);
      else check(!same, `dl.3 before «${g}» (${i + 1}): moved`);
    });
  }

  // --- dl.4
  {
    const s = await specOf(OUR.lastra, "James", { nova: { letterGap: 1 } });
    const [a, b] = [await lay(s), await lay({ ...s, letterSpacing: 2 })];
    check([1, 2, 3, 4, 5].every((n) => Math.abs(left(b, n) - left(b, 1) - (left(a, n) - left(a, 1)) - 2 * (n - 1)) < 0.05), "dl.4 2 mm more by hand: 2 mm more at every letter");
    const end = (o: DesignObject[]) => Math.max(...o.flatMap((x) => x.paths.flatMap((p) => p.nodes.map((q) => q.p[0]))));
    const right = { ...s, align: "right" as const };
    check(Math.abs(end(await lay(right)) - end(await lay({ ...right, nova: undefined }))) < 0.05, "dl.4 aligned right: the end stays");
  }

  // --- dl.5
  for (const [id, word, want] of [[OUR.base, "Tavola", 1.1], [OUR.lastra, "James", 1.4]] as const) {
    const s = await specOf(id, word);
    const font = await loadFont(s.font);
    const got = await fontLetterGap(s, font);
    check(got !== null && Math.abs(got - want) <= 0.4, `dl.5 «${word}»: ${got} mm (between the stitches ${want})`);
    check((await fontLetterGap({ ...s, arc: 90, letterSpacing: 3, nova: { letterGap: 9 } }, font)) === got, `dl.5 «${word}»: the same with a spacing, an arc and a value`);
    check((await fontLetterGap({ ...s, content: "a ." }, font)) === null, "dl.5 no two letters side by side: nothing to say");
  }

  // --- dl.6
  {
    const s = await specOf(OUR.lastra, "James");
    const as = json(await lay(s));
    check(as === json(await lay({ ...s, nova: { ends: "font" } })), "dl.6 by the font: as before");
    for (const more of [{ arc: 90 }, { path: [[0, 0], [150, 20]] as Vec2[] }]) check(json(await lay({ ...s, ...more })) === json(await lay({ ...s, ...more, nova: { letterGap: 1 } })), `dl.6 ${Object.keys(more)[0]}: the font's distance`);
  }

  // --- dl.7
  {
    const s = await specOf(OUR.lastra, "James", { nova: { letterGap: 1.5 } });
    const large = (await lay(s)).map((o) => transformObject(o, [1.5, 0, 0, 1.5, 0, 0]));
    const again = await lay(large[0].text as TextSpec);
    check(large[0].text!.nova!.letterGap === 2.25 && [1, 2, 3, 4, 5].every((n) => Math.abs(left(large, n) - left(again, n)) < 0.5), "dl.7 one and a half times larger: the distance too, and the letters stay (the compensation does not grow)");
  }

  // --- dl.8
  {
    const s = await specOf("ttf:/fonts/Nunito-Variable.ttf", "HIT LV", { style: "fill" });
    const [o] = await lay({ ...s, nova: { letterGap: 1.5 } });
    const line = o.paths.map((sp, i) => ({ letter: i, follows: i !== 0 && i !== 3, sign: false, outline: [{ pts: [...sp.nodes.map((n) => n.p), sp.nodes[0].p], past: 0 }], at: [0, 0] as Vec2 }));
    const got = gapsOf(line);
    check(o.paths.length === 5 && got.length === 3 && got.every((g) => Math.abs(g - 1.5) < 0.05), `dl.8 outlines: ${got.map(r2).join(" ")}`);
    const h = { ...DEFAULT_TEXT, group: "g", content: "שלום", font: "emb:rtl", size: 10, anchor: [0, 0] as Vec2, thread: "t", borderThread: "t" } as unknown as TextSpec;
    const heb = await layoutText({ ...h, nova: { letterGap: 2 } }, rtlFont());
    const n = new Set(heb.map((x) => x.text!.letter)).size;
    // sewn from the right: the letters' numbers go from the left
    const g2 = gapsOf(lettersOf(heb));
    check(n === 4 && g2.length === 3 && g2.every((g) => Math.abs(g - 2) < 0.1), `dl.8 from right to left: ${g2.map(r2).join(" ")}`);
  }

  // --- dl.9
  {
    const s = await specOf(OUR.lastra, "James");
    useStore.setState({ doc: { ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000" }], objects: await lay(s) } as unknown as StitchDocument });
    await chooseEqual("g");
    await finishWriting();
    const gap = () => textSpec("g")?.nova?.letterGap;
    const start = gap();
    check(start === (await fontLetterGap(s, await loadFont(s.font))), `dl.9 «Uguale» starts from ${start} mm`);
    void updateText("g", { content: "Jill" });
    await finishWriting();
    check(textSpec("g")?.content === "Jill" && gap() === start, "dl.9 another text: the same distance");
    void updateText("g", { nova: withGap(textSpec("g")!.nova, undefined) });
    await finishWriting();
    const back = useStore.getState().doc.objects;
    const plain = await generateText({ ...s, content: "Jill" });
    check(gap() === undefined && back.length === plain.length && back.every((o, i) => Math.abs(o.paths[0].nodes[0].p[0] - plain[i].paths[0].nodes[0].p[0]) < 0.01), "dl.9 back to the font's: as written new");
  }
  done("letterGap");
})();
