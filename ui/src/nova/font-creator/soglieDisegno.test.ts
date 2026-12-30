// Module k (Font Creator): a lettering follows the design's thresholds of connections, not the font's
// «Minimum jump» (the human decision-maker, 07/12). Saving a font writes minJump 3 on every glyph object
// (protect.ts, as Ink/Stitch's own fonts); the lettering «a rami» pass leaves it in the font.
// k.68 the letters of a lettering carry no minJump of the font (the other protections stay); one set on
//      the whole lettering by hand stays when it is laid out again (module 0's carryOver); the lettering
//      GRAND / HOTEL / DE LA / MILAN in AGS Garamond (capitals 7.57 mm, line spacing 0.8), with the font's
//      S/E and with «nearest»: no object with a minJump; with module 0's thresholds, no connection up to
//      the sewing distance trimmed

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { carryOver } from "../../lib/textSettle";
import { emptyDoc } from "../../store";
import { install } from "./install";
import { planOf, wireAppEngine } from "./fontkit";
import { laidLettering } from "./letteringFixture";
import { letteringPass } from "./lettering";
import { PROTECTIONS } from "./protect";
import { OUR, serveOurFonts } from "./ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts(undefined, { list: false });

const threads = [{ id: "t1", name: "x", color: "#000000", brand: "", code: "" }];
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads, objects }) as unknown as StitchDocument;
const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

(async () => {
  // the font's protections on every glyph object, as saved
  const laid = laidLettering("ciao");
  const saved = laid.objs.map((o) => ({ ...o, minJump: PROTECTIONS.minJump, minStitch: PROTECTIONS.minStitch }) as DesignObject);
  const out = letteringPass(laid.spec, saved).objs;
  check(out.length > saved.length && out.every((o) => o.minJump === undefined), `k.68 the lettering's objects, the links too: no minJump of the font (${out.filter((o) => o.minJump !== undefined).length} with one)`);
  check(out.filter((o) => !/-(ltr|rtl)\d+$/.test(o.id)).every((o) => o.minStitch === PROTECTIONS.minStitch), "k.68 …the font's other protections stay");

  const byHand = out.map((o) => ({ ...o, minJump: 5 }));
  const again = carryOver(byHand, out, letteringPass(laid.spec, saved).objs);
  check(again.every((o) => o.minJump === 5), "k.68 a minJump set on the whole lettering by hand stays when it is laid out again");

  install();
  await wireAppEngine();
  // the thresholds of module 0 (sewn through up to «sewThrough», 3 mm); before them a short connection
  // that would show is trimmed whatever its length, so only then is there nothing to check here
  const sewThrough = (docOf([]).machine as { sewThrough?: number }).sewThrough;
  for (const ends of ["font", "near"] as const) {
    const spec = { ...DEFAULT_TEXT, group: "g", content: "GRAND\nHOTEL\nDE LA\nMILAN", font: OUR.base, size: 7.57, lineSpacing: 0.8, letterSpacing: 0, align: "center", anchor: [0, 0], thread: "t1", borderThread: "t1", nova: { ends } } as unknown as TextSpec;
    const objs = await generateText(spec);
    check(objs.length > 0 && objs.every((o) => o.minJump === undefined), `k.68 «${ends}»: Garamond's minJump 3 not on the lettering (${objs.filter((o) => o.minJump !== undefined).length} objects with one)`);
    if (sewThrough === undefined) continue;
    const short = (planOf(docOf(objs)).links ?? []).filter((k) => !k.manual && k.kind === "trim" && dist(k.start, k.end) < sewThrough - 0.3);
    check(!short.length, `k.68 «${ends}»: no connection under ${sewThrough} mm trimmed (${short.map((k) => dist(k.start, k.end).toFixed(1)).join(", ")})`);
  }
  done("a lettering follows the design's thresholds, not the font's minimum jump (k.68)");
})();
