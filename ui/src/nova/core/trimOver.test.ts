// NOVAstitch (module 0, rev 2553): «Rasafilo oltre» of a lettering.
//   ro.1 the letters are the same whatever the length; no trim and no minimum jump is written on them
//   ro.2 on the plan: within the lettering no thread over nothing longer than the length, no trim of a shorter one
//   ro.3 the length of the design (3 mm) chosen, in a font whose pieces have no minimum jump: the same stitches as «Automatico»
//        the join a font writes between two letters does not hide the length; the person's does, and so do those inside a letter
//   ro.4 «Ottimizza disegno» does not look at it: the same design as without it, and read again by the engine with the
//        length still written it sews the same; the design changes even when no route is better
//   ro.5 edited afterwards: not made, the design is locked whole (B137); a locked lettering keeps it through «Ottimizza»; «De-ottimizza» brings it back
import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { finishWriting, textSpec, updateText } from "../../lib/textOps";
import { loadFont } from "../../lib/fonts";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { planOf, run, wireAppEngine } from "../font-creator/fontkit";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { deoptimizeDesign } from "../optimizer/deoptimize";
import { atRest, withOwnTrim, withTrimOver } from "./trimOver";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

declare const process: { cwd(): string };
const pub = existsSync("public") ? "public" : `${process.cwd()}/ui/public`;
globalThis.fetch = (async (u: unknown) => {
  const f = `${pub}/${String(u).replace(/^.*?(embroidery-fonts|fonts)\//, "$1/").split("?")[0]}`;
  return existsSync(f) ? new Response(readFileSync(f)) : new Response("", { status: 404 });
}) as typeof fetch;
serveOurFonts();

const THREAD = { id: "t", name: "", color: "#000000", brand: "", code: "" };
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [THREAD], objects }) as StitchDocument;
const specOf = async (id: string, content: string, trimOver?: number): Promise<TextSpec> => {
  const font = await loadFont(id);
  return { ...DEFAULT_TEXT, group: "g", content, font: font.key, size: font.kind === "embroidery" ? font.size : 20, anchor: [0, 0] as Vec2, thread: "t", borderThread: "t", ...(trimOver === undefined ? {} : { nova: { trimOver } }) } as unknown as TextSpec;
};
type Link = { kind: string; visible: boolean; start: Vec2; end: Vec2 };
type Plan = { coords: ArrayLike<number>; flags: ArrayLike<number>; links?: Link[]; stats: { trims: number } };
const plan = (d: StitchDocument) => planOf(d) as unknown as Plan;
const sewn = (d: StitchDocument) => { const p = plan(d); return JSON.stringify([Array.from(p.coords), Array.from(p.flags)]); };
const drawn = (objs: DesignObject[]) => JSON.stringify(objs, (k, v) => (k === "id" || k === "text" || k === "minJump" || k === "nova" ? undefined : v));
const bare = (objs: DesignObject[]) => JSON.stringify(objs.map((o) => (o.text ? { ...o, text: { ...o.text, nova: undefined } } : o)), (k, v) => (k === "id" || k === "pieceIds" || k === "linkIds" || k === "visitOf" ? undefined : v));
const gapOf = (l: Link) => Math.hypot(l.end[0] - l.start[0], l.end[1] - l.start[1]);

