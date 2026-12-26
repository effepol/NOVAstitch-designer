// Module q (B112, PR 4b): a letter has more than one route, and the lettering takes the ones that meet best, word by word.
//   q.207 the routes that go in the file: only the ones that shorten the way between letters, six with the recipe at most;
//         the same every time, and from what was kept
//   q.208 in the file, for our lettering only: the recipe is still the one route of the standard; one that can't be read is
//         left out; none without the recipe
//   q.209 the choice in a word: each letter ends near where the next one starts; a word with nothing to gain stays
//   q.210 the engine has the last word: a word is changed only when better, never at the cost of the way to the next word
//   q.211 «Ottimizza» starts from the same clean letters

import { check, done } from "../../core/testkit";
import type { EmbroideryFont } from "../../../lib/fonts";
import type { TextSpec } from "../../../lib/text";
import { layoutText, type LetterPlace } from "../../../lib/textLayout";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { planWith } from "../../optimizer/stradaAEngine";
import { satin, wireAppEngine } from "../fontkit";
import type { PlacedLetter } from "../lettering";
import { emptyGlyph, newFont } from "../model";
import { fontFile, letteringFont, readFontFile } from "../nsdFont";
import { fontRecipes } from "./fontRecipes";
import { recipeInput } from "./input";
import { betterWords, measure, measuredPass, type Planner } from "./measured";
import { MOST_ROUTES, moreRoutes } from "./moreRoutes";
import type { FontLetter, RouteStep } from "./types";
import { withoutRecipe } from "./without";
import { chooseRoutes } from "./wordRoutes";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};
const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";

