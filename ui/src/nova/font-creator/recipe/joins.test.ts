// Module q (rev 2773): the routes a font has for its letters, worked out beforehand.
//   q.240 a letter is known by its drawing, wherever it stands; one that changed is not
//   q.241 a table is read as it was written; one that is not right is none
//   q.242 with a table nothing is worked out; a font of another version has none

import { check, done } from "../../core/testkit";
import type { DesignObject } from "../../../types";
import { satin } from "../fontkit";
import { placesOf } from "../../optimizer/giunte";
import { columnsOf } from "./divideRecipe";
import { joiner, type JoinAsk } from "./joinRun";
import { fontJoins, joinsKey, JOINS_VERSION, readJoins, type JoinTable } from "./joins";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a} instead of ${b}`);
};
const L = (x = 0, h = 15): DesignObject[] => [satin("stem", x + 1, -h, x + 1, 0, 2), satin("foot", x + 1, -1, x + 7, -1, 2)];
const cols = (o: DesignObject[]) => columnsOf(o)!;

const key = joinsKey(cols(L()));
same("q.240 the same letter farther along the line", joinsKey(cols(L(31.7))), key);
check(joinsKey(cols(L(0, 15.01))) !== key, "q.240 a stem a hundredth taller is another letter");
check(joinsKey([...cols(L())].reverse()) !== key, "q.240 its columns in another order too");

// the stem from its foot up, then the first half of the foot on a run, one pair joined at its end, a dot's way before it
const table: JoinTable = { v: [[100, 0], [100, -1500], [100, -1500, 0, 1400]], s: [[0, -1, -10000, 0, 0, 1, -1], [1, 0, 5000, 1, -1, -2, 2, 0, 120]], r: [[0, 1, 1, 2, 1400]], q: [0, 3, 1, 3, 0, 0] };
const [a, b] = cols(L());
const route = {
  steps: [
    { object: a.id, start: [1, 0], end: [1, -15] },
    { object: b.id, start: [1, -1], end: [4, -1], via: [[1, -15], [1, -1]], span: { from: [1, -1], to: [4, -1] }, at: [0, 0.5], hop: { after: 0, mm: 1.2 } },
  ],
  joints: [{ step: 1, end: "to", pairs: 1 }],
  cuts: 1,
  on: 2,
  run: 14,
  turned: [],
};
same("q.241 the pairs, the route and the one there is none for", [...readJoins(cols(L()), table)!], [["0,3", route], ["3,0", null]]);
same("q.241 a table that names what it has not", [readJoins(cols(L()), { ...table, r: [[7, 0, 0, 0]] }), readJoins(cols(L()), { ...table, q: [0, 1, 9] })], [undefined, undefined]);

const ask = (x: number): JoinAsk => ({ key: "L", divide: true, place: [1, 0, 0, 1, x, 0], word: 0, now: { start: [1, -15], end: [7, -1] } });
const routes = (t?: JoinTable) => joiner()({ id: 0, row: [ask(0), ask(8)], sewn: 2.75, shapes: [["L", { columns: cols(L()), ...(t ? { table: t } : {}) }]] }).routes;
check(routes().some(Boolean), "q.242 without a table the routes are worked out");
const places = placesOf(cols(L())).map((_, i) => i);
const only: JoinTable = { ...table, s: [table.s[0], table.s[1].slice(0, 7)], q: places.flatMap((i) => places.flatMap((j) => [i, j, i === 0 ? 1 : 0])) };
const given = routes(only);
check(given.some(Boolean) && given.every((x) => !x || x.run === 14), "q.242 with one, only the routes it has");
const font = { version: JOINS_VERSION, letters: { [key]: table, broken: { v: 1 } } };
same("q.242 a font's: what is wrong in one letter is left out", Object.keys(fontJoins(font)!), [key]);
same("q.242 of another version, or none", [fontJoins({ ...font, version: JOINS_VERSION + 1 }), fontJoins(undefined), fontJoins({ version: JOINS_VERSION, letters: {} })], [undefined, undefined, undefined]);
done("joins");
