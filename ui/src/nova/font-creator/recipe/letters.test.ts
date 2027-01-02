// Module q (B55, PR 2): in a lettering, a letter with a recipe is sewn by it, and can be sewn without it again.
//   q.90 the recipe's order, points and runs, at every size, on an arc, turned; what it changed is on its pieces only
//   q.91 without the recipe: the same lettering, id by id, as from a font with no recipe; also moved, scaled, mirrored,
//        turned, with starts and ends by hand in the font, with a lettering's link
//   q.92 no recipe when the lettering chose the letter's start or end, or near/far; with colours sorted; font without: as before
//   q.93 a letter that can't be told stays as it is, and only that one; a last piece deleted stays deleted
//   q.94 the rules, and 256 words measured by the engine: none breaks them
//   q.95 the same design gives the same lettering, whatever the times; none before it is measured

import { check, done } from "../../core/testkit";
import { freshCopies } from "../../../lib/copies";
import { defaultStitch, transformObject, type Mat } from "../../../lib/geometry";
import type { EmbroideryFont, EmbroideryGlyph } from "../../../lib/fonts";
import { emptyDoc, useStore } from "../../../store";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { netSide } from "../../optimizer/maiPeggio";
import { measurePlan } from "../../optimizer/planMeasure";
import { planWith, type StradaAEngine } from "../../optimizer/stradaAEngine";
import { layoutText, type LetterPlace } from "../../../lib/textLayout";
import type { TextSpec } from "../../../lib/text";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../../types";
import { satin } from "../fontkit";
import { endsOf } from "../rtl";
import { allowed, better, forgetMeasures, measuredCount, measuredPass } from "./measured";
import type { RouteStep } from "./types";
import { withoutRecipe } from "./without";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};

// an H: two posts and a bar; sewn left post up, bar, right post
const H = (): DesignObject[] => [satin("l", 0.8, 0, 0.8, -10, 1.6), satin("r", 6.8, 0, 6.8, -10, 1.6), satin("b", 0.8, -5, 6.8, -5, 1.6)];
const routeH: RouteStep[] = [
  { object: "l", start: [0.8, 0], end: [0.8, -10] },
  { object: "b", start: [0.8, -5], end: [6.8, -5], via: [[0.8, -10], [0.8, -5]] },
  { object: "r", start: [6.8, -10], end: [6.8, 0], via: [[6.8, -5], [6.8, -10]] },
];
type Letters = Record<string, Partial<EmbroideryGlyph>>;
const font = (letters: Letters, extra: Partial<EmbroideryFont> = {}): EmbroideryFont => {
  const names = new Set(Object.keys(letters));
  return {
    kind: "embroidery", key: "emb:q", name: "Q", size: 10, minScale: 0.5, maxScale: 2, leading: 18, space: 4, advDefault: 9, adv: {}, kerning: {}, letterCase: "", defaultGlyph: "", direction: "ltr",
    colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true, autoSatin: false, namesOf: () => names,
    glyph: async (name) => (letters[name] ? { name, objects: H(), colors: (letters[name].objects ?? H()).map(() => 0), width: 7.6, minX: 0, ...letters[name] } : null),
    ...extra,
  };
};
const without = (l: Letters): Letters => Object.fromEntries(Object.entries(l).map(([k, g]) => [k, { ...g, route: undefined }]));
const spec = (p: object = {}): TextSpec =>
  ({ group: "g", content: "HH", font: "emb:q", size: 10, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t1", borderThread: "t1", ...p }) as TextSpec;
/** An engine that finds nothing wrong: every recipe stays (q.90–q.93 look at the recipes, not at the measure). */
const allGood = async (): Promise<PlanData> => ({ coords: new Float32Array(), flags: new Uint8Array(), objects: new Uint32Array(), threads: [], stats: { stitches: 0 }, basting: null, links: [] }) as unknown as PlanData;
/** The lettering as the program makes it, its ids by place: a new layout gives new ones. */
async function lay(f: EmbroideryFont, p: object = {}, engine: (doc: StitchDocument) => Promise<PlanData> = allGood): Promise<DesignObject[]> {
  const places = new Map<number, LetterPlace>();
  const s = spec(p);
  const laid = await layoutText(s, f, places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const renamed = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  if (engine === allGood) forgetMeasures();
  const out = await measuredPass(s, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters: renamed }, engine);
  if (engine === allGood) forgetMeasures();
  return out;
}
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects });
const order = (objs: DesignObject[], letter = 1) => objs.filter((o) => o.text?.letter === letter).map((o) => o.id);
const hasRecipe = (objs: DesignObject[], letter: number) => objs.some((o) => o.text?.letter === letter && o.nova?.letterPiece);
/** How far two letterings are, object by object with the same ids and settings; a text when they differ. */
function apart(a: DesignObject[], b: DesignObject[]): number | string {
  if (a.length !== b.length) return `${a.map((o) => o.id)} / ${b.map((o) => o.id)}`;
  let d = 0;
  const num = (x: unknown, y: unknown, at: string): string | null => {
    if (typeof x === "number" && typeof y === "number") return (d = Math.max(d, Math.abs(x - y))), null;
    if (x && y && typeof x === "object" && typeof y === "object") {
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
        const why = num((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], `${at}.${k}`);
        if (why) return why;
      }
      return null;
    }
    return x === y ? null : `${at}: ${JSON.stringify(x)} / ${JSON.stringify(y)}`;
  };
  for (let i = 0; i < a.length; i++) {
    const why = num(a[i], b[i], a[i].id);
    if (why) return why;
  }
  return d;
}
const near = (what: string, d: number | string) => check(typeof d === "number" && d < 1e-6, `${what} (${typeof d === "number" ? d.toExponential(1) : d})`);

