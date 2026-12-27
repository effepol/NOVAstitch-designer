// Module r (B179): where each letter of a row meets the next one (giunte.ts).
//   gi.1 an H and an E: they meet where they are nearest, the whole letters are sewn, the outer ends stay
//   gi.2 the same answer with the memory, without it, and asked for again elsewhere; the least there is over all the pairs
//   gi.3 what is set by hand stays; a letter that can't be divided stays as it is, and the others meet it where it ends
//   gi.4 two words: nothing is chosen between them
//   gi.5 the memory asks once for the same letter
//   gi.8 the heads of the columns first; a place along one only where a trim would be left
//   gi.9 four routes asked for and none found: the letter stays as it is
//   gi.10 a word from its last letter where that leaves fewer trims; else from the first
//   gi.11 the thread in sight weighs more than what is under the columns (board B206); defends the order of the weights
//   gi.12 routes worked out beforehand: only those are used, none is worked out, and the ends set by hand take the nearest
//   gi.13 a dot is sewn from the body: it ends on the edge that faces it, in two halves when its column ends to one side
//   gi.14 a dot too far to come back from without a trim: at an end of the word the letter ends or begins in it (rev 2800);
//         near enough, or inside the word, it is sewn from the body as ever
//         (a dot drawn across ends to one side: a word does not begin in it when that is too far)
//   gi.15 a font's table that does not fit a letter goes in the log
//   gi.6 today's route without defects stays when no other is better

import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import type { DivideColumn, DividedRoute } from "../font-creator/recipe/divide";
import { dotsFacing, inSight, joinMemory, joinRoutes, joinText, meetingOf, placesOf, type JoinLetter } from "./giunte";
import { tellUnread } from "./tableLog";

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
function column(id: string, a: Vec2, b: Vec2, w = 3): DivideColumn {
  const l = dist(a, b), n = Math.ceil(l / 0.5), x: Vec2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const side = (k: number) => Array.from({ length: n + 1 }, (_, i): Vec2 => [a[0] + ((b[0] - a[0]) * i) / n + (x[0] * w * k) / 2, a[1] + ((b[1] - a[1]) * i) / n + (x[1] * w * k) / 2]);
  return { id, left: side(1), right: side(-1) };
}
const H = [column("sx", [0, 0], [0, -20]), column("tr", [0.5, -10], [13.5, -10]), column("dx", [14, 0], [14, -20])];
const E = [column("asta", [0, 0], [0, -20]), column("a", [0.5, -1.5], [11, -1.5]), column("b", [0.5, -10], [9, -10]), column("c", [0.5, -18.5], [11, -18.5])];
const at = (x: number, y = 0) => ([a, b]: Vec2): Vec2 => [a + x, b + y];
const h = (more: Partial<JoinLetter> = {}): JoinLetter => ({ key: "H", columns: H, place: at(0), now: { start: [0, 0], end: [14, 0] }, word: 0, ...more });
const e = (more: Partial<JoinLetter> = {}): JoinLetter => ({ key: "E", columns: E, place: at(18), now: { start: [0, 0], end: [11, -18.5] }, word: 0, ...more });
const ends = (r: DividedRoute | null): [Vec2, Vec2] | null => (r ? [r.steps[0].via?.[0] ?? r.steps[0].start, r.steps[r.steps.length - 1].end] : null);
const gap = (r: (DividedRoute | null)[], place: (p: Vec2) => Vec2) => dist(ends(r[0])![1], place(ends(r[1])![0]));

const he = joinRoutes([h(), e()], { sewn: 5 });
same("gi.1 both have a route", he.map(Boolean), [true, true]);
check(gap(he, at(18)) < 5.5, `gi.1 they meet near: ${gap(he, at(18)).toFixed(2)} mm`);
same("gi.1 every column is sewn", he.map((r) => [...new Set(r!.steps.map((s) => s.object))].sort()), [["dx", "sx", "tr"], ["a", "asta", "b", "c"]]);
check(dist(ends(he[0])![0], [0, 0]) < 2.1 && dist(ends(he[1])![1], [11, -18.5]) < 2.1, "gi.1 the outer ends stay");
same("gi.1 none sewn the other way round than drawn", he.flatMap((r) => r!.turned), []);

const memory = joinMemory();
same("gi.2 with the memory", joinRoutes([h(), e()], { sewn: 5, memory }), he);
same("gi.2 asked again, elsewhere", joinRoutes([h({ place: at(50, 7) }), e({ place: at(68, 7) })], { sewn: 5, memory }), he);
const places = placesOf(H);
check(H.every((c) => places.filter((p) => c.left.some((l, i) => dist(p, [(l[0] + c.right[i][0]) / 2, (l[1] + c.right[i][1]) / 2]) < 0.3)).length >= dist(c.left[0], c.left[c.left.length - 1]) / 2), "gi.2 the places are all along the columns, 2 mm apart");

