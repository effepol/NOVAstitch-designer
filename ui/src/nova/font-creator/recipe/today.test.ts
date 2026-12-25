// Module q (B62, B68, PR 4): the letters no recipe without defects is found for, and the letters of a script.
//   q.110 the way the font sews a letter today, written as its recipe: each piece once, by the engine as good as today at
//         every size; the letter it was made from is not touched
//   q.111 what a recipe can't say (a run cut in two by a jump, a piece missing): null, the letter keeps its runs
//   q.112 a dot that stands apart: a jump before it
//   q.113 letters that join (a script): the sides on a join are seen, a capital that joins nothing before it is not one;
//         a recipe starts and ends there. Letters that stand apart: no side
//   q.114 among routes without defects, the one from which the machine goes on without cutting

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import { mapGeometry } from "../../../lib/textLayout";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { groupMeasure } from "../../optimizer/gruppo";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { run, satin, wireAppEngine } from "../fontkit";
import { sewLetter, withoutTravel } from "../lettering";
import { glyphEnds } from "../rtl";
import { applyRecipe } from "./apply";
import { joinedSides, letterRecipes } from "./recipes";
import { stepsOf, todaysRecipe } from "./today";
import type { FontLetter } from "./types";

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const net = (objects: DesignObject[], k: number) => {
    const o = objects.map((x) => ({ ...mapGeometry(x, ([a, b]) => [a * k, b * k], null), text: { group: "g", letter: 0, glyph: "x" } }) as unknown as DesignObject);
    return groupMeasure({ ...emptyDoc(), threads: [{ id: o[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: o } as StitchDocument, o, eng);
  };

  // q.110: letters of AGS Garamond that have no recipe without defects
  const font = (await loadFont("emb:ags_garamond_latin_grec")) as EmbroideryFont;
  const letter = async (c: string): Promise<FontLetter> => {
    const drawn = (await font.glyph(c, font.variant))!.objects.map((o, i) => ({ ...o, id: `o${i}`, thread: "t1" }));
    return { name: c, advance: font.adv[c], drawn, objects: withoutTravel(drawn) };
  };
  for (const c of "AIV") {
    const l = await letter(c);
    const before = JSON.stringify(l);
    const steps = todaysRecipe(l, eng, [1, 0.8, 1.4]);
    same(`q.110 ${c}: written`, !!steps && l.objects.length < l.drawn!.length, true);
    if (!steps) continue;
    same(`q.110 ${c}: each piece once`, steps.map((s) => s.object).sort(), l.objects.map((o) => o.id).sort());
    const e = glyphEnds(l.drawn!)!;
    for (const k of [1, 0.8, 1.4]) {
      const [now, today] = [net(applyRecipe(l.objects, steps)!, k), net(sewLetter(l.drawn!, e.start, e.end), k)];
      same(`q.110 ${c} at ${k}: as good as today`, [now.trims <= today.trims, now.jumps <= today.jumps, now.sight <= today.sight + 0.06, now.piecesLen <= today.piecesLen + 0.06], [true, true, true, true]);
    }
    same(`q.110 ${c}: not touched`, JSON.stringify(l), before);
  }

  // q.111
  const [stem, foot] = [satin("stem", 0, -10, 0, 0, 2), satin("foot", 1, -1, 8, -1, 2)];
  const link = (id: string, pts: [number, number][], more: Partial<DesignObject> = {}) => ({ ...run(id, pts), link: "join", ...more }) as DesignObject;
  same("q.111 pieces and runs, in their order", stepsOf([stem, link("r", [[0, -1], [1, -1]]), foot], [stem, foot])?.map((s) => [s.object, s.via?.length ?? 0]), [["stem", 0], ["foot", 2]]);
  same("q.111 a run cut from the next by a jump", stepsOf([stem, link("r", [[0, -1], [1, -1]], { link: "jump" }), link("q", [[1, -1], [2, -1]]), foot], [stem, foot]), null);
  same("q.111 a piece missing", stepsOf([stem], [stem, foot]), null);
  same("q.111 a piece sewn twice", stepsOf([stem, foot, { ...stem, visitOf: "stem" } as DesignObject], [stem, foot]), null);

  // q.112
  const dot = satin("dot", 0, -14, 0, -16, 2);
  const i: FontLetter = { name: "i", advance: 4, objects: [stem, dot], drawn: [stem, dot] };
  const dotted = todaysRecipe(i, eng, [1]);
  same("q.112 the dot after a jump or a trim", dotted?.map((s) => s.link ?? null).filter((l) => l !== null).length, 1);

  // q.113: a script: each small letter starts and ends on the base line, 6 mm apart; the capital starts at its top
  const small = (name: string): FontLetter => {
    const drawn = [run("in", [[0, 0], [1, 0]]), satin("a", 1, 0, 1, -8, 2), satin("b", 1, -8, 5, 0, 2), run("out", [[5, 0], [6, 0]])];
    return { name, advance: 6, drawn, objects: withoutTravel(drawn) };
  };
  const capital: FontLetter = { name: "M", advance: 6, objects: [satin("a", 1, -20, 1, 0, 2), satin("b", 1, -1, 6, 0, 1.5)] };
  const script = [..."aeiornt"].map(small);
  const J = joinedSides([capital, ...script]);
  same("q.113 the sides on a join", [J.get("a"), J.get("M")], [{ start: true, end: true }, { start: false, end: true }]);
  const apart = script.map((l) => ({ ...l, advance: 9 }));
  same("q.113 letters that stand apart", [...joinedSides(apart).values()].some((s) => s.start || s.end), false);
  // free to choose, it would start at the top; told that it is joined, it stays where the font has it
  const one = (joined?: boolean) => letterRecipes(script.map((l) => ({ ...l, objects: l.objects.filter((o) => o.stitch.type === "satin"), drawn: l.drawn!.filter((o) => o.stitch.type === "satin") })), eng, { tries: 6, ...(joined === undefined ? {} : { joined }) }).get("a")?.steps;
  const ends = one(true);
  if (ends) same("q.113 its recipe starts and ends on the join", [dist(ends[0].via?.[0] ?? ends[0].start, [1, 0]) < 0.6, dist(ends[ends.length - 1].end, [5, 0]) < 0.6], [true, true]);
  else check(false, "q.113 a recipe for a joined letter");

  // q.114: two posts joined at the top and at the foot, the next letter starting at its foot 2 mm away: ending at the foot
  // the machine goes on, ending at the top it cuts
  const post = (name: string): FontLetter => ({ name, advance: 4, objects: [satin("p", 1, -14, 1, 0, 2)] });
  const posts = letterRecipes([post("n"), post("o")], eng, { tries: 6 });
  const way = [...posts.values()].map((r) => [r.steps[0].start[1], r.steps[0].end[1]]);
  same("q.114 one up, one down: no cut between them", way.length === 2 && dist([1, way[0][1]], [5, way[1][0]]) <= 5 && dist([1, way[1][1]], [5, way[0][0]]) <= 5, true);

  done("the font's own way as a recipe, and the letters of a script");
})();
