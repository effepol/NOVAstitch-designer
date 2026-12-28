// Module r (rev 2523, board B104, with module q): «Ottimizza disegno» on a lettering whose letters are sewn by their
// font's recipe starts from the letters as the font alone sews them; the lettering in front of the user is a candidate too
// (rev 2556, board B119): the best whole design wins, one choice a lettering.
// - lr.1 the route wins: the same result, object by object, as on the same lettering without the recipe; the plan too;
// - lr.2 without a recipe nothing says so, and the net compares with the design drawn, as before;
// - lr.3 no object it writes keeps nova.letterPiece (visits, passages, a letter that could not be told);
// - lr.4 «De-ottimizza» gives back the lettering with its recipe;
// - lr.6 the group's route («fratello minore») on a recipe's pieces: its passages are no pieces, its columns still are;
// - lr.5 nothing better than the lettering with its recipe: it stays, recipe and all;
// - lr.7 it stays too when the route is better than the clean letters but worse than it, alone and among other objects,
//   which are optimized all the same; two letterings: one choice each. Never worse than the design drawn;
// - lr.8 the route starts from the lettering in front of the user too (rev 2565, board B122): AGS Garamond's «aco», with a
//   recipe of its own, leaves less thread in sight that way than from the clean letters;
// - lr.9 a column the recipe sews in two stretches enters the route whole, once (it was sewn whole twice); one of them
//   changed: both stay as they are, locked; the lettering whole, given back by «Ottimizza», is sewn once. The same for
//   stretches with nothing of a recipe on them;
// - lr.10 the guard (contaColonne.ts): a stretch sewn twice, or missing, is a red; the column sewn otherwise is not;
// - lr.11 «Ottimizza» on a lettering it has optimized already, with its font's letters at hand, never sews it twice (rev
//   2809: AGS Garamond's «HOTEL» went from 2697 points to 3801).

