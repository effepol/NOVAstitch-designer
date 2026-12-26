// Module r, rev 2681 and 2688: a letter with a filling stays as it is drawn, also when one of its lines leaves its satins
// (module q's isFilled says «not filled» there).
// - lf.1 an area filled between satins, with a small line beside the letter: held, nothing looked for;
// - lf.2 lines closed between the borders, the same: held, whatever the letter's size and however it is turned;
// - lf.3 lines without borders all around: held only when there are many;
// - lf.4 not fillings: satins alone, a travel run in sight, a letter drawn with lines beside a satin, a line sewn many times
//   in the same place;
// - lf.5 rev 2706: an empty letter with a small figure filled inside goes to the route; the same letter with a filling too,
//   of lines or an area, is held.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { run, satin } from "../font-creator/fontkit";
import { isFilled } from "../font-creator/lettering";
import { filledLetterings } from "./doc";
import { hasFilling } from "./lettereFerme";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";

const lettered = (o: DesignObject) => ({ ...o, thread: "t", text: { group: "w", letter: 1 } }) as unknown as DesignObject;
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000", brand: "", code: "" }], objects }) as StitchDocument;

// a frame of four satins, 40 x 40 mm, and a small line beside it
const frame = () => [satin("left", 0, 0, 0, 40, 3), satin("top", 0, 40, 40, 40, 3), satin("right", 40, 40, 40, 0, 3), satin("bottom", 40, 0, 0, 0, 3)];
const beside = () => run("beside", [[50, 10], [55, 15]]);
/** Rows to and fro between x 0 and `to`, `n` of them. */
const rows = (n: number, to = 40) => run("rows", Array.from({ length: 2 * n }, (_, i): Vec2 => [((i + 1) >> 1) % 2 ? to : 0, 4 + ((i >> 1) * 32) / (n - 1)]));
const turned = (o: DesignObject, by: number, size: number): DesignObject => {
  const at = ([x, y]: Vec2): Vec2 => [size * (x * Math.cos(by) - y * Math.sin(by)), size * (x * Math.sin(by) + y * Math.cos(by))];
  return { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: at(n.p as Vec2) })) })) } as DesignObject;
};

const area = { ...run("area", [[0, 0], [40, 0], [40, 40], [0, 40]]) } as DesignObject;
const filled = [{ ...area, paths: area.paths.map((sp) => ({ ...sp, closed: true })), stitch: { ...area.stitch, type: "fill" } } as DesignObject, ...frame(), beside()].map(lettered);
const lined = [rows(9), ...frame(), beside()].map(lettered);

const eng = optimizerEngine();
for (const [name, letter] of [["lf.1 an area", filled], ["lf.2 lines", lined]] as const) {
  let asked = 0;
  const counting = new Proxy(eng, { get: (e, k) => { const f = Reflect.get(e, k); return k === "plan" || typeof f !== "function" ? f : (...a: unknown[]) => (asked++, f.apply(e, a)); } });
  const recipe = docOf(letter.map((o, piece) => ({ ...o, nova: { letterPiece: { piece } } }) as unknown as DesignObject)), r = stradaAAnswer(counting, { doc: recipe });
  check(!isFilled([...letter]), `${name} and a line beside the letter: isFilled does not say so`);
  check(filledLetterings(recipe).has("w") && r.report.verdict.keep === "before" && asked === 0, `${name} between the borders, with a line beside: as drawn, nothing looked for (${r.report.verdict.keep}, ${asked} questions to the engine)`);
}
for (const size of [0.5, 1, 5]) for (const by of [0, 0.4, 1.1]) check(hasFilling(lined.map((o) => turned(o, by, size))), `lf.2 ${size} times as large, turned by ${by}`);

const open = (n: number) => [rows(n), satin("left", 0, 0, 0, 40, 3), beside()];
check(hasFilling(open(12)) && !hasFilling(open(4)), "lf.3 rows beside one satin: twelve are a filling, four are not");

const over = run("over", Array.from({ length: 8 }, (_, i): Vec2 => [i % 2 ? 36 : 4, 20]));
for (const [name, letter] of [
  ["satins alone", frame()],
  ["satins with a line beside", [...frame(), beside()]],
  ["a travel run in sight", [run("travel", [[0, 20], [40, 22], [20, 40]]), ...frame(), beside()]],
  ["a letter drawn with lines, one of its strokes a satin", [run("bowl", [[0, 0], [30, 5], [35, 20], [30, 35], [0, 40]]), satin("stem", 0, 0, 0, 40, 3)]],
  ["a line sewn many times in the same place", [over, satin("left", 0, 0, 0, 40, 3), satin("right", 40, 0, 40, 40, 3), beside()]],
  ["an area without satins", filled.filter((o) => o.stitch.type !== "satin")],
] as [string, DesignObject[]][]) check(!hasFilling(letter), `lf.4 ${name}: not a filling`);

// a figure of 12 x 12 mm, filled, in the middle of the frame
const figure = lettered({ ...turned(filled[0], 0, 0.3), id: "figure", paths: filled[0].paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] * 0.3 + 14, n.p[1] * 0.3 + 14] as Vec2 })) })) } as DesignObject);
const empty = [figure, ...frame(), beside()].map(lettered);
for (const size of [0.5, 1, 5]) for (const by of [0, 0.4, 1.1]) check(!hasFilling(empty.map((o) => turned(o, by, size))), `lf.5 empty, a figure inside, ${size} times as large, turned by ${by}: not a filling`);
check(!filledLetterings(docOf(empty)).has("w"), "lf.5 empty, a figure inside: the lettering goes to the route");
check(hasFilling([figure, ...lined]) && hasFilling([figure, ...filled]), "lf.5 a figure and a filling, of lines or an area: held");

done("lettereFerme");