(async () => {
  const L: Letters = { H: { route: routeH }, h: {} };

  // q.90
  const one = await lay(font(L));
  same("q.90 the recipe's order, with its runs", order(one), ["x0", "x2-ltr1", "x2", "x1-ltr1", "x1"]);
  same("q.90 written on the pieces, by their place in the font", one.slice(0, 5).map((o) => o.nova?.letterPiece?.piece ?? null), [0, null, 2, null, 1]);
  for (const [what, p] of [["half size", { size: 5 }], ["an arc", { arc: 60 }], ["turned", { rotation: 30 }]] as const) {
    const objs = await lay(font(L), p);
    const [a, run, b] = objs;
    const far = (x: Vec2, y: Vec2) => Math.hypot(x[0] - y[0], x[1] - y[1]);
    check(!!run && far(endsOf(a)![1], run.start!) < 1e-6 && far(endsOf(b)![0], run.end!) < 1e-6, `q.90 ${what}: the run goes from piece to piece`);
  }

  // q.91
  const plain = await lay(font(without(L)));
  same("q.91 a font without recipes: nothing written", plain.some((o) => o.nova?.letterPiece), false);
  same("q.91 a design without recipes: itself", withoutRecipe(docOf(plain)).objects === plain || withoutRecipe(docOf(plain)).objects.every((o, i) => o === plain[i]), true);
  check(typeof apart(one, plain) === "string", "q.91 the recipe does change the lettering");
  const hand: Letters = { H: { route: routeH, start: { object: "r", t: 0.25 }, end: { object: "l", t: 0.5 } } };
  const link = { objects: H().map((o, i) => (i === 1 ? { ...o, trimAfter: true } : i === 2 ? { ...o, link: "jump" as const } : o)), route: routeH };
  const corner = [satin("s", 0.8, -10, 0.8, 0, 1.6), { ...satin("f", 0.8, 0, 6, 0, 1.6), trimAfter: true }];
  const routeL: RouteStep[] = [{ object: "f", start: [6, 0], end: [0.8, 0] }, { object: "s", start: [0.8, 0], end: [0.8, -10] }];
  for (const [what, l, p] of [
    ["as laid out", L, {}], ["half size", L, { size: 5 }], ["on an arc", L, { arc: 60 }], ["on a tight arc", L, { arc: 300 }], ["turned", L, { rotation: 30 }], ["two lines", L, { content: "HH\nHH" }],
    ["start and end by hand in the font", hand, {}], ["the font's own trims and links", { H: link }, {}], ["a trim after a letter in one go", { H: { objects: corner, route: routeL } }, {}], ["trimmed between the letters", L, { nova: { link: "trim" } }], ["with other letters", L, { content: "HhH" }],
  ] as const) near(`q.91 ${what}`, apart(withoutRecipe(docOf(await lay(font(l as Letters), p))).objects, await lay(font(without(l as Letters)), p)));
  for (const [what, m] of [["moved", [1, 0, 0, 1, 12, -3]], ["scaled", [1.3, 0, 0, 1.3, 0, 0]], ["turned", [Math.cos(0.4), Math.sin(0.4), -Math.sin(0.4), Math.cos(0.4), 0, 0]], ["wider only", [1.4, 0, 0, 1, 0, 0]], ["mirrored", [-1, 0, 0, 1, 0, 0]]] as [string, Mat][]) {
    const to = (objs: DesignObject[]) => objs.map((o) => transformObject(o, m));
    near(`q.91 ${what} in the design`, apart(withoutRecipe(docOf(to(one))).objects, to(plain)));
  }
  // a letter hidden after the layout
  for (const letter of [1, 2]) {
    const hide = (objs: DesignObject[]) => objs.map((o) => (o.text?.letter === letter ? { ...o, visible: false } : o));
    const p = { nova: { link: "trim" } };
    near(`q.91 letter ${letter} hidden`, apart(withoutRecipe(docOf(hide(await lay(font(L), p)))).objects, hide(await lay(font(without(L)), p))));
  }
  const saved = JSON.parse(JSON.stringify(one)) as DesignObject[];
  near("q.91 saved and opened again", apart(withoutRecipe(docOf(saved)).objects, plain));

  // q.92
  for (const [what, p, f] of [["the end by hand in the lettering", { nova: { manual: { 1: { char: "H", end: { piece: 0, t: 0 } } } } }, {}], ["near", { nova: { ends: "near" } }, {}], ["far", { nova: { ends: "far" } }, {}]] as const) {
    const objs = await lay(font(L, f), p);
    same(`q.92 ${what}`, [hasRecipe(objs, 1), hasRecipe(objs, 2)], [false, what.startsWith("the end")]);
    if (what !== "the end by hand in the lettering") near(`q.92 ${what}: as without the recipe`, apart(objs, await lay(font(without(L), f), p)));
  }
  const sorted = { H: { route: routeH, objects: H().map((o, i) => ({ ...o, colorSortIndex: 3 - i })) } };
  same("q.92 colours sorted", hasRecipe(await lay(font(sorted, { sortable: true }), { colorSort: "all", content: "H" }), 1), false);
  same("q.92 a recipe that names a piece not there", hasRecipe(await lay(font({ H: { route: [...routeH.slice(0, 2), { ...routeH[2], object: "z" }] } })), 1), false);

  // q.93
  const cut = (f: (o: DesignObject) => boolean) => one.filter((o) => !f(o));
  const middle = cut((o) => o.id === "x1");
  const out = withoutRecipe(docOf(middle)).objects;
  same("q.93 a piece deleted: that letter as it is", order(out), order(middle));
  same("q.93 …and the next one without its recipe", hasRecipe(out, 2), false);
  same("q.93 the last piece deleted stays so", withoutRecipe(docOf(cut((o) => o.id === "x2"))).objects.some((o) => o.id === "x2"), false);
  const handLaid = (await lay(font({ H: { route: routeH, end: { object: "b", t: 1 } } }))).filter((o) => o.id !== "x2");
  const left = withoutRecipe(docOf(handLaid)).objects.filter((o) => o.text?.letter === 1);
  same("q.93 the last piece with the font's end: the others are sewn, the end is the program's", [left.some((o) => o.nova?.letterPiece), left.map((o) => o.id).includes("x1")], [false, true]);
  const twice = one.flatMap((o) => (o.id === "x0" ? [o, { ...o, id: "copy" }] : [o]));
  same("q.93 a piece divided: that letter as it is", order(withoutRecipe(docOf(twice)).objects), order(twice));
  // an object of the letter with nothing written, that is no run: nothing goes
  const mine = (o: DesignObject): DesignObject => ({ ...o, nova: undefined });
  const byHandRun = { ...one.find((o) => o.id === "x2-ltr1")!, id: "mine", link: undefined, ties: undefined } as DesignObject;
  for (const [what, objs] of [
    ["a column", one.map((o) => (o.id === "x1" ? mine(o) : o))],
    ["a fill", one.flatMap((o) => (o.id === "x2" ? [{ ...mine(o), id: "fill", stitch: defaultStitch("fill") }, o] : [o]))],
    ["a running stitch drawn there", one.flatMap((o) => (o.id === "x2" ? [byHandRun, o] : [o]))],
  ] as [string, DesignObject[]][]) {
    const got = withoutRecipe(docOf(objs)).objects;
    same(`q.93 ${what} without the mark: that letter as it is`, order(got), order(objs));
    same(`q.93 …and the next one without its recipe (${what})`, hasRecipe(got, 2), false);
  }
  // a copied lettering: new ids, the same sewing
  const copied = freshCopies(docOf(one), one).objects;
  const bare = (objs: DesignObject[]) => objs.map((o) => ({ ...o, id: "", text: { ...o.text!, group: "" } }));
  near("q.93 a copied lettering", apart(bare(withoutRecipe(docOf(copied)).objects), bare(plain)));
  same("q.93 a letter with nothing written is not touched", withoutRecipe(docOf([...plain.map((o) => ({ ...o, text: { ...o.text!, group: "z" } })), ...one])).objects.slice(0, plain.length).map((o) => o.id), plain.map((o) => o.id));

  // q.94: the engine measures every word. A post alone, whose recipe turns it round: the way to and from it changes
  const engine: StradaAEngine = optimizerEngine();
  const real = async (doc: StitchDocument) => planWith(engine, doc);
  const post = (id: string, up: boolean): Partial<EmbroideryGlyph> => ({ objects: [satin(id, 0.8, 0, 0.8, -2, 1.6)], route: [{ object: id, start: [0.8, up ? 0 : -2], end: [0.8, up ? -2 : 0] }], width: 1.6 });
  const four: Letters = {
    a: { objects: [satin("a", 0.8, -2, 0.8, 0, 1.6)] },
    b: post("b", false),
    c: { objects: [satin("c", 0.8, 0, 0.8, -2, 1.6)] },
    d: { objects: [satin("d", 0.8, -2, 0.8, 0, 1.6)], route: [{ object: "d", start: [0.8, 0], end: [0.8, -2] }] },
  };
  const wide = { adv: { a: 1.2, b: 1.2, c: 1.2, d: 1.2 } };
  const m = (trims: number, jumps: number, sight: number, piecesLen: number, pieces = 1, fillPieces = 0, fillPiecesLen = 0) => ({ far: 0, trims, jumps, sight, pieces, piecesLen, fillPieces, fillPiecesLen });
  const was = m(3, 1, 10, 2);
  for (const [what, now, yes] of [
    ["the same", was, true], ["a trim more, all else better", m(4, 0, 0, 0), false], ["a jump more", m(2, 2, 10, 2), false], ["as many pieces over the sewing, longer in all (rev 2988)", m(2, 1, 10, 2.1), true], ["two pieces over the sewing for one, shorter in all", m(2, 1, 10, 1.9, 2), false], ["shorter over the sewing, a piece over another colour", m(2, 1, 10, 0, 0, 1, 1.5), false],
    ["0.1 mm more in sight and no trim less", m(3, 1, 10.1, 2), false], ["3 mm more for a trim less", m(2, 1, 13, 2), true], ["3.1 mm more for a trim less", m(2, 1, 13.1, 2), false], ["6 mm more for two trims less (B135: 3 for each)", m(1, 1, 16, 2), true], ["6.1 mm more for two trims less", m(1, 1, 16.1, 2), false],
  ] as const) same(`q.94 ${what}`, allowed(now, was), yes);
  // between a word as chosen and as the font sews it today the trims come before the pieces over the sewing: the pieces are cut
  // after, where it can be done, and with the pieces first a word had five trims for two (human decision-maker, rev 2990)
  for (const [what, today, now, yes] of [
    ["a trim fewer, two pieces more over the sewing", m(2, 0, 10, 4, 2), m(3, 0, 10, 0, 0), true],
    ["two pieces fewer over the sewing, a trim more", m(3, 0, 10, 0, 0), m(2, 0, 10, 4, 2), false],
    ["as many trims, less thread in sight, a piece more over the sewing", m(2, 0, 5, 2, 1), m(2, 0, 10, 0, 0), false],
  ] as const) same(`q.94 ${what}`, better(today, now), yes);
  // the words judged here on their own plan, not by the pass's numbers
  const judge = (objs: DesignObject[]) => {
    const p = planWith(engine, { ...useStore.getState().doc, objects: objs });
    const all = measurePlan(objs, p, { overMax: 1, sewThrough: 3 });
    const n = netSide(all);
    return { ...m(n.trims, n.jumps, n.sight, n.piecesLen, n.pieces, n.fillPieces, n.fillPiecesLen), far: all.longStretches.length };
  };
  const words = [..."abcd"].flatMap((x) => [..."abcd"].flatMap((y) => [..."abcd"].flatMap((z) => [..."abcd"].map((w) => x + y + z + w))));
  const worse: string[] = [];
  const all: string[] = [];
  let used = 0;
  for (const content of words) {
    const p = { content, size: 20 };
    const plainWord = judge(await lay(font(without(four), wide), p));
    const r = await lay(font(four, wide), p, real);
    if (!allowed(judge(r), plainWord)) worse.push(content);
    if (!allowed(judge(await lay(font(four, wide), p)), plainWord)) all.push(content);
    if (r.some((o) => o.nova?.letterPiece)) used++;
  }
  same("q.94 256 words: none breaks the rules", worse, []);
  check(all.length > 50, `q.94 …where every recipe always would, in ${all.length}`);
  check(used > 50, `q.94 …with recipes in use in ${used}`);

  // board B177 (human decision-maker, rev 2865): after a trim the thread always starts with its tie-in, also into a recipe's run
  {
    const runFirst: RouteStep[] = [{ object: "l", start: [0.8, 0], end: [0.8, -10], via: [[0.8, -5], [0.8, 0]] }, ...routeH.slice(1)];
    const { flags } = planWith(engine, docOf(await lay(font({ H: { route: runFirst } }), { letterSpacing: 10 })));
    const starts = [...flags].flatMap((f, i) => (f & FLAG.TRIM ? [flags.findIndex((x, k) => k > i && !(x & (FLAG.TRIM | FLAG.JUMP)))] : [])).filter((k) => k > 0 && !(flags[k] & FLAG.END));
    same("q.94 after every trim a tie-in", [starts.length > 0, starts.filter((k) => ![0, 1, 2, 3].some((n) => flags[k + n] & FLAG.TIE))], [true, []]);
    // the font allows the ties only on its own first and last column, and the recipe sews them the other way round
    const [l, r, b] = H();
    const objects = [{ ...l, ties: "start" }, { ...r, ties: "none" }, { ...b, ties: "end" }] as DesignObject[];
    const turned: RouteStep[] = [{ object: "b", start: [6.8, -5], end: [0.8, -5] }, { object: "l", start: [0.8, 0], end: [0.8, -10] }, { object: "r", start: [6.8, -10], end: [6.8, 0] }];
    const p = planWith(engine, docOf(await lay(font({ H: { objects, route: turned } }), { letterSpacing: 10 }))).flags;
    const cuts = [...p].flatMap((f, k) => (f & FLAG.TRIM ? [k] : []));
    same("q.94 the first stitches and every trim have their ties, whatever columns the font allows them on", [cuts.length > 1, [0, 1, 2, 3, 4].some((k) => p[k] & FLAG.TIE), cuts.filter((k) => ![1, 2, 3].some((n) => p[k - n] & FLAG.TIE))], [true, true, []]);
  }

  // words of one letter, near: only the way between them can go wrong
  const nearWords = { ...wide, space: 0.1 };
  const pairs = [..."abcd"].flatMap((x) => [..."abcd"].map((y) => `${x} ${y}`));
  const bad: string[] = [];
  const badAll: string[] = [];
  for (const content of pairs) {
    const p = { content, size: 20 };
    const plainWord = judge(await lay(font(without(four), nearWords), p));
    if (!allowed(judge(await lay(font(four, nearWords), p, real)), plainWord)) bad.push(content);
    if (!allowed(judge(await lay(font(four, nearWords), p)), plainWord)) badAll.push(content);
  }
  same("q.94 from a word to the next: no rule broken", bad, []);
  check(badAll.length > 2, `q.94 …where every recipe would, in ${badAll.length} of ${pairs.length}`);

  // q.95: the answer depends on the design only, and nothing comes back before it
  const text = { content: "abcd dbca\nbbdd", size: 20 };
  const f4 = font(four, wide);
  forgetMeasures();
  const n0 = measuredCount();
  const first = await lay(f4, text, real);
  const n1 = measuredCount();
  same("q.95 measured", n1 > n0, true);
  const again = await lay(f4, text, real);
  same("q.95 again: known, the same lettering", [measuredCount() - n1, apart(again, first)], [0, 0]);
  forgetMeasures();
  const late = async (doc: StitchDocument) => (await new Promise((r) => setTimeout(r, (doc.objects.length * 7) % 5)), real(doc));
  same("q.95 a slow engine that answers in another order: the same lettering", apart(await lay(f4, text, late), first), 0);
  forgetMeasures();
  let free = () => {};
  const gate = new Promise<void>((r) => (free = r));
  let back = false;
  const waits = lay(f4, text, async (doc) => (await gate, real(doc))).then((o) => ((back = true), o));
  await new Promise((r) => setTimeout(r, 30));
  same("q.95 no lettering before the engine answers", back, false);
  free();
  same("q.95 …then the measured one", apart(await waits, first), 0);
  forgetMeasures();
  const broken = await lay(f4, text, async () => Promise.reject(new Error("no engine")));
  same("q.95 the engine fails: sewn without recipes", apart(broken, await lay(font(without(four), wide), text)), 0);
  same("q.95 …and asked again next time", apart(await lay(f4, text, real), first), 0);
  const n2 = measuredCount();
  await lay(font(without(four), wide), text, real);
  same("q.95 a font without recipes: nothing measured", measuredCount(), n2);

  done("letters");
})();
