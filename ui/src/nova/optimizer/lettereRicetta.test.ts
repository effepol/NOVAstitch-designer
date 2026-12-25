// Module r (rev 2523, board B104, with module q): «Ottimizza disegno» on a lettering whose letters are sewn by their
// font's recipe starts from the letters as the font alone sews them, and compares with those.
// - lr.1 the same result, object by object, as on the same lettering without the recipe; the plan too;
// - lr.2 without a recipe nothing says so, and the net compares with the design drawn, as before;
// - lr.3 no object it writes keeps nova.letterPiece (visits, passages, a letter that could not be told);
// - lr.4 «De-ottimizza» gives back the lettering with its recipe;
// - lr.6 the group's route («fratello minore») on a recipe's pieces: its passages are no pieces, its columns still are;
// - lr.5 the route no better than the letters without the recipe: those stay, and the message says it.

import { check, done } from "../core/testkit";
import type { EmbroideryFont, EmbroideryGlyph } from "../../lib/fonts";
import type { TextSpec } from "../../lib/text";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { satin } from "../font-creator/fontkit";
import { forgetMeasures, measuredPass } from "../font-creator/recipe/measured";
import { withoutRecipe } from "../font-creator/recipe/without";
import type { RouteStep } from "../font-creator/recipe/types";
import { deoptimizeDesign } from "./deoptimize";
import { groupRoute } from "./gruppo";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { stradaAText, type StradaAReport } from "./stradaAClient";

// an H: two posts and a bar; the recipe sews left post, bar, right post
const H = (): DesignObject[] => [satin("l", 0.8, 0, 0.8, -10, 1.6), satin("r", 6.8, 0, 6.8, -10, 1.6), satin("b", 0.8, -5, 6.8, -5, 1.6)];
const routeH: RouteStep[] = [
  { object: "l", start: [0.8, 0], end: [0.8, -10] },
  { object: "b", start: [0.8, -5], end: [6.8, -5], via: [[0.8, -10], [0.8, -5]] },
  { object: "r", start: [6.8, -10], end: [6.8, 0], via: [[6.8, -5], [6.8, -10]] },
];
// a post alone, turned round by its recipe
const post: Partial<EmbroideryGlyph> = { objects: [satin("p", 0.8, 0, 0.8, -10, 1.6)], width: 1.6 };
const glyphs = (recipe: boolean): Record<string, Partial<EmbroideryGlyph>> => ({
  H: { objects: H(), width: 7.6, ...(recipe ? { route: routeH } : {}) },
  I: { ...post, ...(recipe ? { route: [{ object: "p", start: [0.8, -10], end: [0.8, 0] }] as RouteStep[] } : {}) },
});
const font = (recipe: boolean): EmbroideryFont => {
  const g = glyphs(recipe), names = new Set(Object.keys(g));
  return {
    kind: "embroidery", key: "emb:r", name: "R", size: 10, minScale: 0.5, maxScale: 2, leading: 18, space: 4, advDefault: 9, adv: {}, kerning: {}, letterCase: "", defaultGlyph: "", direction: "ltr",
    colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true, autoSatin: false, namesOf: () => names,
    glyph: async (name: string) => (g[name] ? { name, colors: g[name].objects!.map(() => 0), minX: 0, ...g[name] } : null),
  } as unknown as EmbroideryFont;
};
const nothing = { coords: new Float32Array(), flags: new Uint8Array(), objects: new Uint32Array(), threads: [], stats: {}, basting: null, links: [] } as unknown as PlanData;
async function lay(recipe: boolean, content: string): Promise<StitchDocument> {
  const spec = { group: "g", content, font: "emb:r", size: 10, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t1", borderThread: "t1" } as unknown as TextSpec;
  const places = new Map<number, LetterPlace>(), laid = await layoutText(spec, font(recipe), places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const renamed = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  // the recipes are kept whatever the engine measures (module q's own tests try the choice)
  forgetMeasures();
  const objects = await measuredPass(spec, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters: renamed }, async () => nothing);
  forgetMeasures();
  return { ...emptyDoc(), threads: [{ id: "t1", name: "Nero", color: "#000000", brand: "", code: "" }], objects } as StitchDocument;
}
const eng = optimizerEngine();
const go = (doc: StitchDocument) => stradaAAnswer(eng, { doc, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: StradaAReport };
const written = (d: StitchDocument) => d.objects.filter((o) => o.nova?.letterPiece).length;
/** Equal but for the last digits a letter's points lose going through its place and back. */
const round = (_: string, v: unknown) => (typeof v === "number" ? +v.toFixed(6) + 0 : v);
const text = (x: unknown) => JSON.stringify(x, round);

(async () => {
  for (const word of ["HH", "HIH"]) {
    const [recipe, plain] = [await lay(true, word), await lay(false, word)];
    const [a, b] = [go(recipe), go(plain)];
    const objs = b.report.verdict.keep === "after" ? b.doc.objects : plain.objects;
    check(written(recipe) > 0 && text(a.doc.objects) === text(objs), `lr.1 ${word}: the same objects (${a.doc.objects.length} and ${objs.length})`);
    const [pa, pb] = [planWith(eng, a.doc), planWith(eng, { ...plain, objects: objs })];
    check(pa.coords.length === pb.coords.length && pa.coords.every((v, i) => Math.abs(v - pb.coords[i]) < 1e-3), `lr.1 ${word}: the same plan (${pa.coords.length / 2} and ${pb.coords.length / 2} points)`);
    check(withoutRecipe(plain) === plain && b.report.verdict.letters === undefined && a.report.verdict.letters === true, `lr.2 ${word}: only the recipe's one says it (${text(b.report.verdict)}; ${text(a.report.verdict)})`);
    check(written(a.doc) === 0 && a.report.verdict.keep === "after", `lr.3 ${word}: nothing of the recipe left (${written(a.doc)})`);
    check(text(deoptimizeDesign(a.doc).objects) === text(recipe.objects), `lr.4 ${word}: De-ottimizza gives the lettering with its recipe`);
  }
  {
    // a piece deleted by the user: that letter goes in as it is
    const whole = await lay(true, "HH"), d = { ...whole, objects: whole.objects.filter((o) => o.id !== "x1") }, left = written(withoutRecipe(d));
    const a = go(d);
    check(left > 0 && (a.report.verdict.by === undefined || written(a.doc) === 0), `lr.3 a letter that can't be told (${left} pieces with it): ${written(a.doc)} after the route (${text(a.report.verdict)})`);
  }
  {
    const d = await lay(true, "I"), a = go(d);
    check(written(d) > 0 && !a.report.verdict.by && text(a.doc.objects) === text(withoutRecipe(d).objects), `lr.5 one post: the letter without its recipe stays (${text(a.report.verdict)})`);
    check(stradaAText(a.report).includes("recipe"), `lr.5 the message says it: ${stradaAText(a.report)}`);
  }
  {
    const d = await lay(true, "H"), ids = d.objects.filter((o) => o.stitch.type === "satin").map((o) => o.id);
    const r = groupRoute(d, ids, eng), made = (r?.objects ?? []).filter((o) => /-rp\d+$/.test(o.id));
    check(made.length > 0 && made.every((o) => !o.nova?.letterPiece) && r!.objects.some((o) => o.nova?.letterPiece), `lr.6 ${made.length} passages, ${made.filter((o) => o.nova?.letterPiece).length} with the recipe's mark`);
  }
  done("lettereRicetta");
})();