const set = joinRoutes([h({ hand: { end: [14, -20] } }), e()], { sewn: 5 });
check(!!set[0] && dist(ends(set[0])![1], [14, -20]) < 2.1, "gi.3 the end set by hand stays");
check(!!set[1] && ends(set[1])![0][1] < -14, "gi.3 the letter after starts near it");
const dot = joinRoutes([h(), { key: ".", columns: null, place: at(18), now: { start: [0, -1], end: [0, -1] }, word: 0 }, e({ place: at(22) })], { sewn: 5 });
same("gi.3 it stays as it is", dot[1], null);
check(!!dot[0] && ends(dot[0])![1][1] > -6 && !!dot[2] && ends(dot[2])![0][1] > -6, "gi.3 the others meet it where it is");

const two = joinRoutes([h(), e({ word: 1 })], { sewn: 5 });
check(!!two[0] && dist(ends(two[0])![1], [14, 0]) < 2.1 && !!two[1] && dist(ends(two[1])![0], [0, 0]) < 2.1, "gi.4 each word by itself, from today's start to today's end");

const once = joinMemory();
joinRoutes([h(), h({ place: at(18) }), h({ place: at(36) })], { sewn: 5, memory: once });
const asked = once.letters.get("H")!.routes.size;
joinRoutes([h(), h({ place: at(18) }), h({ place: at(36) })], { sewn: 5, memory: once });
check(once.letters.size === 1 && asked <= 24 && once.letters.get("H")!.routes.size === asked, `gi.5 one letter, asked ${asked} times and no more`);

// gi.6: today's route without defects is one of the choices
// (it meets on the two edges that face each other: no other leaves less thread in sight)
const today = joinRoutes([h({ now: { start: [0, 0], end: [15.5, 0], run: 0 } }), e({ now: { start: [-1.5, 0], end: [11, -18.5], run: 0 } })], { sewn: 5 });
same("gi.6 the best is today's: nothing changes", today, [null, null]);
const far = joinRoutes([h({ now: { start: [0, 0], end: [0, -20], run: 0 } }), e({ now: { start: [0, 0], end: [11, -18.5], run: 0 } })], { sewn: 5 });
check(!!far[0] && ends(far[0])![1][0] > 12, "gi.6 it ends far from the next one: it changes");
// gi.7 two wide columns, 1.5 mm apart (5.5 from middle to middle): they meet across the gap, side to side
const wide: DivideColumn[] = [{ id: "I", left: [[0, 0], [0, -20]], right: [[4, 0], [4, -20]] }];
const pair = [0, 5.5].map((x, i): JoinLetter => ({ key: "I", columns: wide, place: ([a, b]) => [a + x, b], now: { start: [2, 0], end: [2, i ? -20 : 0] }, word: 0 }));
const met = joinRoutes(pair, { sewn: 3 });
const meets = met[0] && met[1] ? meetingOf(pair[0], met[0], pair[1], met[1]) : null;
check(!!meets && Math.abs(meets.sight - 1.5) < 0.3, `gi.7 in sight ${meets?.sight.toFixed(2)} mm, the gap`);
check(!!meets && Math.abs(meets.out[0] - 4) < 0.01 && meets.in[0] > 5.5 && meets.in[0] < 6, "gi.7 out on the side of one, in just inside the other");

const isHead = (cols: DivideColumn[], p: Vec2) => cols.some((c) => [0, c.left.length - 1].some((i) => dist(p, [(c.left[i][0] + c.right[i][0]) / 2, (c.left[i][1] + c.right[i][1]) / 2]) < 0.6));
const bar = [column("I", [0, 0], [0, -20])];
const dash = [column("-", [0, 0], [8, 0])];
const beside = (y: number) => {
  const m = joinMemory();
  const row: JoinLetter[] = [
    { key: "I", columns: bar, place: at(0), now: { start: [0, 0], end: [0, -20] }, word: 0 },
    { key: "-", columns: dash, place: at(3, y), now: { start: [0, 0], end: [8, 0] }, word: 0 },
  ];
  const r = joinRoutes(row, { sewn: 3, memory: m });
  const l = m.letters.get("I")!;
  return { end: ends(r[0])![1], sight: meetingOf(row[0], r[0]!, row[1], r[1]!).sight, middle: [...l.routes.keys()].filter((k) => k.split(",").some((z) => !l.heads.includes(+z))).length };
};
const low = beside(0), half = beside(-10);
check(isHead(bar, low.end) && low.middle === 0, `gi.8 a head is near enough: no place in the middle asked for (${low.middle})`);
check(!isHead(bar, half.end) && half.sight <= 3 && half.middle > 0, `gi.8 the heads are far: it leaves from the middle, ${half.sight.toFixed(2)} mm in sight`);

