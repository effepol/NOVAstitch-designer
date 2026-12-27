// Module q (B112, PR 4): a letter whose whole pieces leave thread in sight gets a recipe that divides a column.
//   q.202 found for such a letter, on the engine without defects at every size, starting and ending where the font does
//   q.203 none for a letter already sewn clean by whole pieces, for a fill, two threads, too many columns
//   q.204 a zero: the places along the column are written, and only there
//   q.204b a zero that closes a hair short: whatever its start and end, every half sewn once
//   q.210 the net: a part of a column left without stitches is seen on the engine's plan
//   q.205 for a font: beside the other recipes, never in place of one; kept for the next time; in the .nsd file, not in
//         Ink/Stitch's zip
//   q.206 the start and the end set by hand stay
//   q.207 parts that do not touch: each by itself, a trim between them and no other; the drawing stays where it is as good

import { check, done } from "../../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { mapGeometry } from "../../../lib/textLayout";
import { groupMeasure, zeroAlong } from "../../optimizer/gruppo";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { planWith } from "../../optimizer/stradaAEngine";
import { fillRect, satin, wasmEngine, wireAppEngine } from "../fontkit";
import { fontZip } from "../folder";
import { emptyGlyph, newFont, type FontProject } from "../model";
import { fontFile, letteringFont, readFontFile } from "../nsdFont";
import { readZip } from "../../../lib/zip";
import { applyRecipe } from "./apply";
import { columnsOf, dividedRecipe, stepsOfRoute } from "./divideRecipe";
import { prepareLetter } from "./divide";
import { emptyDoc } from "./emptyDoc";
import { fontRecipes } from "./fontRecipes";
import { recipeInput } from "./input";
import { Letter, letterRecipes } from "./recipes";
import type { FontLetter, RouteStep } from "./types";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const SIZES = [1, 0.7, 1.4];

