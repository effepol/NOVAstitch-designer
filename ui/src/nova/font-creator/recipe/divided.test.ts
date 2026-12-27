// Module q (B112, PR 3): a recipe that sews a column in stretches (SPEC §16).
//   q.196 each stretch is an object with the whole column and its span, as «Ottimizza» writes them; the underlay once
//   q.197 a recipe whose stretches are not right is ignored whole
//   q.198 the pairs beyond a stretch: at a joint the same at every size, at an end left short more in a larger letter
//   q.199 without the recipe the column is whole again, as from a font with no recipe; one stretch changed or gone: the
//         letter stays as it is
//   (that a font's file with such a recipe is read, and one with a wrong stretch is not: nsdFont.test.ts, q.201)
//   q.200 on the engine: the stretches sew the rows of the whole column, each once

import { check, done } from "../../core/testkit";
import { freshCopies } from "../../../lib/copies";
import { transformObject, type Mat } from "../../../lib/geometry";
import type { EmbroideryFont } from "../../../lib/fonts";
import type { TextSpec } from "../../../lib/text";
import { layoutText, type LetterPlace } from "../../../lib/textLayout";
import { emptyDoc } from "../../../store";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../../types";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { planWith } from "../../optimizer/stradaAEngine";
import { satin } from "../fontkit";
import { endsOf } from "../rtl";
import { applyRecipe } from "./apply";
import { spansFit } from "./divided";
import { measuredPass } from "./measured";
import type { RouteSpan, RouteStep } from "./types";
import { wholeColumns, withoutRecipe } from "./without";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};

// a T: the bar, and the stem over its middle. Sewn from the foot: a run up, the bar's two halves, the stem down
const T = (): DesignObject[] => [satin("bar", 0, -10, 12, -10, 2), satin("stem", 6, -11, 6, 0, 2)];
const half: Vec2 = [6, -10];
const routeT = (): RouteStep[] => [
  { object: "bar", via: [[6, 0], half], start: half, end: [0, -10], span: { from: half, to: [0, -10] } },
  { object: "bar", via: [[0, -10], half], start: half, end: [12, -10], span: { from: half, to: [12, -10], fromPairs: 1 } },
  { object: "stem", via: [[12, -10], [6, -10], [6, -11]], start: [6, -11], end: [6, 0] },
];
const changed = (k: number, span: Partial<Record<keyof RouteSpan | "sparse" | "underlay", unknown>>): RouteStep[] => routeT().map((s, i) => (i === k ? { ...s, span: { ...s.span, ...span } as RouteSpan } : s));

