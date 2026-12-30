// NOVAstitch (module q, data, Architect, B109, B110): the filling of a letter is not a travel run.
//   q.183 a letter with satin borders and a filling, of lines or an area: nothing of it goes, and it is sewn as it is drawn
//   q.184 the same letter with its start moved by hand: the same pieces in the same order, from there
//   q.185 a true travel run goes as before, also where it leaves the satins for a while
//   q.187 isFilled: true with a filling, of lines or an area; false with travel runs, satins alone, a line out of them
//   q.186 a bundled font that came out empty: the stitches of the drawing (module w, B49: a font of one letter made here)

import { check, done } from "../core/testkit";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { fillRect, planOf, run, satin, wireAppEngine } from "./fontkit";
import { isFilled, letteringPass, lettersOf, setManual, travelRuns, withoutTravel } from "./lettering";

const ids = (objs: DesignObject[]) => objs.map((o) => o.id).join();
/** A letter of a bundled font: its objects marked as the layout does. */
const letter = (objs: DesignObject[]) => objs.map((o) => ({ ...o, text: { ...DEFAULT_TEXT, group: "g", letter: 1, glyph: "I" } }) as unknown as DesignObject);
const spec = { ...DEFAULT_TEXT, group: "g", content: "I", font: "emb:x" } as unknown as TextSpec;

// a box 20 × 40 mm with a border 3 mm wide, sewn last; it is not in one go, so the lettering's rules would sew it again
const border = () => [satin("a", 0, 0, 0, 40, 3), satin("b", 0, 40, 20, 40, 3), satin("c", 20, 40, 20, 0, 3), satin("d", 20, 0, 0, 0, 3)];
const rows: [number, number][] = [];
for (let y = 2, k = 0; y <= 38; y += 2, k++) rows.push(...((k % 2 ? [[20, y], [0, y]] : [[0, y], [20, y]]) as [number, number][]));
const byLines = () => [run("rows", rows), ...border()];
const byArea = () => [fillRect("area", 0, 0, 20, 40, 0), ...border()];

void (async () => {
  for (const [what, objs] of [["lines", byLines()], ["an area", byArea()]] as const) {
    check(!travelRuns(objs).length && withoutTravel(objs).length === 5, `q.183 a filling of ${what}: no travel run`);
    check(isFilled(objs), `q.187 a filling of ${what}: a filled letter`);
    const drawn = letter(objs);
    const sewn = letteringPass(spec, drawn).objs;
    check(ids(sewn) === ids(drawn) && sewn.every((o, i) => JSON.stringify(o.paths) === JSON.stringify(drawn[i].paths)), `q.183 a filling of ${what}: the letter as it is drawn (${ids(sewn)})`);

    const by = setManual({}, lettersOf(drawn)!, 0, "start", [20, 20] as Vec2);
    const moved = letteringPass({ ...spec, nova: by } as unknown as TextSpec, drawn).objs;
    check(ids(moved) === ids(drawn) && !!moved[0].start && moved.slice(1).every((o) => !o.start), `q.184 a filling of ${what}, the start by hand: the same pieces in the same order (${ids(moved)}, from ${moved[0].start})`);
  }

  const line = run("r", [[0, 38], [10, 41], [20, 38]]);
  check(withoutTravel([satin("a", 0, 0, 0, 40, 3), line, satin("c", 20, 40, 20, 0, 3)]).length === 3, "q.185 a line with a node out of the satins: the letter's own, as before");
  const joins = run("r", [[0, 38], [20, 38]]);
  check(ids(withoutTravel([satin("a", 0, 0, 0, 40, 3), joins, satin("c", 20, 40, 20, 0, 3)])) === "a,c", "q.185 a run from a column to the next, in sight between them: a travel run, as before");

  const legs = [satin("a", 0, 0, 0, 40, 3), satin("c", 20, 40, 20, 0, 3)];
  check([legs, [...legs, joins], [...legs, line], []].every((x) => !isFilled(x)), "q.187 satins alone, joined by a run, with a line of their own, nothing: not filled");

  await wireAppEngine();
  // module w (B48, B49): a font of one filled letter, made here (it was Ink/Stitch's barstitch_textured «B»): a box 20 × 40 mm
  // with a filling of an area and a border of satins, as a bundled font has its letters
  const names = new Set(["B"]);
  const font = { kind: "embroidery", key: "emb:pieno", name: "Pieno", size: 40, minScale: 0.5, maxScale: 2, leading: 48, space: 8, advDefault: 22, adv: {}, kerning: {}, letterCase: "", defaultGlyph: "", direction: "ltr", colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true, autoSatin: false, namesOf: () => names,
    glyph: async (n: string) => (n === "B" ? { name: n, objects: byArea().map((o) => ({ ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((q) => ({ ...q, p: [q.p[0], q.p[1] - 40] as Vec2 })) })) })), colors: [0, 0, 0, 0, 0], width: 20, minX: 0 } : null) };
  const places = new Map<number, LetterPlace>();
  const s = { ...spec, content: "B", font: "emb:pieno", size: 40, anchor: [60, 60] as Vec2, thread: "filo", borderThread: "filo" } as unknown as TextSpec;
  const drawn = await layoutText(s, font as unknown as Parameters<typeof layoutText>[1], places);
  const stitches = (objects: DesignObject[]) => planOf({ ...emptyDoc(), threads: [{ id: "filo", name: "", color: "#000000" }], objects } as unknown as StitchDocument).flags.reduce((n, f) => n + (f & 3 ? 0 : 1), 0);
  const [was, now] = [stitches(drawn), stitches(letteringPass(s, drawn, undefined, undefined, places).objs)];
  check(was > 500 && Math.abs(now - was) <= was * 0.02, `q.186 a filled «B»: the filling is sewn (${now} stitches, ${was} drawn)`);
  done("the filling of a letter is not a travel run");
})();