void (async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  for (const [id, word] of [[OUR.base, "Tavola"], [OUR.lastra, "James"], [OUR.risacca, "Rosa"]] as const) {
    const auto = await generateText(await specOf(id, word));
    const trims: number[] = [];
    for (const over of [1, 3, 8, 50]) {
      const objs = await generateText(await specOf(id, word, over));
      check(drawn(objs) === drawn(auto) && objs.every((o) => o.minJump === undefined && o.text?.nova?.trimOver === over), `ro.1 «${word}» at ${over}: the letters of «Automatico»`);
      const p = plan(docOf(objs)), links = p.links ?? [];
      const long = links.filter((l) => l.kind === "sew" && l.visible && gapOf(l) > over + 1e-6), short = links.filter((l) => l.kind === "trim" && gapOf(l) <= over);
      check(links.length > 0 && !long.length && !short.length, `ro.2 «${word}» at ${over}: ${p.stats.trims} trims, ${long.length} longer sewn, ${short.length} shorter trimmed`);
      trims.push(p.stats.trims);
    }
    check(trims.every((n, i) => !i || n <= trims[i - 1]) && trims[0] > trims[3], `ro.2 «${word}»: trims at 1, 3, 8, 50 mm: ${trims.join(" ")}`);
    const free = auto.map((o) => { const { minJump: _m, ...rest } = o; void _m; return rest as DesignObject; });
    check(sewn(docOf(free)) === sewn(docOf(await generateText(await specOf(id, word, 3)))), `ro.3 «${word}»: 3 mm chosen is the design's rule`);
  }

  {
    const line = (id: string, x: number, letter: number, link?: "join") => ({ ...run(id, [[x, 0], [x + 5, 0]]), thread: "t", text: { group: "g", content: "ab", letter }, ...(link ? { link } : {}) }) as unknown as DesignObject;
    const two = [line("a1", 0, 1, "join"), line("a2", 5, 1, "join"), line("b", 12, 2)];
    const cut = (trimOver: number, more: object = {}) => {
      const o = withOwnTrim(two, { nova: { trimOver, ...more } } as unknown as TextSpec);
      return [plan(docOf(o)).stats.trims, o.map((x) => x.link ?? "-").join(" ")].join(" ");
    };
    check(cut(1) === "2 join - -" && cut(3) === "1 join - -" && cut(1, { link: "join" }) === "1 join join -", `ro.3 two letters 2 mm apart, joined by the font: ${cut(1)} | ${cut(3)} | chosen ${cut(1, { link: "join" })}`);
  }

  // --- ro.4, ro.5
  const P = { rounds: 60, tries: 100 };
  for (const over of [1, 12]) {
    const with_ = docOf(await generateText(await specOf(OUR.base, "Ta", over)));
    const without = { ...with_, objects: with_.objects.map((o) => ({ ...o, text: { ...o.text!, nova: withTrimOver(o.text!.nova, undefined) } })) } as StitchDocument;
    const a = stradaAAnswer(eng, { doc: with_, params: P }), b = stradaAAnswer(eng, { doc: without, params: P });
    const best = b.report.verdict.keep === "after" ? b.doc : without;
    check(a.report.verdict.keep === "after" && bare(a.doc.objects) === bare(best.objects), `ro.4 at ${over}: the design of «Automatico»`);
    check(a.doc.objects.filter((o) => o.text).every((o) => o.text!.nova!.trimOver === over && o.text!.nova!.trimOverRests === true), `ro.4 at ${over}: still written, at rest`);
    check(sewn(a.doc) === sewn(best), `ro.4 at ${over}: read again by the engine, the same stitches`);
    check(a.report.before.trims === plan(with_).stats.trims || a.report.before.trims !== b.report.before.trims, `ro.4 at ${over}: before, the design as it was: ${a.report.before.trims} trims, ${b.report.before.trims} without`);
    check(JSON.stringify(deoptimizeDesign(a.doc).objects) === JSON.stringify(with_.objects), `ro.5 at ${over}: «De-ottimizza» brings the length back`);

    useStore.setState({ doc: a.doc });
    await updateText("g", { letterSpacing: 1 });
    await finishWriting();
    // B137 (rev 2935): an optimized lettering is locked whole: the edit is not made, the length stays at rest
    check(JSON.stringify(useStore.getState().doc.objects) === JSON.stringify(a.doc.objects) && textSpec("g")?.nova?.trimOver === over && textSpec("g")?.nova?.trimOverRests === true, `ro.5 at ${over}: optimized, the edit is not made (B137), still at rest (${JSON.stringify(textSpec("g")?.nova)})`);

    const locked = docOf(with_.objects.map((o) => ({ ...o, locked: true })));
    check(atRest(locked) === locked && atRest(without) === without, `ro.5 at ${over}: a locked lettering, or none with a length: the same design`);
  }
  done("rasafilo oltre");
})();