// gi.9: a letter with no route at all
const none = joinMemory();
joinRoutes([h(), e()], { sewn: 3, memory: none });
const asks: number[] = [];
const letter = none.letters.get("H")!;
letter.routes.clear();
letter.ask = () => (asks.push(1), { route: null }) as unknown as ReturnType<typeof letter.ask>;
const stays = joinRoutes([h(), e()], { sewn: 3, memory: none });
check(stays[0] === null && asks.length === 4, `gi.9 it stays as it is after ${asks.length} routes`);
check(!!stays[1], "gi.9 the one beside has its own");

// gi.10: a letter that has a route only from its right to its left (as an «n» whose arch is drawn before the stem)
const left = joinMemory();
const pairH = () => [h(), h({ place: at(18) })];
joinRoutes(pairH(), { sewn: 3, memory: left });
const known = left.letters.get("H")!;
const real = known.ask;
known.routes.clear();
known.ask = (s, e) => (e[0] < s[0] ? real(s, e) : { ...real(s, e), route: null });
same("gi.10 no route from the first letter", joinRoutes(pairH(), { sewn: 3, memory: left }), [null, null]);
const turned = joinText(pairH(), { sewn: 3, memory: left });
same("gi.10 sewn from the last letter", turned.order, [1, 0]);
check(turned.routes.some(Boolean), "gi.10 with its routes");
const plain = joinText([h(), e(), h({ word: 1, place: at(60) })], { sewn: 5 });
same("gi.10 no trim: from the first", plain.order, [0, 1, 2]);
same("gi.10 and the same routes as before", plain.routes, joinRoutes([h(), e(), h({ word: 1, place: at(60) })], { sewn: 5 }));

same("gi.10 the memory of a word written before changes nothing", joinText([h(), e()], { sewn: 3, memory: none }).routes[0], null);
letter.ask = known.ask = real;
for (const m of [none, left]) m.letters.get("H")!.routes.clear();
same("gi.10 the refusals are not remembered", joinText(pairH(), { sewn: 3, memory: left }), joinText(pairH(), { sewn: 3 }));

// gi.11 and gi.12: a stem with three routes by hand, beside a bar 3 mm away at half its height
const whole = (from: Vec2, to: Vec2, run: number): DividedRoute => ({ steps: [{ object: "I", start: from, end: to }], joints: [], cuts: 0, on: 0, run, turned: [] });
const spot = placesOf(bar);
const place = (y: number) => spot.reduce((b, p, i) => (Math.abs(p[1] - y) < Math.abs(spot[b][1] - y) ? i : b), 0);
const [foot, half2, top] = [place(0), place(-10), place(-20)];
const table = new Map<string, DividedRoute | null>([
  [`${foot},${top}`, whole(spot[foot], spot[top], 0)],
  [`${foot},${half2}`, whole(spot[foot], spot[half2], 40)],
  [`${top},${half2}`, whole(spot[top], spot[half2], 60)],
  [`${top},${foot}`, null],
]);
const barRow = (hand?: JoinLetter["hand"]): JoinLetter[] => [
  { key: "T", columns: bar, table, place: at(0), now: { start: [0, 0], end: [0, -20] }, word: 0, ...(hand && { hand }) },
  { key: "-", columns: dash, place: at(3, -10), now: { start: [0, 0], end: [8, 0] }, word: 0 },
];
const kept = joinMemory();
const tabled = joinRoutes(barRow(), { sewn: 20, memory: kept });
check(tabled[0] === table.get(`${foot},${half2}`), "gi.11 40 mm under the columns for 8 mm less in sight, and the shorter of the two that do");
check(kept.letters.get("T")!.routes.size === table.size, "gi.12 no route is worked out beside those given");
check(joinRoutes(barRow({ start: [0, -19] }), { sewn: 20 })[0] === table.get(`${top},${half2}`), "gi.12 the start set by hand: the nearest that has a route");