// one post from its foot up, or from its top down
const I = (): DesignObject[] => [satin("i", 1, 0, 1, -10, 2)];
const up: RouteStep[] = [{ object: "i", start: [1, 0], end: [1, -10] }];
const down: RouteStep[] = [{ object: "i", start: [1, -10], end: [1, 0] }];

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const plan: Planner = async (d) => planWith(eng, d);

  // q.207
  const post = (name: string): FontLetter => ({ name, advance: 4, objects: I() });
  const more = (others: RouteStep[][]) => moreRoutes([post("n"), post("u")], () => up, () => others, () => 0, [1]);
  same("q.207 the other way of a post is worth its place", more([down]), { n: [down], u: [down] });
  same("q.207 the recipe again is not", more([up]), {});
  same("q.207 a font of one letter alone with itself", Object.keys(moreRoutes([post("n")], () => up, () => [down], () => 0, [1])), ["n"]);
  same("q.207 a letter without a recipe has none", moreRoutes([post("n")], () => undefined, () => [down], () => 0, [1]), {});
  const many = Array.from({ length: 30 }, (_, k): RouteStep[] => [{ object: "i", start: [k % 6, -k / 3], end: [k % 5, -(29 - k) / 3] }]);
  const most = Math.max(...Object.values(moreRoutes([..."abcdefgh"].map((c, k) => ({ ...post(c), advance: 3 + k })), (n) => [{ object: "i", start: [0, -n.charCodeAt(0) % 9], end: [4, -n.charCodeAt(0) % 7] }], () => many, () => 0, [1])).map((r) => r.length));
  check(most > 1 && most < MOST_ROUTES, `q.207 never more than ${MOST_ROUTES} with the recipe (${most} others)`);

  // the font: three letters whole pieces can sew from more than one end
  const f = newFont();
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  for (const [ch, objects] of Object.entries({
    n: [satin("l", 1, 0, 1, -10, 2), satin("top", 1, -9, 8, -9, 2), satin("r", 8, 0, 8, -10, 2)],
    u: [satin("l", 1, 0, 1, -10, 2), satin("low", 1, -1, 8, -1, 2), satin("r", 8, 0, 8, -10, 2)],
    i: I(),
  })) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects };
  const got = await fontRecipes(recipeInput(f), eng);
  check(Object.keys(got.more).length > 0, `q.207 the font has letters with other routes (${Object.keys(got.more)})`);
  const again = await fontRecipes(recipeInput(f), eng, JSON.parse(JSON.stringify(got.kept)));
  same("q.207 kept: the same", again.more, got.more);

  // q.208
  const steps = { ...got.others, ...got.steps, ...got.divided };
  const bytes = async (m = got.more) => (await fontFile(f, ID, 1, steps, "", m)).bytes;
  const file = await bytes();
  const doc = JSON.parse(new TextDecoder().decode(file));
  const KEY = "app.novastitch.designer.letter";
  const letter = Object.keys(got.more)[0];
  const at = doc.font.glyphs.findIndex((g: { name: string }) => g.name === letter);
  same("q.208 one route for all, the others under our own key", [Array.isArray(doc.font.glyphs[at].route.steps), doc.font.glyphs[at].routes, doc.font.glyphs[at].ext[KEY].routes.length], [true, undefined, got.more[letter].length]);
  const read = (d: unknown): EmbroideryFont => letteringFont(readFontFile(new TextEncoder().encode(JSON.stringify(d))), ID);
  const glyph = async (fn: (g: { route: { for: string }; ext: Record<string, { routes: { steps: unknown }[] }> }) => void) => {
    const d = structuredClone(doc);
    fn(d.font.glyphs[at]);
    return (await read(d).glyph(letter))!;
  };
  same("q.208 read back", (await glyph(() => {})).routes?.length, got.more[letter].length);
  same("q.208 one that can't be read is left out, and the recipe stays", await glyph((g) => (g.ext[KEY].routes[0].steps = "no")).then((g) => [g.routes?.length ?? 0, !!g.route]), [got.more[letter].length - 1, true]);
  same("q.208 a recipe that is not the letter's: none of them", await glyph((g) => (g.route.for = "sha256:0")).then((g) => [g.route, g.routes]), [undefined, undefined]);

  // q.209: three posts 4 mm apart, each sewn up: the second is better sewn down
  const placed = (n: number, dx: number): [PlacedLetter, LetterPlace] => [
    { letter: n, char: "i", objs: I().map((o) => ({ ...o, id: `x${n}` })) } as unknown as PlacedLetter,
    { glyph: { name: "i", objects: I(), colors: [0], width: 2, minX: 0, route: up, routes: [down] }, ids: new Map([[`x${n}`, "i"]]), place: ([x, y]: Vec2): Vec2 => [x + dx, y], asFont: true, word: 0 },
  ];
  const three = [placed(1, 0), placed(2, 4), placed(3, 8)];
  const pick = (word: number[], free = [true, true, true]) => chooseRoutes(three.map(([l]) => l), new Map(three.map(([l, p]) => [l.letter, p])), three.map(([l]) => l.objs), free, word, 3)?.map((s) => s?.[0].start[1] ?? null) ?? null;
  same("q.209 up, down, up", pick([0, 0, 0]), [null, -10, null]);
  same("q.209 letters of three words: each its recipe", pick([0, 1, 2]), null);
  same("q.209 a letter whose recipe does not count here is not changed", pick([0, 0, 0], [true, false, true])?.[1] ?? null, null);

  // q.210: the measure of a word is asked of the engine
  const objs = (route: RouteStep[], dx: number, n: number): DesignObject[] => I().map((o) => ({ ...o, id: `p${n}`, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((q) => ({ p: [q.p[0] + dx, q.p[1]] as Vec2 })) })), start: [route[0].start[0] + dx, route[0].start[1]], end: [route[0].end[0] + dx, route[0].end[1]], text: { group: "g", letter: n, glyph: "i" } }) as unknown as DesignObject);
  const design = { ...emptyDoc(), threads: [{ id: I()[0].thread, name: "", color: "#000000", brand: "", code: "" }] } as StitchDocument;
  // two posts so near that the machine sews on from top to top; from the top of one to the foot of the next it cuts
  const allUp = [0, 1].map((n) => objs(up, n * 2.2, n));
  const turned = [allUp[0], objs(down, 2.2, 1)];
  const which = async (now: DesignObject[][], other: DesignObject[][], word: number[]) => (await betterWords(design, now, other, word, plan)).map((o) => other.indexOf(o) >= 0 && now.indexOf(o) < 0);
  same("q.210 the better word is taken", await which(allUp, turned, [0, 0]), [false, true]);
  same("q.210 the worse one is not", await which(turned, allUp, [0, 0]), [false, false]);
  same("q.210 the same word stays as it is", await which(allUp, allUp.map((o) => [...o]), [0, 0]), [false, false]);

  // the whole way: laid out with and without the other routes
  const lay = async (font: EmbroideryFont, content: string, p: object = {}): Promise<DesignObject[]> => {
    const spec = { group: "g", content, font: font.key, size: font.size, letterSpacing: -1.2, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [0, 0], style: "fill", borderWidth: 1, fillAngle: 45, thread: design.threads[0].id, borderThread: design.threads[0].id, ...p } as TextSpec;
    const places = new Map<number, LetterPlace>();
    const laid = await layoutText(spec, font, places);
    const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
    const letters = new Map([...places].map(([n, x]) => [n, { ...x, ids: new Map([...x.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
    return measuredPass(spec, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters, doc: design }, plan);
  };
  const [withMore, only] = [letteringFont(readFontFile(file), ID), letteringFont(readFontFile(await bytes({})), ID)];
  let changed = 0;
  for (const word of ["ii", "ini", "ii ii"]) {
    const [a, b] = [await lay(withMore, word), await lay(only, word)];
    const [m, n] = [await measure(design, [a], plan), await measure(design, [b], plan)];
    if (JSON.stringify(a) !== JSON.stringify(b)) changed++;
    check(m.trims <= n.trims && m.jumps <= n.jumps && m.piecesLen <= n.piecesLen + 0.01 && m.sight <= n.sight + (m.trims < n.trims ? 3 : 0) + 0.01, `q.210 «${word}»: never worse (${n.trims}/${n.sight.toFixed(2)} → ${m.trims}/${m.sight.toFixed(2)})`);
    // q.211
    const bare = (o: DesignObject[]) => withoutRecipe({ ...design, objects: o }).objects;
    same(`q.211 «${word}»: the same clean letters`, bare(a), bare(b));
  }
  check(changed > 0, `q.210 some words are sewn by the other routes (${changed} of 3)`);

  done("wordRoutes");
})();
