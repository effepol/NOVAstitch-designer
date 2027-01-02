// Module q (B62, B68, PR 4): the letters no recipe without defects is found for, and the letters of a script.
//   q.110 the way the font sews a letter today, written as its recipe: each piece once, by the engine as good as today at
//         every size; the letter it was made from is not touched
//   q.111 what a recipe can't say (a run cut in two by a jump, a piece missing): null, the letter keeps its runs
//   q.114 without runs too, when less thread is in sight; the corners of a column, on the program's sides only
//   q.112 a dot that stands apart: a jump before it
//   q.113 letters that join (a script): the sides on a join are seen, a capital that joins nothing before it is not one;
//         a recipe starts and ends there. Letters that stand apart: no side
//   q.114 a cut between two letters weighs more than some thread: the ends with one cut less, though longer in all

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import { mapGeometry } from "../../../lib/textLayout";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument } from "../../../types";
import { groupMeasure } from "../../optimizer/gruppo";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { run, satin, wireAppEngine } from "../fontkit";
import { sewLetter, withoutTravel } from "../lettering";
import { glyphEnds } from "../rtl";
import { applyRecipe } from "./apply";
import { joinedSides, letterRecipes } from "./recipes";
import { stepsOf, todaysRecipe } from "./today";
import type { FontLetter } from "./types";
import { OUR, serveOurFonts } from "../ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const net = (objects: DesignObject[], k: number) => {
    const o = objects.map((x) => ({ ...mapGeometry(x, ([a, b]) => [a * k, b * k], null), text: { group: "g", letter: 0, glyph: "x" } }) as unknown as DesignObject);
    return groupMeasure({ ...emptyDoc(), threads: [{ id: o[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: o } as StitchDocument, o, eng);
  };

  // q.110: letters of Lastra (module w, B48; they were AGS Garamond's) that have no recipe without defects
  const font = (await loadFont(OUR.lastra)) as EmbroideryFont;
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
  same("q.111 a piece that is another's second visit, a part of a piece", [stepsOf([stem, { ...foot, visitOf: "stem" } as DesignObject], [stem, foot]), stepsOf([stem, { ...foot, span: { from: 0, to: 0.5 } } as unknown as DesignObject], [stem, foot])], [null, null]);

  // q.112
  const dot = satin("dot", 0, -14, 0, -16, 2);
  const i: FontLetter = { name: "i", advance: 4, objects: [stem, dot], drawn: [stem, dot] };
  const dotted = stepsOf(sewLetter([stem, dot], [0, -10], [0, -16]), [stem, dot]);
  same("q.112 nothing to gain, no runs: it stays as it is", todaysRecipe(i, eng, [1]), null);
  same("q.112 the dot after a jump or a trim", dotted?.map((s) => s.link ?? null).filter((l) => l !== null).length, 1);

  // q.114 (B85): letters without runs of their own, that the lettering sews with thread in sight: never worse than that at
  // any size, and with less in sight; the program's sides may take a corner of the column, the others stay
  const Z = [{ ...satin("top", 1, -14, 11, -14, 1.6), start: [1, -14] } as DesignObject, satin("slope", 10.5, -14, 1.4, -1, 1.6), { ...satin("low", 1, -1, 11, -1, 1.6), end: [11, -1] } as DesignObject];
  // a letter of the program's fonts that hides its thread only from a corner
  // (module w, B48: Lineare's «X»; it was Allegria's)
  const lineare = (await loadFont(OUR.lineare)) as EmbroideryFont;
  const X = (await lineare.glyph("X", lineare.variant))!.objects.map((o, n) => ({ ...o, id: `o${n}`, thread: "t1" }));
  let corner = 0;
  for (const [c, drawn] of [["Z", Z], ["X", X]] as const) {
    const l: FontLetter = { name: c, advance: 12, drawn, objects: withoutTravel(drawn) };
    const e = glyphEnds(drawn)!;
    const by = (free: { start?: boolean; end?: boolean }) => todaysRecipe(l, eng, [1, 0.7, 1.4], free);
    const sight = (steps: ReturnType<typeof by>, k = 1) => net(steps ? applyRecipe(l.objects, steps)! : sewLetter(drawn, e.start, e.end), k);
    const [held, free] = [by({}), by({ start: true, end: true })];
    for (const k of [1, 0.7, 1.4]) {
      const [t, h, f] = [sight(null, k), sight(held, k), sight(free, k)];
      check([h, f].every((n) => n.trims <= t.trims && n.jumps <= t.jumps && n.piecesLen <= t.piecesLen + 0.06), `q.114 ${c} at ${k}: no trim, jump or thread over the sewing more than today (in sight ${t.sight.toFixed(2)} mm, ${h.sight.toFixed(2)}, free ${f.sight.toFixed(2)})`);
    }
    check(!!free && sight(free).sight < sight(null).sight - 0.06, `q.114 ${c}: less thread in sight`);
    if (c === "X") check(!!free && sight(free).sight < sight(held).sight - 1, "q.114 X: only from a corner");
    if (held) same(`q.114 ${c}: a side that is not the program's stays`, [held[0].start, held[held.length - 1].end], [e.start, e.end]);
    const off = (p: readonly number[], q: readonly number[]) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5;
    if (free && (off(free[0].start, e.start) || off(free[free.length - 1].end, e.end))) corner++;
  }
  check(corner > 0, "q.114 a corner is taken where it hides the thread");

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
  // a digit that meets itself and not the other one: seen on the letters, as when told; told that they stand apart, its
  // recipe ends where the other digit starts
  const [bar, post, other] = [satin("bar", 0, 0, 8, 0, 2), satin("post", 1, -4, 1, 0, 2), satin("other", 7, 0, 10, 0, 2)];
  const digits: FontLetter[] = [{ name: "1", advance: 1, objects: [bar, post], drawn: [bar, post] }, { name: "2", advance: 10, objects: [other], drawn: [other] }];
  const ends = (letters: FontLetter[], joined?: boolean) => {
    const steps = letterRecipes(letters, eng, { tries: 6, ...(joined === undefined ? {} : { joined }) }).get("1")?.steps;
    return steps ? [steps[0].via?.[0] ?? steps[0].start, steps[steps.length - 1].end].map((p) => p.map(Math.round)) : null;
  };
  const onJoin = [[0, 0], [1, 0]];
  same("q.113 its recipe starts and ends on the join", [ends(digits, true), ends(digits), ends(digits, false)], [onJoin, onJoin, [[1, 0], [8, 0]]]);

  // q.114: sewn upwards, both ways to the other digit are short, 4 and 7.5 mm, and both are cut; downwards one is 2.5 mm, sewn
  // on, and the other 10.8: longer in all, one cut less (the digit beside itself is far away, and says nothing)
  const up = satin("up", 0, 0, 0, -10, 2);
  const slope = satin("slope", -100, -2.5, 6, 0, 2);
  const cuts: FontLetter[] = [
    { name: "1", advance: 100, objects: [up] },
    { name: "2", advance: 10, objects: [slope], start: { object: "slope", t: 0 }, end: { object: "slope", t: 1 } },
  ];
  same("q.114 longer, with one cut less", ends(cuts, false), [[0, -10], [0, 0]]);

  done("the font's own way as a recipe, and the letters of a script");
})();