const font = (route?: RouteStep[]): EmbroideryFont => {
  const names = new Set(["T"]);
  return {
    kind: "embroidery", key: "emb:q", name: "Q", size: 10, minScale: 0.5, maxScale: 2, leading: 18, space: 4, advDefault: 14, adv: {}, kerning: {}, letterCase: "", defaultGlyph: "", direction: "ltr",
    colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true, autoSatin: false, namesOf: () => names,
    glyph: async (name) => (name === "T" ? { name, objects: T(), colors: [0, 0], width: 12, minX: 0, ...(route ? { route } : {}) } : null),
  };
};
/** An engine that finds nothing wrong: every recipe stays. */
const allGood = async (): Promise<PlanData> => ({ coords: new Float32Array(), flags: new Uint8Array(), objects: new Uint32Array(), threads: [], stats: { stitches: 0 }, basting: null, links: [] }) as unknown as PlanData;
/** «TT» as the program lays it out, its ids by place. */
async function lay(route?: RouteStep[], p: object = {}): Promise<DesignObject[]> {
  const spec = { group: "g", content: "TT", font: "emb:q", size: 10, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t1", borderThread: "t1", ...p } as TextSpec;
  const places = new Map<number, LetterPlace>();
  const laid = await layoutText(spec, font(route), places);
  const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
  const letters = new Map([...places].map(([n, at]) => [n, { ...at, ids: new Map([...at.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
  return measuredPass(spec, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters }, allGood);
}
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects });
const back = (objects: DesignObject[]) => withoutRecipe(docOf(objects)).objects;
const first = (objs: DesignObject[]) => objs.filter((o) => o.text?.letter === 1);

/** The same but for the last figures of a number. */
function alike(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < 1e-6;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return a === b;
  const [x, y] = [a, b] as Record<string, unknown>[];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => alike(x[k], y[k]));
}
const far = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

(async () => {
  // q.196
  const sewn = applyRecipe(T(), routeT())!;
  same("q.196 the objects, in sewing order", sewn.map((o) => o.id), ["bar-ltr1", "bar-v1", "bar-ltr2", "bar-v2", "stem-ltr1", "stem"]);
  const [v1, v2] = [sewn[1], sewn[3]];
  same("q.196 each stretch is the column's, with the whole column", [v1.visitOf, v2.visitOf, JSON.stringify(v1.paths) === JSON.stringify(T()[0].paths)], ["bar", "bar", true]);
  same("q.196 the underlay once, by the first; the pairs as written", [v1.span, v2.span], [{ from: half, to: [0, -10], underlay: "column" }, { from: half, to: [12, -10], underlay: "none", fromPairs: 1 }]);
  same("q.196 no start and no end on a stretch", [v1, v2].flatMap((o) => [o.start ?? null, o.end ?? null]), [null, null, null, null]);
  same("q.196 a stretch's two ends are its own", [endsOf(v1), endsOf(v2)], [[half, [0, -10]], [half, [12, -10]]]);
  same("q.196 a recipe with no stretch as before", applyRecipe(T(), [{ object: "bar", start: [0, -10], end: [12, -10] }, { object: "stem", start: [6, -11], end: [6, 0] }])!.map((o) => [o.id, o.visitOf ?? null]), [["bar", null], ["stem", null]]);

  // q.197
  const fits = (steps: RouteStep[], objects = T()) => spansFit(objects, steps);
  same("q.197 the right one", fits(routeT()), true);
  const [a, b, c] = routeT();
  const three = [a, { ...b, span: { from: half, to: [9, -10] as Vec2 } }, c, { ...b, span: { from: [9, -10] as Vec2, to: [12, -10] as Vec2 } }];
  same("q.197 three stretches, in any order and way", [fits(three), fits([three[3], a, c, { ...b, span: { from: [9, -10], to: half } }])], [true, true]);
  for (const [what, steps] of [
    ["a hole at a joint", changed(1, { from: [6.5, -10] })],
    ["a hole at a joint is a hole also with its pairs", changed(1, { from: [6.5, -10], fromPairs: 2 })],
    ["sewn twice at a joint", changed(1, { from: [5, -10] })],
    ["the joint not in the same numbers", changed(1, { from: [6.0001, -10] })],
    ["an end left short with no pairs", changed(1, { to: [11, -10] })],
    ["the whole column twice", [a, a, b, c]],
    ["one stretch and one step whole", [{ ...a, span: undefined }, b, c]],
    ["one stretch alone that leaves no end short", [{ ...a, span: { from: [12, -10] as Vec2, to: [0, -10] as Vec2 } }, c]],
    ["a stretch of nothing", changed(0, { to: half })],
    ["half a pair", changed(1, { fromPairs: 0.5 })],
    ["fewer than no pairs", changed(1, { fromPairs: -1 })],
    ["a point that is not one", changed(1, { from: [6, null] })],
    ["one place without the other", changed(1, { fromAt: 0.5 })],
    ["a place past the end", changed(1, { fromAt: 0.5, toAt: 1.1 })],
    ["a sparse zigzag", changed(1, { sparse: true })],
    ["an underlay of its own", changed(1, { underlay: "own" })],
  ] as [string, RouteStep[]][]) same(`q.197 ${what}`, fits(steps), false);
  same("q.197 an end left short with its pairs", fits(changed(1, { to: [11, -10], toPairs: 2 })), true);
  // the bar not divided, and short where the needle leaves it
  const alone = (span: Partial<RouteSpan>): RouteStep[] => [{ object: "bar", start: [0, -10], end: [11, -10], span: { from: [0, -10], to: [11, -10], ...span } }, c];
  same("q.197 one stretch alone, an end left short: with its pairs, without", [fits(alone({ toPairs: 2 })), fits(alone({}))], [true, false]);
  for (const [what, st] of [["over foam", { foam: {} }], ["two colours", { bisatin: true }], ["a running stitch", { type: "running" }]] as const) {
    const objects = T().map((o) => (o.id === "bar" ? ({ ...o, stitch: { ...o.stitch, ...st } } as unknown as DesignObject) : o));
    same(`q.197 a column that can't be divided: ${what}`, [fits(routeT(), objects), applyRecipe(objects, routeT())], [false, null]);
  }
  // a zero: its first and last rows are at one place, on the right
  const ring = (r: number) => ({ closed: false, nodes: Array.from({ length: 73 }, (_, i) => ({ p: [10 + r * Math.cos((i * Math.PI) / 36), r * Math.sin((i * Math.PI) / 36)] as Vec2 })) });
  const zero = [{ ...satin("o", 0, 0, 0, 5, 2), paths: [ring(9), ring(7)] } as DesignObject];
  const [right, left]: Vec2[] = [[18, 0], [2, 0]];
  const round = (s1: object, s2: object): RouteStep[] => [{ object: "o", start: right, end: left, span: { from: right, to: left, ...s1 } }, { object: "o", start: left, end: right, span: { from: left, to: right, ...s2 } }];
  same("q.197 a zero in two halves, by the places written", fits(round({ fromAt: 0, toAt: 0.5 }, { fromAt: 0.5, toAt: 1 }), zero), true);
  same("q.197 …both from the bottom", fits([{ ...round({}, {})[0], span: { from: left, to: right, fromAt: 0.5, toAt: 0 } }, round({}, { fromAt: 0.5, toAt: 1 })[1]], zero), true);
  same("q.197 …without the places: the same half twice", fits(round({}, {}), zero), false);
  same("q.197 …the same half twice", fits(round({ fromAt: 0, toAt: 0.5 }, { fromAt: 0.5, toAt: 0 }), zero), false);
  same("q.197 …a place far from its point", fits(round({ fromAt: 0, toAt: 0.6 }, { fromAt: 0.6, toAt: 1 }), zero), false);

  // q.198
  const pairsIn = (steps: RouteStep[], size: number) => applyRecipe(T(), steps, undefined, ([x, y]) => [x * size, y * size])!.flatMap((o) => (o.span ? [[o.span.fromPairs ?? 0, o.span.toPairs ?? 0]] : []));
  const short = changed(1, { to: [11, -10], toPairs: 2 });
  same("q.198 at 70 %, 100 %, 140 %, 200 %", [0.7, 1, 1.4, 2].map((s) => pairsIn(short, s)[1]), [[1, 2], [1, 2], [1, 3], [1, 4]]);

  same("q.198 one stretch alone: one object, with the underlay", applyRecipe(T(), alone({ toPairs: 2 }), undefined, ([x, y]) => [x * 1.4, y * 1.4])!.slice(0, 1).map((o) => [o.id, o.visitOf, o.span!.underlay, o.span!.toPairs]), [["bar-v1", "bar", "column", 3]]);

  // q.199
  const plain = await lay();
  const one = await lay(routeT());
  same("q.199 both letters by the recipe", one.map((o) => o.id), ["x0-ltr1", "x0-v1", "x0-ltr2", "x0-v2", "x1-ltr1", "x1", "x2-ltr1", "x2-v1", "x2-ltr2", "x2-v2", "x3-ltr1", "x3"]);
  same("q.199 the stretches are one piece of the letter", first(one).map((o) => o.nova?.letterPiece?.piece ?? null), [null, 0, null, 0, null, 1]);
  for (const [what, p] of [["as laid out", {}], ["half size", { size: 5 }], ["double", { size: 20 }], ["on an arc", { arc: 60 }], ["on a tight arc", { arc: 300 }], ["turned", { rotation: 30 }], ["trimmed between the letters", { nova: { link: "trim" } }]] as const) {
    const [got, want] = [await lay(routeT(), p), await lay(undefined, p)];
    check(got.some((o) => o.visitOf) && got.every((o, i) => !o.span || !got[i + 2]?.span || far(o.span.from, got[i + 2].span!.from) === 0), `q.199 ${what}: divided, and its stretches still meet`);
    check(alike(back(got), want), `q.199 ${what}: without the recipe as from a font with none`);
  }
  for (const [what, m] of [["moved", [1, 0, 0, 1, 12, -3]], ["scaled", [3, 0, 0, 3, 0, 0]], ["turned", [Math.cos(0.4), Math.sin(0.4), -Math.sin(0.4), Math.cos(0.4), 0, 0]], ["wider only", [1.4, 0, 0, 1, 0, 0]], ["mirrored", [-1, 0, 0, 1, 0, 0]]] as [string, Mat][]) {
    const to = (objs: DesignObject[]) => objs.map((o) => transformObject(o, m));
    check(alike(back(to(one)), to(plain)), `q.199 ${what} in the design`);
  }
  const lone = await lay(alone({ toPairs: 2 }));
  check(lone.some((o) => o.visitOf) && alike(back(lone), plain), "q.199 a column only left short");
  check(alike(back(JSON.parse(JSON.stringify(one))), plain), "q.199 saved and opened again");
  const bare = (objs: DesignObject[]) => objs.map((o) => ({ ...o, id: "", text: { ...o.text!, group: "" } }));
  check(alike(bare(back(freshCopies(docOf(one), one).objects)), bare(plain)), "q.199 a copied lettering");
  const every = (f: (o: DesignObject) => DesignObject) => (objs: DesignObject[]) => objs.map((o) => (o.stitch.type === "satin" ? f(o) : o));
  const denser = every((o) => ({ ...o, stitch: { ...o.stitch, spacing: 0.6 } }) as DesignObject);
  check(alike(back(denser(one)), denser(plain)), "q.199 a setting changed on all its columns stays");
  for (const [what, objs] of [
    ["the second stretch deleted", one.filter((o) => o.id !== "x0-v2")],
    ["the first stretch deleted: the other, with its pair, looks like a column left short", one.filter((o) => o.id !== "x0-v1")],
    ["one stretch twice", one.flatMap((o) => (o.id === "x0-v2" ? [o, { ...o, id: "again" }] : [o]))],
    ["one stretch with another density", one.map((o) => (o.id === "x0-v2" ? ({ ...o, stitch: { ...o.stitch, spacing: 0.6 } } as DesignObject) : o))],
    ["one stretch moved", one.map((o) => (o.id === "x0-v2" ? transformObject(o, [1, 0, 0, 1, 2, 0]) : o))],
    ["one stretch hidden", one.map((o) => (o.id === "x0-v2" ? { ...o, visible: false } : o))],
  ] as [string, DesignObject[]][]) {
    const got = back(objs);
    same(`q.199 ${what}: that letter as it is`, first(got).map((o) => o.id), first(objs).map((o) => o.id));
    same(`q.199 …and the next one without its recipe (${what})`, got.some((o) => o.text?.letter === 2 && o.nova?.letterPiece), false);
  }

  // the bar in three: the middle one gone, the two left have their ends at the bar's
  const m3 = await lay([a, { ...b, end: [9, -10], span: { from: half, to: [9, -10], fromPairs: 1, toPairs: 1 } }, { ...b, via: undefined, start: [9, -10], span: { from: [9, -10], to: [12, -10] } }, c]);
  check(m3.filter((o) => o.visitOf === "x0").every((o) => o.nova!.letterPiece!.stretches === 3) && alike(back(m3), plain), "q.199 a column in three");
  for (const [what, id] of [["first", "x0-v1"], ["middle", "x0-v2"], ["last", "x0-v3"]]) {
    const objs = m3.filter((o) => o.id !== id);
    same(`q.199 of three, the ${what} deleted: that letter as it is`, first(back(objs)), first(objs));
  }

  // q.200
  const eng = optimizerEngine();
  /** The points on the bar's two sides: not those of the tie-ins and tie-offs, that are inside it. */
  const rows = (objs: DesignObject[]) => {
    const doc = { ...docOf(objs), threads: [{ id: objs[0].thread, name: "", color: "#000000", brand: "", code: "" }] }, p = planWith(eng, doc), out: string[] = [];
    p.flags.forEach((f, i) => {
      const o = objs[p.objects[i]];
      if (!(f & (FLAG.COMMANDS | FLAG.UNDERLAY)) && o && (o.visitOf ?? o.id) === "bar" && Math.abs(Math.abs(p.coords[2 * i + 1] + 10) - 1) < 1e-3) out.push(`${p.coords[2 * i].toFixed(2)} ${p.coords[2 * i + 1].toFixed(2)}`);
    });
    return out;
  };
  const [whole, cut] = [rows([T()[0]]), rows(applyRecipe(T(), routeT().map((s) => (s.span ? { ...s, span: { from: s.span.from, to: s.span.to } } : s)))!)];
  const missing = [...new Set(whole)].filter((q) => !cut.includes(q));
  same("q.200 every row of the bar is sewn", [whole.length > 40, missing], [true, []]);
  // the second stretch begins where the row before it ends
  check(cut.length <= new Set(whole).size + 1, `q.200 …and none twice (${cut.length} points, ${new Set(whole).size} places)`);

  // q.257: «Ottimizza» starts from the lettering as sewn too: each column once, not once a stretch
  const tt = docOf(await lay(routeT())), taken = wholeColumns(tt)!;
  const satins = taken.objects.filter((o) => o.stitch.type === "satin");
  check(tt.objects.filter((o) => o.stitch.type === "satin").length === 6, "q.257 «TT» as sewn: two stretches of the bar and the stem, twice");
  check(satins.length === 4 && satins.every((o) => !o.span && !o.visitOf), `q.257 made whole: a bar and a stem a letter (${satins.length})`);
  same("q.257 the runs stay", taken.objects.filter((o) => o.stitch.type !== "satin"), tt.objects.filter((o) => o.stitch.type !== "satin"));
  const undivided = docOf(await lay());
  check(wholeColumns(undivided) === undivided, "q.257 no divided column: the design itself");
  const gone = tt.objects.findIndex((o) => o.span);
  same("q.257 a stretch deleted: not to be taken in pieces", wholeColumns(docOf(tt.objects.filter((_, i) => i !== gone))), null);

  done("divided");
})();