// - lr.12 a lettering the user holds (locked, «Non ottimizzare») is not made again from its font's letters.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { loadFont, type EmbroideryFont, type EmbroideryGlyph } from "../../lib/fonts";
import type { TextSpec } from "../../lib/text";
import { FLAG, type DesignObject, type PlanData, type StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { satin, wireAppEngine } from "../font-creator/fontkit";
import { forgetMeasures, measuredPass } from "../font-creator/recipe/measured";
import { withoutRecipe } from "../font-creator/recipe/without";
import type { RouteStep } from "../font-creator/recipe/types";
import { columnsWhole } from "./colonneDivise";
import { countedOdd } from "./contaColonne";
import { deoptimizeDesign } from "./deoptimize";
import { groupRoute } from "./gruppo";
import { optimizerEngine } from "./optimizerEngine";
import { machineOf, overMaxOf } from "./doc";
import { netSide, neverWorse } from "./maiPeggio";
import { measurePlan } from "./planMeasure";
import { optimizeDesignAWith, planWith, stradaAAnswer, withoutLetterPieces } from "./stradaAEngine";
import { stradaAText, type StradaAReport } from "./stradaAClient";

// an H: two posts and a bar; the recipe sews left post, bar, right post
const H = (): DesignObject[] => [satin("l", 0.8, 0, 0.8, -10, 1.6), satin("r", 6.8, 0, 6.8, -10, 1.6), satin("b", 0.8, -5, 6.8, -5, 1.6)];
const routeH: RouteStep[] = [
  { object: "l", start: [0.8, 0], end: [0.8, -10] },
  { object: "b", start: [0.8, -5], end: [6.8, -5], via: [[0.8, -10], [0.8, -5]] },
  { object: "r", start: [6.8, -10], end: [6.8, 0], via: [[6.8, -5], [6.8, -10]] },
];
// the same, its left post in two stretches, each sewn towards the bar
const cutH: RouteStep[] = [
  { object: "l", start: [0.8, -10], end: [0.8, -5], span: { from: [0.8, -10], to: [0.8, -5] } },
  { object: "l", start: [0.8, 0], end: [0.8, -5], via: [[0.8, -5], [0.8, 0]], span: { from: [0.8, 0], to: [0.8, -5] } },
  ...routeH.slice(1).map((s) => (s.object === "b" ? { ...s, via: undefined } : s)),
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
async function lay(recipe: boolean, content: string, own: EmbroideryFont = font(recipe), size = 10): Promise<StitchDocument> {
  const spec = { group: "g", content, font: own.key, size, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t1", borderThread: "t1" } as unknown as TextSpec;
  const places = new Map<number, LetterPlace>(), laid = await layoutText(spec, own, places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const renamed = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  // the recipes are kept whatever the engine measures (module q's own tests try the choice)
  forgetMeasures();
  const objects = await measuredPass(spec, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters: renamed }, async () => nothing);
  forgetMeasures();
  return { ...emptyDoc(), threads: [{ id: "t1", name: "Nero", color: "#000000", brand: "", code: "" }], objects } as StitchDocument;
}
// recipes for three letters of AGS Garamond: the pieces by their place among the letter's objects
const GARAMOND: Record<string, (Omit<RouteStep, "object"> & { object: number })[]> = {
  a: [{object: 1, start: [9.132, -5.691], end: [10.871, -10.289], via: [[1.316, -1.049], [3.308, -0.902], [5.578, -2.204], [8.77, -5.195], [9.132, -5.691], [9.527, -6.734], [9.527, -6.734]]}, {object: 3, start: [13.42, -12.429], end: [12.633, -2.0], via: [[11.305, -11.436], [11.305, -11.436], [12.197, -9.864], [12.708, -11.055], [13.222, -12.132], [13.36, -12.458], [13.36, -12.458]]}, {object: 5, start: [14.311, -3.95], end: [12.634, -2.0], via: [[12.748, -3.008], [12.748, -3.008], [13.096, -2.405], [13.41, -2.712], [13.864, -3.242], [14.2, -3.758], [14.311, -3.95], [14.311, -3.95]]}],
  c: [{object: 1, start: [10.186, -10.319], end: [5.82, -1.236], via: [[2.348, -2.079], [5.82, -1.236], [3.31, -1.27], [2.263, -2.55], [1.917, -4.205], [2.175, -5.93], [2.741, -7.588], [3.526, -9.156], [4.589, -10.543], [6.042, -11.48], [7.577, -11.461], [10.186, -10.319]]}, {object: 3, start: [5.82, -1.236], end: [8.599, -3.836]}],
  o: [{object: 1, start: [6.525, -0.817], end: [6.526, -0.817], via: [[2.196, -0.831], [6.172, -0.61], [5.944, -1.296], [5.944, -1.296]]}],
};
/** The font with those recipes: its letters clean of their own runs. */
const withRecipes = (f: EmbroideryFont): EmbroideryFont => ({
  ...f,
  glyph: async (name, ...rest) => {
    const g = await f.glyph(name, ...rest), steps = GARAMOND[name];
    if (!g?.objects || !steps) return g;
    const pieces = steps.map((s) => s.object).sort((a, b) => a - b);
    const objects = pieces.map((i) => { const { start: _s, end: _e, link: _l, minJump: _j, forceLock: _f, ...o } = g.objects![i]; return { ...o, trimAfter: false }; });
    return { ...g, objects, colors: pieces.map((i) => g.colors[i]), route: steps.map((s) => ({ ...s, object: g.objects![s.object].id })) } as EmbroideryGlyph;
  },
});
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
    check(written(d) > 0 && a.report.verdict.keep === "before" && a.report.verdict.why === "same", `lr.5 one post: the lettering stays, its recipe too (${text(a.report.verdict)})`);
    check(stradaAText(a.report).includes("left as it is"), `lr.5 the message says it: ${stradaAText(a.report)}`);
  }
  {
    const d = await lay(true, "H"), ids = d.objects.filter((o) => o.stitch.type === "satin").map((o) => o.id);
    const r = groupRoute(d, ids, eng), made = (r?.objects ?? []).filter((o) => /-rp\d+$/.test(o.id));
    check(made.length > 0 && made.every((o) => !o.nova?.letterPiece) && r!.objects.some((o) => o.nova?.letterPiece), `lr.6 ${made.length} passages, ${made.filter((o) => o.nova?.letterPiece).length} with the recipe's mark`);
  }
  {
    // an engine that cuts six times more in the lettering «bad» without its recipe: as drawn it is better
    const worse = {
      ...eng, satinCentre: eng.satinCentre!.bind(eng), visitStarts: eng.visitStarts?.bind(eng), objectTrims: undefined,
      plan: (json: string) => {
        const r = eng.plan(json) as { flags: Uint8Array; objects: Uint32Array }, d = JSON.parse(json) as StitchDocument;
        const bad = new Set(d.objects.flatMap((o, i) => (o.text?.group === "bad" && !o.nova?.letterPiece && !o.locked && o.stitch.type === "satin" ? [i] : [])));
        const flags = r.flags.slice();
        let left = 6;
        for (let i = 0; i < flags.length && left; i++) if (bad.has(r.objects[i]) && !flags[i]) { flags[i] |= FLAG.TRIM; left--; }
        return { ...r, flags };
      },
    } as unknown as typeof eng;
    const as = (d: StitchDocument, group: string, dy: number) => d.objects.map((o) => ({ ...o, id: `${group}-${o.id}`, text: { ...o.text!, group }, paths: o.paths.map((q) => ({ ...q, nodes: q.nodes.map((n) => ({ ...n, p: [n.p[0], n.p[1] + dy] as [number, number] })) })), ...(o.start ? { start: [o.start[0], o.start[1] + dy] as [number, number] } : {}), ...(o.end ? { end: [o.end[0], o.end[1] + dy] as [number, number] } : {}) }));
    const d = await lay(true, "HH"), posts = await lay(true, "II"), t = "t1";
    const others = [60, 0, 30].map((x, i) => ({ ...satin(`c${i}`, x, 60, x + 20, 60, 3), thread: t }));
    const answer = (objects: DesignObject[]) => stradaAAnswer(worse, { doc: { ...d, objects }, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: StradaAReport };
    const of = (x: { doc: StitchDocument }, group: string) => x.doc.objects.filter((o) => o.text?.group === group);
    const bad = as(posts, "bad", 0), good = as(d, "good", 100), alone = answer(bad), among = answer([...others, ...bad]), two = answer([...bad, ...good]);
    const nw = (x: { report: StradaAReport }) => neverWorse(x.report.before, x.report.after).keep;
    check(alone.report.verdict.keep === "before", `lr.7 alone: the lettering drawn stays (${text(alone.report.verdict)})`);
    check(among.report.verdict.keep === "after" && nw(among) === "after" && text(of(among, "bad")) === text(bad) && !among.report.verdict.letters && among.doc.objects.some((o) => o.visitOf?.startsWith("c")),
      `lr.7 among other objects: it stays as drawn, the others are optimized (${text(among.report.verdict)}; ${among.doc.objects.map((o) => o.id).join(" ")})`);
    check(two.report.verdict.keep === "after" && nw(two) === "after" && text(of(two, "bad")) === text(bad) && of(two, "good").some((o) => o.visitOf) && !of(two, "good").some((o) => o.nova?.letterPiece),
      `lr.7 two letterings, one choice each (${text(two.report.verdict)})`);
  }
  {
    const g = globalThis as unknown as { fetch: (url: string) => Promise<Response> };
    g.fetch = async (url) => new Response(readFileSync(`public${url}`));
    await wireAppEngine();
    const f = (await loadFont("emb:ags_garamond_latin_grec")) as EmbroideryFont, d = await lay(true, "aco", withRecipes(f), f.size * 0.7);
    const side = (x: StitchDocument) => netSide(measurePlan(x.objects, planWith(eng, x), { overMax: overMaxOf(d), sewThrough: machineOf(d).sewThrough }));
    const from = (x: StitchDocument) => side(withoutLetterPieces(optimizeDesignAWith(eng, x).doc));
    const clean = from(withoutRecipe(d)), drawn = from(d), a = stradaAAnswer(eng, { doc: d }) as unknown as { doc: StitchDocument; report: StradaAReport }, got = side(a.doc);
    check(written(d) > 0 && neverWorse(clean, drawn).keep === "after", `lr.8 the route from the lettering drawn is better here (${text(drawn)}; from the clean letters ${text(clean)})`);
    check(neverWorse(got, drawn).keep === "before" && a.report.verdict.keep === "after", `lr.8 and it is the one given, or a better one (${text(got)})`);
  }
  {
    const cut = { ...font(true), key: "emb:cut", glyph: async (name: string) => (name === "H" ? { name, colors: [0, 0, 0], minX: 0, objects: H(), width: 7.6, route: cutH } : null) } as unknown as EmbroideryFont;
    const d = await lay(true, "H", cut), halves = d.objects.filter((o) => o.span);
    const { doc: whole, still } = columnsWhole(d), columns = whole.objects.filter((o) => o.stitch.type === "satin");
    const sewn = (x: StitchDocument) => [...planWith(eng, x).flags].filter((f) => !(f & 31)).length;
    const once = sewn({ ...d, objects: H().map((o) => ({ ...o, thread: "t1" })) }), route = sewn(optimizeDesignAWith(eng, whole, {}).doc), fromHalves = sewn(optimizeDesignAWith(eng, d, {}).doc);
    check(halves.length === 2 && columns.length === 3 && !still.size && columns.every((o) => !o.span) && Math.max(route, fromHalves) < once * 1.2, `lr.9 a column in stretches enters the route whole (${halves.length} stretches, ${columns.length} columns; ${once} points, the route ${route}, given the stretches ${fromHalves})`);
    const given = stradaAAnswer(eng, { doc: d }) as unknown as { doc: StitchDocument };
    check(sewn(given.doc) < once * 1.2, `lr.9 «Ottimizza» gives it back sewn once (${sewn(d)} points, then ${sewn(given.doc)})`);
    const bare = columnsWhole({ ...d, objects: withoutLetterPieces(d).objects.map(({ text: _t, ...o }) => (void _t, o as DesignObject)) });
    check(!bare.still.size && bare.doc.objects.filter((o) => o.stitch.type === "satin").length === 3 && bare.doc.objects.every((o) => !o.span), "lr.9 with nothing of the recipe on them, the same");
    const odd = columnsWhole({ ...d, objects: d.objects.map((o) => (o === halves[1] ? { ...o, stitch: { ...o.stitch, spacing: 0.7 } as typeof o.stitch } : o)) });
    check(odd.still.size === 2 && odd.doc.objects.length === d.objects.length && odd.doc.objects.filter((o) => o.locked).length === 2, `lr.9 one stretch changed: both locked, as they are (${odd.still.size})`);
    // a start by hand on a stretch: given back as it is, not locked, the rest of the word optimized
    const two = await lay(true, "HH", cut), own = two.objects.filter((o) => o.span), byHand = { ...two, objects: two.objects.map((o) => (o === own[1] ? { ...o, start: [0.8, 0] as [number, number] } : o)) };
    const back = (stradaAAnswer(eng, { doc: byHand }) as unknown as { doc: StitchDocument }).doc.objects;
    check([own[0], own[1]].every((o) => { const x = back.find((y) => y.id === o.id); return !!x && x.locked === false && text(x.span) === text(o.span) && text(x.start) === text(o === own[1] ? [0.8, 0] : undefined); }), `lr.9 a start by hand on a stretch stays, and no lock is left (${back.filter((o) => o.locked).length} locked)`);
  }
    {
    const post = satin("p", 0.8, 0, 0.8, -30, 1.6), of = (...objects: DesignObject[]) => { const x = { ...emptyDoc(), objects } as StitchDocument; return { objects, plan: planWith(eng, x) }; };
    const part = (id: string, from: number, to: number) => ({ ...post, id, visitOf: "p", span: { from: [0.8, from], to: [0.8, to], underlay: "none" } }) as DesignObject;
    const whole = of(post), text = (x: ReturnType<typeof countedOdd>) => JSON.stringify(x);
    const good = countedOdd(whole, of(part("p-v1", -12, 0), part("p-v2", -12, -30))), twice = countedOdd(whole, of(part("p-v1", 0, -20), part("p-v2", -12, -30))), all = countedOdd(whole, of(post, { ...post, id: "p2" })), half = countedOdd(whole, of(part("p-v1", 0, -20)));
    check(!good.length && !countedOdd(whole, whole).length, `lr.10 in two stretches: nothing (${text(good)})`);
    check(twice.length === 1 && twice[0].twice > 0 && !twice[0].missing, `lr.10 8 mm sewn twice (${text(twice)})`);
    check(all.length === 1 && all[0].twice > twice[0].twice, `lr.10 the whole column twice (${text(all)})`);
    check(half.length === 1 && half[0].missing > 0 && !half[0].twice, `lr.10 10 mm missing (${text(half)})`);
  }
  {
    const f = (await loadFont("emb:ags_garamond_latin_grec")) as EmbroideryFont, d = await lay(false, "HOTEL", f, f.size), letters = new Map<number, DesignObject[]>();
    for (const o of d.objects) letters.set(o.text!.letter!, [...(letters.get(o.text!.letter!) ?? []), o]);
    const again = (x: StitchDocument) => { const r = stradaAAnswer(eng, { doc: x, authors: new Map([["g", letters]]) }) as unknown as { doc: StitchDocument; report: StradaAReport }; return r.report.verdict.keep === "after" ? r.doc : x; };
    const sewn = (x: StitchDocument) => [...planWith(eng, x).flags].filter((q) => !(q & 31)).length;
    const once = again(d), twice = again(once);
    check(once.objects.some((o) => o.span) && sewn(twice) < sewn(once) * 1.05, `lr.11 optimized twice: ${sewn(d)} points, ${sewn(once)}, ${sewn(twice)}`);
  }
  // lr.12: a lettering with its recipe, locked or «Non ottimizzare»: the same stitches, alone and next to another object
  // (its columns sewn in stretches too: they are not put together)
  const cutFont = { ...font(true), key: "emb:cut", glyph: async (name: string) => (name === "H" ? { name, colors: [0, 0, 0], minX: 0, objects: H(), width: 7.6, route: cutH } : null) } as unknown as EmbroideryFont;
  for (const how of [{ locked: true }, { nova: { noOptimize: true } }] as Partial<DesignObject>[]) for (const d of [await lay(true, "HH"), await lay(true, "HH", cutFont)]) {
    const hold = (o: DesignObject) => ({ ...o, ...how, nova: { ...o.nova, ...how.nova } }) as DesignObject;
    const apart = H().map((o) => ({ ...o, id: `z${o.id}`, thread: "t1", paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, p: [n.p[0], n.p[1] + 30] as [number, number] })) })) }));
    for (const more of [[], apart]) {
      const doc = { ...d, objects: [...d.objects.map(hold), ...more] }, r = stradaAAnswer(eng, { doc }) as unknown as { doc: StitchDocument; report: StradaAReport }, out = r.report.verdict.keep === "after" ? r.doc : doc;
      const of = (x: StitchDocument) => { const p = planWith(eng, x), at: string[] = []; p.flags.forEach((f, i) => { if (!(f & 31) && x.objects[p.objects[i]]?.text) at.push(`${p.coords[2 * i]} ${p.coords[2 * i + 1]}`); }); return at; };
      const [was, now] = [of(doc), of(out)];
      check(was.length > 50 && was.join() === now.join() && written(out) === written(doc), `lr.12 ${text(how)}${d.objects.some((o) => o.span) ? " in stretches" : ""}${more.length ? " next to another object" : ""}: ${was.length} points, then ${now.length}`);
    }
  }
  done("lettereRicetta");
})();