// gi.13: a stem and its dot, whose column runs across it: it ends to one side
const stem = column("I", [0, 0], [0, -10]), across = column("dot", [-4, -13], [4, -13]);
const visit = (end: Vec2): DividedRoute => ({
  steps: [
    { object: "dot", start: [-4, -13], end, via: [[0, 0], [0, -8], [-4, -13]], hop: { after: 1, mm: 9 } },
    { object: "I", start: [0, 0], end: [0, -10], via: [end, [0, -8], [0, 0]], hop: { after: 0, mm: 9 } },
  ],
  joints: [], cuts: 0, on: 0, run: 0, turned: [],
});
const faced = dotsFacing(visit([4, -13]), [stem, across]);
same("gi.13 two halves, then the body", faced.steps.map((x) => x.object), ["dot", "dot", "I"]);
const [one, other2, after] = faced.steps;
check(Math.abs(other2.end[0]) < 1.6 && other2.end[1] === -11.5 && after.via![0] === other2.end, "gi.13 it ends on the edge that faces the body, and the thread goes back from there");
check(one.at![1] === other2.at![1] && one.at![0] + other2.at![0] === 1, "gi.13 the halves meet and cover it all");
check(!!one.hop && one.hop.mm < 2 && Math.abs(one.hop.mm - inSight([one.via![one.hop.after], one.via![one.hop.after + 1]], [stem, across])) < 0.1 && !after.hop, `gi.13 what is in sight, once: ${one.hop?.mm.toFixed(2)} mm`);
const upright = dotsFacing(visit([0, -12]), [stem, column("dot", [0, -15], [0, -12])]);
check(upright.steps.length === 2 && upright.steps[0].end[1] === -12, "gi.13 it already ends towards the body: whole");

// gi.14: the stem of gi.13 with its dot 1.5 mm above, whose routes come back 2 mm in sight; sewn at 1 and at 1.8 times
const far2: DividedRoute = { ...faced, steps: faced.steps.map((x) => (x.hop ? { ...x, hop: { ...x.hop, mm: 2 } } : x)) };
const tall = column("dot", [0, -15], [0, -11.5]);
const letterI = (size: number, x: number, dot = across): JoinLetter => {
  const iCols = [stem, dot], spots = placesOf(iCols), own = placesOf([stem]);
  const inAll = (p: Vec2) => spots.findIndex((q) => dist(p, q) < 1e-6);
  return {
  key: `i${size}${dot === tall}`, columns: iCols, place: ([a, b]) => [a * size + x, b * size], now: { start: [0, 0], end: [0, -10] }, word: 0,
  table: new Map([[`${inAll(own[0])},${inAll(own[own.length - 1])}`, far2]]),
  body: { ids: ["I"], table: new Map(own.flatMap((a, i) => own.flatMap((b, j) => (i === j ? [] : [[`${i},${j}`, whole(a, b, 0)] as const])))) },
  };
};
const signOf = (r: DividedRoute | null) => r!.steps.map((x) => x.object).join();
const close = joinRoutes([letterI(1, 0), letterI(1, 6)], { sewn: 20 });
same("gi.14 near: from the body, back to it", close.map(signOf), ["dot,dot,I", "dot,dot,I"]);
const wideApart = joinRoutes([letterI(1.8, 0, tall), letterI(1.8, 12), letterI(1.8, 24)], { sewn: 20 });
check(signOf(wideApart[0]) === "dot,I" && signOf(wideApart[2]) === "I,dot", `gi.14 far: the word begins and ends in a dot: ${wideApart.map(signOf).join(" ")}`);
check(signOf(wideApart[1]) === "dot,dot,I", "gi.14 inside the word: from the body");
const [lastI, lastDot] = wideApart[2]!.steps;
check(dist(lastI.end, lastDot.via![0]) < 1e-6 && lastDot.hop!.mm * 1.8 <= 3, `gi.14 one way, without a trim: ${(lastDot.hop!.mm * 1.8).toFixed(2)} mm`);
// a slanting accent: the run comes in by its corner, and not along the end of it, where no row covers the thread
const slant = column("dot", [-0.6, -11.8], [-3.4, -13.9]);
const toSlant = joinRoutes([letterI(1.8, 0), letterI(1.8, 12, slant)], { sewn: 20 })[1]!.steps[1];
const alongEdge = inSight(toSlant.via!.slice(1), [slant], 0.15);
check(signOf({ steps: [toSlant] } as never) === "dot" && alongEdge < 0.3, `gi.14 the run in an accent keeps off its edge: ${alongEdge.toFixed(2)} mm along it`);

// gi.15: a table that no longer fits a letter must be seen in the log (nothing else tells it), once, and not cry for fonts without
const lines: string[] = [];
for (const [n, letters] of [[0, ["a"]], [9, []], [9, ["a", "b", "a"]], [9, ["b", "c"]]] as const) tellUnread("Test", n, letters, (x) => lines.push(x));
same("gi.15 unread tables in the log, each letter once", lines.map((x) => x.split(": ").pop()), ["a b", "c"]);

done("giunte");
