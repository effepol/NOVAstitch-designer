// The place of each letter of an embroidery font, given to the lettering passes (contract rev 2518: the
// recipes of the font files). What must hold: a point of the glyph taken through `place` is where the
// layout put that same point, whatever the size, arc, path or alignment; each laid-out object knows its
// object in the font; the layout itself is the same with and without it.

import { check, done } from "./testkit";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { layoutLettering } from "../../lib/text";
import { defaultFill, defaultSatin } from "../../lib/geometry";
import type { EmbroideryFont } from "../../lib/fonts";
import type { TextSpec } from "../../lib/text";
import type { DesignObject, SubPath, Vec2 } from "../../types";
import { registerTextPass } from "./textPasses";

const line = (a: Vec2, b: Vec2): SubPath => ({ closed: false, nodes: [{ p: a }, { p: b }] });
const obj = (id: string, p: Partial<DesignObject>): DesignObject =>
  ({ id, name: id, thread: "t", visible: true, locked: false, paths: [], stitch: { type: "fill", ...defaultFill() }, trimAfter: false, stopAfter: false, ...p }) as DesignObject;
// a letter of three pieces, not in one go: two satins and a fill
const glyphObjects = (): DesignObject[] => [
  obj("left", { paths: [line([0, 0], [0, -10]), line([1.5, 0], [1.5, -10])], stitch: { type: "satin", ...defaultSatin() }, colorSortIndex: 2 }),
  obj("right", { paths: [line([6, 0], [6, -10]), line([7.5, 0], [7.5, -10])], stitch: { type: "satin", ...defaultSatin() }, colorSortIndex: 1 }),
  obj("dot", { paths: [{ closed: true, nodes: [{ p: [3, -14] }, { p: [5, -14] }, { p: [5, -12] }, { p: [3, -12] }] }] }),
];
const names = new Set("ABC".split(""));
const font = (extra: Partial<EmbroideryFont> = {}): EmbroideryFont => ({
  kind: "embroidery", key: "emb:places", name: "Places", size: 10, minScale: 1, maxScale: 1, leading: 18, space: 4, advDefault: null,
  adv: { A: 9, B: 9, C: 9 }, kerning: { "A B": 0.7 }, letterCase: "", defaultGlyph: "�", direction: "ltr", colors: ["#000000"], names, variant: "ltr",
  variants: ["ltr", "rtl"], reversible: true, autoSatin: false, namesOf: () => names,
  glyph: async (name) => (names.has(name) ? { name, objects: glyphObjects(), colors: [0, 0, 0], width: 7.5, minX: 0.4 } : null),
  ...extra,
});
const spec = (p: Partial<TextSpec>): TextSpec =>
  ({ group: "g", content: "AB C", font: "emb:places", size: 10, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [3, 7], style: "fill", borderWidth: 1, fillAngle: 45, thread: "t", borderThread: "t", ...p }) as TextSpec;

/** The largest distance between a glyph's node taken through `place` and the laid-out node; NaN: something is missing. */
function worst(objs: DesignObject[], places: ReadonlyMap<number, LetterPlace>): number {
  let d = 0;
  for (const o of objs) {
    const at = places.get(o.text!.letter!);
    const src = at?.glyph.objects.find((g) => g.id === at.ids.get(o.id));
    if (!at || !src) return NaN;
    src.paths.forEach((sp, i) =>
      sp.nodes.forEach((n, k) => {
        const p = at.place(n.p);
        const q = o.paths[i].nodes[k].p;
        d = Math.max(d, Math.hypot(p[0] - q[0], p[1] - q[1]));
      }),
    );
  }
  return d;
}
/** The objects without their ids, which are new at every layout. */
const shape = (objs: DesignObject[]) => JSON.stringify(objs.map(({ id: _id, ...o }) => o));

async function main() {
  const cases: [string, Partial<TextSpec>, number][] = [
    ["as the font is", {}, 3],
    ["at 170 %, spaced", { size: 17, letterSpacing: 1.2, wordSpacing: 2 }, 3],
    ["on an arc, turned", { arc: 80, rotation: 25, align: "center" }, 3],
    ["on a path", { path: [[0, 0], [30, 12], [70, 0]], pathAlign: "center" }, 3],
    ["two lines, block, letters spread", { content: "ABC\nAB CABC", align: "blockLetters" }, 9],
    ["back and forth", { content: "ABC\nABC", backAndForth: true }, 6],
  ];
  for (const [name, p, letters] of cases) {
    const places = new Map<number, LetterPlace>();
    const objs = await layoutText(spec(p), font(), places);
    const d = worst(objs, places);
    check(places.size === letters && d < 1e-9, `${name}: every point of the glyph goes where the layout put it (${places.size} letters, ${d} mm)`);
    check([...places.values()].every((l) => l.asFont), `${name}: the letters are as in the font`);
    check(shape(objs) === shape(await layoutText(spec(p), font())), `${name}: the same objects as without the places`);
  }

  // the order of the font changed: said, so a recipe made for that order is not put on it
  const sorted = new Map<number, LetterPlace>();
  await layoutText(spec({ colorSort: "all" }), font({ sortable: true }), sorted);
  check(sorted.size === 3 && [...sorted.values()].every((l) => !l.asFont), "colours sorted: the letters are not as in the font");
  const routed = new Map<number, LetterPlace>();
  await layoutText(spec({}), font({ autoSatin: true }), routed);
  check(routed.size === 3 && [...routed.values()].every((l) => !l.asFont), "satins routed by the font's auto-satin: the letters are not as in the font");

  // a lettering pass gets them, for a new lettering and for an edit
  const seen: (ReadonlyMap<number, LetterPlace> | undefined)[] = [];
  const off = registerTextPass({ id: "test.places", module: "test", pass: (_s, objs, ctx) => (seen.push(ctx.letters), objs) });
  const first = await layoutLettering(spec({}), font());
  await layoutLettering(spec({ size: 12 }), font(), first);
  off();
  check(seen.length === 2 && seen.every((m) => m?.size === 3) && worst(first, seen[0]!) < 1e-9, "a pass gets the letters' places, new lettering and edit");

  done("letter places");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
