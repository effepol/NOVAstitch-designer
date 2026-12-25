// Module q (B55, PR 2): in a lettering, a letter with a recipe is sewn by it, and can be sewn without it again.
//   q.90 the recipe's order, points and runs, at every size, on an arc, turned; what it changed is on its pieces only
//   q.91 without the recipe: the same lettering, id by id, as from a font with no recipe; also moved, scaled, mirrored,
//        turned, with starts and ends by hand in the font, with a lettering's link
//   q.92 no recipe when the lettering chose the letter's start or end, or near/far; with colours sorted; font without: as before
//   q.93 a letter that can't be told stays as it is, and only that one; a last piece deleted stays deleted
//   q.94 no trim more between two letters

import { check, done } from "../../core/testkit";
import { transformObject, type Mat } from "../../../lib/geometry";
import type { EmbroideryFont, EmbroideryGlyph } from "../../../lib/fonts";
import { emptyDoc } from "../../../store";
import { layoutText, type LetterPlace } from "../../../lib/textLayout";
import type { TextSpec } from "../../../lib/text";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { satin } from "../fontkit";
import { letteringPass } from "../lettering";
import { endsOf } from "../rtl";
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
/** The lettering as the program makes it, its ids by place: a new layout gives new ones. */
async function lay(f: EmbroideryFont, p: object = {}): Promise<DesignObject[]> {
  const places = new Map<number, LetterPlace>();
  const s = spec(p);
  const laid = await layoutText(s, f, places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const renamed = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  return letteringPass(s, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), undefined, undefined, renamed).objs;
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

/** The way from each letter to the next. */
const joints = (objs: DesignObject[]) =>
  objs.slice(1).flatMap((o, i) => {
    if (o.text?.letter === objs[i].text?.letter) return [];
    const [p, q] = [endsOf(objs[i])![1], endsOf(o)![0]];
    return [Math.hypot(p[0] - q[0], p[1] - q[1])];
  });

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
  same("q.93 a letter with nothing written is not touched", withoutRecipe(docOf([...plain.map((o) => ({ ...o, text: { ...o.text!, group: "z" } })), ...one])).objects.slice(0, plain.length).map((o) => o.id), plain.map((o) => o.id));

  // q.94: a post alone, whose recipe turns it round: the way to and from it changes
  const post = (id: string, up: boolean, x = 0.8): Partial<EmbroideryGlyph> => ({ objects: [satin(id, x, 0, x, -2, 1.6)], route: [{ object: id, start: [x, up ? 0 : -2], end: [x, up ? -2 : 0] }], width: 1.6 });
  // the first ends at the top, the second starts at the bottom: 2.5 mm across; turned round, it starts at the top
  const adv = { adv: { a: 2.5, b: 2.5, c: 2.5 } };
  const flat: Letters = { a: { objects: [satin("a", 0.8, 0, 0.8, -2, 1.6)] }, b: post("b", false), c: post("c", true) };
  same("q.94 a shorter way: sewn by the recipe", hasRecipe(await lay(font(flat, adv), { content: "ab" }), 2), true);
  // the plain letter starts where the one before ends, the recipe at the other end
  const turned: Letters = { a: { objects: [satin("a", 0.8, -2, 0.8, 0, 1.6)] }, b: post("b", false), c: { objects: [satin("c", 0.8, 0, 0.8, -2, 1.6)] } };
  const close = { adv: { a: 1.2, b: 1.2 } };
  same("q.94 still sewn on", hasRecipe(await lay(font(turned, close), { content: "ab" }), 2), true);
  same("q.94 at a big size it would be a trim: as without it", hasRecipe(await lay(font(turned, close), { content: "ab", size: 20 }), 2), false);
  same("q.94 …unless the lettering chose how letters are joined", hasRecipe(await lay(font(turned, close), { content: "ab", size: 20, nova: { link: "trim" } }), 2), true);
  // every word of four of these letters: where the font alone sews on, the recipes do too
  const four: Letters = { a: turned.a, b: post("b", false), c: turned.c, d: { objects: [satin("d", 0.8, -2, 0.8, 0, 1.6)], route: [{ object: "d", start: [0.8, 0], end: [0.8, -2] }] } };
  const wide = { adv: { a: 1.2, b: 1.2, c: 1.2, d: 1.2 } };
  const words = [..."abcd"].flatMap((x) => [..."abcd"].flatMap((y) => [..."abcd"].flatMap((z) => [..."abcd"].map((w) => x + y + z + w))));
  const worse: string[] = [];
  let used = 0;
  for (const content of words) {
    const [r, p] = [await lay(font(four, wide), { content, size: 20 }), await lay(font(without(four), wide), { content, size: 20 })];
    const was = joints(p);
    if (joints(r).some((d, k) => was[k] <= 3 && d > Math.max(3, was[k] + 1e-6))) worse.push(content);
    if (r.some((o) => o.nova?.letterPiece)) used++;
  }
  same("q.94 256 words: no trim more", worse, []);
  check(used > 100, `q.94 …with recipes in use (${used})`);

  done("letters");
})();
