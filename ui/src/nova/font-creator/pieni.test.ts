// NOVAstitch (module q, data, Architect, B109, B110): the filling of a letter is not a travel run.
//   q.183 a letter with satin borders and a filling, of lines or an area: nothing of it goes, and it is sewn as it is drawn
//   q.184 the same letter with its start moved by hand: the same pieces in the same order, from there
//   q.185 a true travel run goes as before, also where it leaves the satins for a while
//   q.187 isFilled: true with a filling, of lines or an area; false with travel runs, satins alone, a line out of them
//   q.186 a bundled font that came out empty: the stitches of the drawing

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { loadFont } from "../../lib/fonts";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { fillRect, planOf, run, satin, wireAppEngine } from "./fontkit";
import { isFilled, letteringPass, lettersOf, setManual, travelRuns, withoutTravel } from "./lettering";

const f0 = globalThis.fetch;
globalThis.fetch = (async (u: string, init?: RequestInit) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", String(u)))) : f0(u, init))) as typeof fetch;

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
  const font = await loadFont("emb:barstitch_textured");
  const places = new Map<number, LetterPlace>();
  const s = { ...spec, content: "B", font: "emb:barstitch_textured", size: (font as { size: number }).size, anchor: [60, 60] as Vec2, thread: "filo", borderThread: "filo" } as unknown as TextSpec;
  const drawn = await layoutText(s, font as Parameters<typeof layoutText>[1], places);
  const stitches = (objects: DesignObject[]) => planOf({ ...emptyDoc(), threads: [{ id: "filo", name: "", color: "#000000" }], objects } as unknown as StitchDocument).flags.reduce((n, f) => n + (f & 3 ? 0 : 1), 0);
  const [was, now] = [stitches(drawn), stitches(letteringPass(s, drawn, undefined, undefined, places).objs)];
  check(was > 500 && Math.abs(now - was) <= was * 0.02, `q.186 barstitch_textured «B»: the filling is sewn (${now} stitches, ${was} drawn)`);
  done("the filling of a letter is not a travel run");
})();
