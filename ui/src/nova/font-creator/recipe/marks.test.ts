// Module q (B122, B123): a column divided by the program is seen in the Font Creator, and only seen.
//   q.212 the marks: a line where the column divides, across it; the pieces numbered in their order, apart from each other
//   q.213 after an export to .nsd: how many letters, and in the open letter the line that says it; whole letters say nothing
//   q.214 a letter changed is no longer marked, changed back it is; the right-to-left version never
//   q.215 a font opened again: marked as at the last export; nothing of it in the font's own files

import { check, done } from "../../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../../core/i18n";
import { useStore } from "../../../store";
import type { DesignObject, Vec2 } from "../../../types";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { FontCreatorPanel } from "../FontCreatorPanel";
import { memStore, satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont } from "../model";
import { closeCell, exportNsd, goTappa, openCell, openDivided, openSaved, saveCurrent, session, setFontStore, setRecipeRunner, startFont } from "../session";
import { fontRecipes, lettersToPrepare, type Kept } from "./fontRecipes";
import { recipeInput } from "./input";
import { dividedLetters, marksOf, stretchesOf } from "./marks";
import type { RouteStep } from "./types";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b}`);
};
const html = () => renderToStaticMarkup(createElement(FontCreatorPanel));

(async () => {
  setLanguage("it");
  await wireAppEngine();

  // q.212
  const H = (): DesignObject[] => [satin("a", 1, 0, 1, -15, 2), satin("b", 1, -7.5, 9, -7.5, 1.6), satin("c", 9, 0, 9, -15, 2)];
  const steps: RouteStep[] = [
    { object: "a", start: [1, 0], end: [1, -7.5], span: { from: [1, 0], to: [1, -7.5] } },
    { object: "a", start: [1, -15], end: [1, -7.5], span: { from: [1, -15], to: [1, -7.5] } },
    { object: "b", start: [1, -7.5], end: [9, -7.5] },
    { object: "c", start: [9, -15], end: [9, 0] },
  ];
  const m = marksOf({ objects: H(), steps });
  const [l, r] = [...m.joints[0]].sort((p, q) => p[0] - q[0]);
  check(m.joints.length === 1 && l[0] < 0 && r[0] > 2 && Math.abs(l[1] + 7.5) < 0.1 && Math.abs(r[1] + 7.5) < 0.1, `q.212 one line, across the column and a little beyond (${JSON.stringify(m.joints)})`);
  const near = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.1;
  check(near(m.numbers[0], [1, -3.75]) && near(m.numbers[1], [1, -11.25]) && near(m.numbers[2], [5, -7.5]) && near(m.numbers[3], [9, -7.5]), `q.212 the numbers on the pieces, in order (${JSON.stringify(m.numbers)})`);
  const cross = marksOf({ objects: [satin("a", 0, 0, 8, -12, 1.5), satin("b", 8, 0, 0, -12, 1.5)], steps: [{ object: "a", start: [0, 0], end: [8, -12] }, { object: "b", start: [8, 0], end: [0, -12] }] });
  check(Math.hypot(cross.numbers[0][0] - cross.numbers[1][0], cross.numbers[0][1] - cross.numbers[1][1]) > 2.5, "q.212 two columns that cross: the numbers are not one over the other");
  same("q.212 how many columns, and in how many stretches", [stretchesOf(steps), stretchesOf(steps.slice(2))], [{ columns: 1, times: 2 }, { columns: 0, times: 1 }]);
  const f = newFont();
  f.info = { ...f.info, name: "Colonne", font_license: "OFL" };
  // the bar from the side of the first post: whole, a letter that leaves thread in sight
  const under = (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, pullComp: 0.4, contourUnderlay: true, centerWalk: false } }) as DesignObject;
  const whole = [satin("a", 2.17, 0, 2.17, -15, 2.1), satin("b", 3.21, -8, 10.78, -8, 1.76), satin("c", 11.82, -15, 11.82, 0, 2.1)].map(under);
  f.glyphs = { H: { ...emptyGlyph(), status: "done", objects: whole }, I: { ...emptyGlyph(), status: "done", objects: [satin("i", 1, 0, 1, -15, 2)] } };
  same("q.212 a column only left short is not divided: no mark", dividedLetters(f, { H: [{ ...steps[0], span: { ...steps[0].span!, to: [1, -14], toPairs: 1 } }, ...steps.slice(2)] }), {});

  // q.213
  const store = memStore();
  setFontStore(() => store);
  setRecipeRunner(async (input, kept) => fontRecipes(input, optimizerEngine(), kept));
  startFont(f);
  await saveCurrent();
  const before = new Map([...store.files].map(([k, v]) => [k, v.slice().join()]));
  goTappa("letters");
  openCell("H");
  check(openDivided() === null && !html().includes("k.stretches"), "q.213 before an export nothing is known, and nothing is said");
  closeCell();
  goTappa("save");
  // here there is no window to save the file in (interfaccia.mjs does it in the program): what was computed stays by the font
  await exportNsd();
  await openSaved("Colonne");
  for (let i = 0; i < 100 && !Object.keys(session().divided ?? {}).length; i++) await new Promise((ok) => setTimeout(ok, 20));
  same("q.213 the letter divided", Object.keys(session().divided ?? {}), ["H"]);
  const kept = JSON.parse(new TextDecoder().decode(store.files.get("FONT/Colonne/font-recipes.json")!)) as Kept;
  same("q.215 opened again: nothing to compute again", await lettersToPrepare(recipeInput(session().font), kept), []);
  goTappa("save");
  Object.assign(session(), { exported: { font: session().font, letters: 2, cut: [], fine: [], apart: [], none: [], lost: [], divided: ["H"] } });
  check(html().includes("Lettere cucite in più volte: 1"), "q.213 how many, after the export");
  goTappa("letters");
  openCell("I");
  check(openDivided() === null && !html().includes("k.stretches"), "q.213 a whole letter says nothing");
  openCell("H");
  const said = html();
  check(!!openDivided() && said.includes("Questa colonna si cuce in due volte, così la lettera non ha tagli."), "q.213 the open letter says it");
  const own = marksOf(openDivided()!);
  check(own.joints.length === 1 && own.numbers.length === openDivided()!.steps.length, "q.213 its marks");
  const part = said.slice(said.indexOf('data-nova-anchor="k.stretches"')).split("</p>")[0];
  check(!part.includes("<button") && !part.includes("<input"), "q.213 only to look at: nothing to choose");

  // q.214
  const doc = useStore.getState().doc;
  useStore.getState().set({ doc: { ...doc, objects: doc.objects.slice(0, 2) } });
  closeCell();
  openCell("H");
  check(openDivided() === null, "q.214 changed: no longer marked");
  useStore.getState().set({ doc });
  closeCell();
  openCell("H");
  check(openDivided() !== null, "q.214 as it was again: marked");
  openCell("H", "rtl");
  check(openDivided() === null, "q.214 the right-to-left version: never");
  closeCell();

  // q.215
  same("q.215 the font's own files are the same bytes", [...before].filter(([k, v]) => store.files.get(k)?.slice().join() !== v).map(([k]) => k), []);
  startFont(newFont());
  same("q.215 another font: none", session().divided, {});
  await saveCurrent();
  await openSaved("Colonne");
  for (let i = 0; i < 100 && !Object.keys(session().divided ?? {}).length; i++) await new Promise((ok) => setTimeout(ok, 20));
  openCell("H");
  check(openDivided() !== null, "q.215 opened again: marked as at the last export");
  closeCell();

  done("marks");
})();
