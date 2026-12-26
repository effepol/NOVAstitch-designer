// Module q (B71, PR 7): the last step and the open letter.
//   q.140 the letters' way after an export: how many, the ones to look at; a changed font: no longer shown
//   q.142 the same for the whole font, before sharing it
//   q.141 who chooses the start and the end of a letter: a point set is mine, until «Automatico»; without a point, the program

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../core/i18n";
import type { DesignObject, StitchDocument } from "../../types";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { run, satin, wireAppEngine } from "./fontkit";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { planWith } from "../optimizer/stradaAEngine";
import { handEnds } from "./recipe/hand";
import { emptyGlyph, newFont, type FontProject, type GlyphEntry } from "./model";
import { exportedOf, goTappa, openCell, session, setFreeEnds, startFont } from "./session";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b}`);
};
const html = () => renderToStaticMarkup(createElement(FontCreatorPanel));
const entry = (objects: DesignObject[]): GlyphEntry => ({ ...emptyGlyph(), status: "doing", objects });
const two = [satin("a", 1, 0, 1, -15, 2), satin("b", 1, -7, 8, -7, 1.6)];

(async () => {
setLanguage("it");
await wireAppEngine();
const f: FontProject = newFont();
f.info = { ...f.info, name: "Prova", font_license: "OFL" };
f.glyphs = {
  A: entry(two),
  B: entry(two),
  C: entry(two),
  D: entry([two[0], { ...run("r", [[1, -7], [2, -7]]), start: [1, -7] } as DesignObject, two[1]]),
  // two columns that meet at their ends; two that stand apart
  N: entry([satin("a", 1, -15, 5, 0, 2), satin("b", 5, 0, 9, -15, 2)]),
  colon: entry([satin("a", 1, 0, 1, -2, 2), satin("b", 1, -9, 1, -11, 2)]),
  I: entry([satin("i", 1, 0, 1, -15, 2)]),
  S: entry([{ ...two[0], start: [1, 0] } as DesignObject, two[1]]),
};
f.glyphs.D.objects = [{ ...run("r", [[1, -7], [1.5, -7]]), start: [1, -7] } as DesignObject, ...two];

// --- q.140
const steps = [{ object: "a", start: [1, 0], end: [1, -15] }] as never;
// a plan with thread over the letter, or without
const planOf = (doc: StitchDocument, eng = optimizerEngine()) => Promise.resolve(planWith(eng, doc));
const x = await exportedOf(f, { steps: { A: steps, S: steps, D: steps }, others: {}, divided: {}, more: {}, cuts: { B: ["a"] } }, planOf);
same("q.140 with their way (one piece alone too), to cut, without, with a point that can't be kept", [x.letters, x.cut, x.none, x.fine, x.apart, x.lost], [4, ["B"], ["C"], ["N"], ["colon"], ["D"]]);
startFont(f, "FONT/Prova");
goTappa("save");
check(!html().includes('data-nova-anchor="k.exported"'), "q.140 nothing exported: nothing said");
Object.assign(session(), { exported: { ...x, font: session().font } });
const out = html();
check(["Font esportato", "Lettere con il loro percorso: 4.", "queste lettere si cuciono nel modo normale", "Vanno già bene così, senza un percorso apposta: N", "A pezzi staccati, fra i quali il filo si taglia: colon"].every((s) => out.includes(s)), "q.140 the outcome in the panel");
check(["Il tuo lavoro", "Da condividere: NOVAstitch", "Da condividere: Ink/Stitch", "Chi preme Ottimizza ricalcola tutto da capo, anche gli inizi e le fini messi a mano"].every((s) => out.includes(s)), "q.140 the three parts, and what Ottimizza does");

// --- q.141
goTappa("letters");
openCell("S");
/** For the start and the end: whose it is. */
const whose = () => [...html().split('data-nova-anchor="k.ends"')[1].matchAll(/<button class="(on)?"( disabled="")?[^>]*>(Mess[oa] da me|Automatic[oa])</g)].map((m) => `${m[3]}${m[1] ? " ●" : ""}${m[2] ? " spento" : ""}`);
same("q.141 the start set on the letter is mine; the end has no point", whose(), ["Messo da me ●", "Automatico", "Messa da me spento", "Automatica ●"]);
setFreeEnds(["start"], true, ["S"]);
same("q.141 «Automatico»: the program chooses", whose().slice(0, 2), ["Messo da me", "Automatico ●"]);
check(!!session().font.glyphs.S.objects[0].start, "q.141 …and the point is still there to go back to");
setFreeEnds(["start"], false, ["S"]);
same("q.141 back to mine", whose().slice(0, 2), ["Messo da me ●", "Automatico"]);
/** The whole font's: which one is on, and the letters whose points stay. */
const all = () => [/<button class="on"[^>]*>(Messi da me|Automatici)</.exec(html().split('data-nova-anchor="k.allEnds"')[1] ?? "")?.[1], Object.entries(session().font.glyphs).filter(([, g]) => handEnds(g).start || handEnds(g).lost.length).map(([c]) => c).join("")];
goTappa("save");
same("q.142 the whole font: the points on the letters stay, and it is said", [all(), html().includes("Punti che restano dove sono: 2.")], [["Messi da me", "DS"], true]);
check(html().includes("con i tuoi inizi e le tue fini"), "q.142 …and what the file holds says so");
setFreeEnds(["start", "end"], true);
check(!html().includes("con i tuoi inizi") && html().includes("scelti dal programma"), "q.142 …it follows the choice");
same("q.142 «Automatici»: none stays", all(), ["Automatici", ""]);
setFreeEnds(["start", "end"], false, ["S"]);
same("q.142 one letter back to mine: neither is on", all(), [undefined, "S"]);
setFreeEnds(["start", "end"], false);
same("q.142 all back", all(), ["Messi da me", "DS"]);
same("q.140 a changed font: its outcome is gone", (goTappa("save"), html().includes('data-nova-anchor="k.exported"')), false);
done("the font's window (PR 7)");
})();