// a T sewn from its foot and back to it: the needle goes up under the stem, and the bar has to be sewn from the middle out
const T = (): DesignObject[] => [satin("bar", 0, -14, 12, -14, 2), satin("stem", 6, 0, 6, -15, 2)];
const FOOT: Vec2 = [6, 0];
const letter = (name: string, objects: DesignObject[], more: Partial<FontLetter> = {}): FontLetter => ({ name, advance: 11, objects, drawn: objects, ...more });
const font = (letters: Record<string, DesignObject[]>): FontProject => {
  const f = newFont();
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  for (const [ch, objects] of Object.entries(letters)) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects };
  return f;
};

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const inText = (objs: DesignObject[]) => objs.map((o) => ({ ...o, text: { group: "g", letter: 0, glyph: "x" } }) as unknown as DesignObject);
  const clean = (objects: DesignObject[], steps: RouteStep[]) =>
    SIZES.every((s) => {
      const place = ([x, y]: Vec2): Vec2 => [x * s, y * s];
      const sewn = inText(applyRecipe(objects.map((o) => mapGeometry(o, place, null)), steps, undefined, place)!);
      return zeroAlong(groupMeasure({ ...emptyDoc(), threads: [{ id: objects[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: sewn } as StitchDocument, sewn, eng));
    });

  // q.202: started and ended by hand at the foot, where whole pieces can't do it
  const foot: Partial<FontLetter> = { start: { object: "stem", t: 0 }, end: { object: "stem", t: 0 } };
  same("q.202 whole pieces: no recipe from the foot to the foot", letterRecipes([letter("T", T(), foot)], eng, { minScale: 0.7, maxScale: 1.4 }).size, 0);
  const found = dividedRecipe(letter("T", T(), foot), eng, SIZES);
  check(found?.cuts === 1 && !found.second, `q.202 with the bar divided there is one (${found?.cuts} cuts)`);
  if (found) {
    same("q.202 the bar in two, then the stem over it", found.steps.map((x) => [x.object, !!x.span]), [["bar", true], ["bar", true], ["stem", false]]);
    check(clean(T(), found.steps), "q.202 without defects at every size");
    same("q.202 the same answer again", dividedRecipe(letter("T", T(), foot), eng, SIZES), found);
    same("q.204 no places written on a straight column", found.steps.some((x) => x.span?.fromAt !== undefined), false);
    // q.206
    check(dist(found.steps[0].via![0], FOOT) < 0.3 && dist(found.steps[2].end, FOOT) < 0.3, "q.206 from the foot to the foot, as set by hand");
  }

  // q.203
  for (const [what, objects] of [
    ["a fill", [...T(), fillRect("f", 0, -10, 5, 10, 0)]],
    ["two threads", T().map((o, i) => (i ? o : { ...o, thread: "k2" }))],
    ["ten columns", Array.from({ length: 10 }, (_, i) => satin(`c${i}`, i, 0, i, -10, 1.5))],
    ["nothing", []],
  ] as [string, DesignObject[]][]) same(`q.203 ${what}`, columnsOf(objects), null);

  // q.204: a zero, from its closure down to the bottom and back
  const ring = (r: number) => ({ closed: false, nodes: Array.from({ length: 73 }, (_, i) => ({ p: [10 + r * Math.sin((i * Math.PI) / 36), -10 - r * Math.cos((i * Math.PI) / 36)] as Vec2 })) });
  const zero = [{ ...satin("o", 0, 0, 0, 5, 2), paths: [ring(9), ring(7)] } as DesignObject];
  const r = prepareLetter(columnsOf(zero)!)([10, -2], [10, -2]).route;
  const steps = r && stepsOfRoute(r, zero);
  check(!!steps, "q.204 a zero from its bottom to its bottom");
  if (steps) check(steps.every((s) => !s.span || (s.span.fromAt !== undefined && s.span.toAt !== undefined)), "q.204 the places are written where the column closes");

  // q.204b: its two ends 0.0005 mm apart
  const open = (r: number, gap: number) => ({ closed: false, nodes: Array.from({ length: 73 }, (_, i) => ({ p: [10 + r * Math.sin((i * (2 * Math.PI - gap)) / 72), -10 - r * Math.cos((i * (2 * Math.PI - gap)) / 72)] as Vec2 })) });
  const nearly = [{ ...satin("o", 0, 0, 0, 5, 2), paths: [open(9, 0.0005 / 8), open(7, 0.0005 / 8)] } as DesignObject];
  const routeOf = prepareLetter(columnsOf(nearly)!);
  const around = Array.from({ length: 12 }, (_, i): Vec2 => [10 + 8 * Math.sin((i * Math.PI) / 6), -10 - 8 * Math.cos((i * Math.PI) / 6)]);
  let [n, unsaid, half] = [0, 0, 0];
  for (const a of around) for (const b of around) {
    const way = routeOf(a, b).route;
    const st = way && stepsOfRoute(way, nearly);
    if (!st || !st.some((x) => x.span)) continue;
    n++;
    if (st.some((x) => x.span && x.span.fromAt === undefined)) unsaid++;
    const sewn = inText(applyRecipe(nearly, st, undefined, (p) => p)!);
    const plan = planWith(eng, { ...emptyDoc(), threads: [{ id: nearly[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: sewn } as StitchDocument);
    // a stitch in every twelfth of the ring, on its outer side
    const c = plan.coords;
    const there = new Set<number>();
    for (let i = 0; i < plan.flags.length; i++) if (Math.hypot(c[2 * i] - 10, c[2 * i + 1] + 10) > 8.6) there.add(Math.floor(((Math.atan2(c[2 * i] - 10, -10 - c[2 * i + 1]) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 6)));
    if (there.size < 12) half++;
  }
  check(n > 100 && !unsaid && !half, `q.204b a zero that closes 0.0005 mm short: ${n} ways, ${unsaid} without their places, ${half} with a part not sewn`);

  // q.210: a recipe that sews the bar's left half twice and never the right one shows no thread in sight: it is not clean
  const bar = [satin("bar", 0, -14, 12, -14, 2)];
  const halves = new Letter(letter("-", bar), eng, SIZES, 0, { start: false, end: false });
  const spans = (a: [number, number], b: [number, number]): RouteStep[] => [a, b].map(([x, y]) => ({ object: "bar", start: [x, -14], end: [y, -14], span: { from: [x, -14], to: [y, -14] } }));
  same("q.210 one half twice and the other never: refused", halves.clean(spans([0, 6], [6, 0])), null);

  // q.207: the T and a dot beside its foot
  const dot = satin("dot", 14, 0, 14, -2, 2);
  const parts = dividedRecipe(letter("T.", [...T(), dot], { start: foot.start }), eng, SIZES);
  check(!!parts, "q.207 a letter in two parts has one");
  if (parts) {
    same("q.207 one trim, before the dot", parts.steps.filter((x) => x.link).map((x) => [x.object, x.link, !!x.via]), [["dot", "trim", false]]);
    check(dist((parts.steps[0].via ?? [parts.steps[0].start])[0], FOOT) < 0.3, "q.207 from where the hand says");
    const sewn = inText(applyRecipe([...T(), dot], parts.steps, undefined, (p) => p)!);
    const m = groupMeasure({ ...emptyDoc(), threads: [{ id: dot.thread, name: "", color: "#000000", brand: "", code: "" }], objects: sewn } as StitchDocument, sewn, eng);
    check(m.trims === 2 && zeroAlong(m, 1), `q.207 sewn: a trim a part, nothing in sight (${m.trims}, ${m.sight})`);
  }
  const drawnWell = [{ ...satin("stem", 6, 0, 6, -15, 2), trimAfter: true } as DesignObject, dot];
  same("q.207 drawn as well as that: the drawing stays", dividedRecipe(letter("|.", drawnWell), eng, SIZES), null);
  same("q.207 the end set by hand in the part sewn first: none", dividedRecipe(letter("T.", [...T(), dot], foot), eng, SIZES), null);

  // q.205: the T, its foot set by hand as its start and its end, and an L whole pieces can sew
  const L = [satin("foot", 1, -1, 9, -1, 2), satin("stem", 1, -15, 1, 0, 2)];
  const f = font({ T: T(), L });
  const input = recipeInput(f);
  Object.assign(input.letters.find((l) => l.name === "T")!, foot);
  const all = await fontRecipes(input, eng);
  same("q.205 one or the other, never both", [Object.keys(all.steps), Object.keys(all.divided)], [["L"], ["T"]]);
  const again = await fontRecipes(input, eng, all.kept);
  same("q.205 kept: the same", [again.steps, again.divided], [all.steps, all.divided]);
  const file = await fontFile(f, "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11", 1, { ...all.others, ...all.steps, ...all.divided });
  const read = (await letteringFont(readFontFile(file.bytes), "x").glyph("T"))!;
  check(!!read.route?.some((s) => s.span), "q.205 in the .nsd file, and read back");
  const zip = await fontZip(f, wasmEngine, null, undefined, all.steps);
  if (!zip.ok) return check(false, zip.message);
  const svg = (await readZip(zip.bytes)).map((x: { bytes: Uint8Array }) => new TextDecoder().decode(x.bytes)).find((x: string) => x.includes("<svg"))!;
  same("q.205 not in Ink/Stitch's zip: four columns, each once", (svg.match(/inkstitch:satin_column="true"/gi) ?? []).length, 4);

  done("divideRecipe");
})();
