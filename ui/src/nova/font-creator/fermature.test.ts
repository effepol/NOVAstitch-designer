// Module k (Font Creator): a lettering locks only where a trim is (rev 1988 point 6, the human decision-maker).
// Saving a font writes a forced lock on the last object of every glyph (protect.ts, as Ink/Stitch's own
// fonts); the lettering «a rami» pass leaves it in the font, as it does the font's minimum jump (k.68).
// k.69 a glyph as saved keeps its forced lock on the last object; the letters of a lettering placed in a
//      design carry none (nor the links between them); the lettering GRAND / HOTEL / DE LA / MILAN in AGS
//      Garamond (capitals 7.57 mm, line spacing 0.8), with the font's S/E and with «nearest»: no object
//      with a forced lock

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject } from "../../types";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { install } from "./install";
import { wireAppEngine } from "./fontkit";
import { laidLettering } from "./letteringFixture";
import { letteringPass, lettersOf } from "./lettering";
import { protectGlyph } from "./protect";
import { OUR, serveOurFonts } from "./ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts(undefined, { list: false });

(async () => {
  // each letter as the font saved it: the protections, the forced lock on its last object
  const laid = laidLettering("ciao");
  const saved = lettersOf(laid.objs)!.flatMap((l) => protectGlyph(l.objs).map((o, i) => ({ ...o, id: l.objs[i].id, text: l.objs[i].text }) as DesignObject));
  const font = lettersOf(saved)!;
  check(font.every((l) => l.objs.map((o) => !!o.forceLock).join() === l.objs.map((_, i) => i === l.objs.length - 1).join()), "k.69 the font as saved: the forced lock on each glyph's last object, on that one only");
  const out = letteringPass(laid.spec, saved).objs;
  check(out.length > saved.length && out.every((o) => o.forceLock === undefined), `k.69 the lettering placed, the links too: no forced lock of the font (${out.filter((o) => o.forceLock !== undefined).length} with one)`);
  check(saved.filter((o) => o.forceLock).length === font.length, "k.69 …the font's objects themselves unchanged (the pass copies them)");

  install();
  await wireAppEngine();
  for (const ends of ["font", "near"] as const) {
    const spec = { ...DEFAULT_TEXT, group: "g", content: "GRAND\nHOTEL\nDE LA\nMILAN", font: OUR.base, size: 7.57, lineSpacing: 0.8, letterSpacing: 0, align: "center", anchor: [0, 0], thread: "t1", borderThread: "t1", nova: { ends } } as unknown as TextSpec;
    const objs = await generateText(spec);
    check(objs.length > 0 && objs.every((o) => !o.forceLock), `k.69 «${ends}»: no forced lock on the Garamond lettering (${objs.filter((o) => o.forceLock).length} objects with one)`);
  }
  done("a lettering locks only where a trim is, not on the font's forced lock (k.69)");
})();
