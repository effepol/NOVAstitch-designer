// Module q (B112, PR 4): the recipe of a letter that whole pieces can't sew without defects: its columns divided, by
// module u's calculation (divide.ts). Kept only when the engine finds it without defects and never worse than the font
// draws it, at every size, as every other recipe (Letter.clean).
//
// It starts and ends where the font starts and ends the letter, when it can: the letters beside it are then sewn as before.
// Else at the ends of pieces nearest to there. Always the same answer: the limits are counts, never time.

import type { DesignObject, Vec2 } from "../../../types";
import { rails } from "../../optimizer/postman";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { prepareLetter, type DivideColumn, type DividedRoute } from "./divide";
import { canDivide, spansFit } from "./divided";
import { Letter } from "./recipes";
import type { FontLetter, RouteSpan, RouteStep } from "./types";

/** Starts and ends asked for, and routes measured by the engine, at most. */
const PAIRS = 24;
const MEASURED = 6;
/** The same, for the other routes of a letter. */
const MORE_PAIRS = 36;
const MORE_MEASURED = 14;
/** The columns a letter may have: the search grows fast with them. */
const COLUMNS = 12;
/** The points on each side of a column, for the calculation. */
const POINTS = 60;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const tidy = (p: Vec2): Vec2 => [r6(p[0]), r6(p[1])];

/** A line in `POINTS` equal parts. */
function even(line: Vec2[]): Vec2[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + dist(line[i - 1], line[i]));
  let i = 1;
  return Array.from({ length: POINTS + 1 }, (_, k): Vec2 => {
    const x = (at[at.length - 1] * k) / POINTS;
    while (i < line.length - 1 && at[i] < x) i++;
    const t = Math.min(1, (x - at[i - 1]) / (at[i] - at[i - 1] || 1));
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t];
  });
}

/** The letter's columns as the calculation wants them; null: it has something else, or too many. */
export function columnsOf(objects: readonly DesignObject[]): DivideColumn[] | null {
  if (!objects.length || objects.length > COLUMNS || !objects.every((o) => o.thread === objects[0].thread && canDivide(o))) return null;
  return objects.map((o) => {
    const [left, right] = rails(o)!.map(even);
    return { id: o.id, left, right };
  });
}

/** The calculation's route as steps of a recipe; null: the standard can't say it. */
export function stepsOfRoute(route: DividedRoute, objects: readonly DesignObject[]): RouteStep[] | null {
  const places = (withAt: ReadonlySet<string>): RouteStep[] =>
    route.steps.map((s, i) => {
      const pairs = (end: "from" | "to") => route.joints.find((j) => j.step === i && j.end === end)?.pairs;
      const [a, b] = [pairs("from"), pairs("to")];
      const span: RouteSpan | null = s.span
        ? { from: tidy(s.span.from), to: tidy(s.span.to), ...(a ? { fromPairs: a } : {}), ...(b ? { toPairs: b } : {}), ...(s.at && withAt.has(s.object) ? { fromAt: r6(s.at[0]), toAt: r6(s.at[1]) } : {}) }
        : null;
      return { object: s.object, start: tidy(s.start), end: tidy(s.end), ...(s.via && s.via.length > 1 ? { via: s.via.map(tidy) } : {}), ...(span ? { span } : {}) };
    });
  // the places along a column only where a point alone does not say which it is (an O, an 8)
  const plain = places(new Set());
  const unclear = new Set(objects.flatMap((o) => (spansFit([o], plain.filter((s) => s.object === o.id)) ? [] : [o.id])));
  const steps = unclear.size ? places(unclear) : plain;
  return spansFit(objects, steps) ? steps : null;
}

export interface DividedRecipe {
  steps: RouteStep[];
  /** How many times a column is cut. */
  cuts: number;
  /** A column is sewn over one that covers it in the drawing: only when no other route does. */
  second: boolean;
}

/** The letter's recipe with its columns divided; null: none without defects. `joined`: the sides that stay where the letters meet. */
export function dividedRecipe(letter: FontLetter, eng: StradaAEngine, sizes: number[], joined: { start: boolean; end: boolean } = { start: false, end: false }): DividedRecipe | null {
  const columns = columnsOf(letter.objects);
  if (!columns) return null;
  const l = new Letter(letter, eng, sizes, 0, joined);
  const route = prepareLetter(columns);
  const near = (p: Vec2) => (a: Vec2, b: Vec2) => dist(a, p) - dist(b, p);
  const S = l.hand.start ? [l.hand.start] : [l.drawn.start, ...l.ends.filter((p) => p !== l.drawn.start).sort(near(l.drawn.start))];
  const E = l.hand.end ? [l.hand.end] : [l.drawn.end, ...l.ends.filter((p) => p !== l.drawn.end).sort(near(l.drawn.end))];
  const pairs = S.flatMap((s) => E.map((e) => ({ s, e, far: dist(s, l.drawn.start) + dist(e, l.drawn.end) })))
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.far - b.far || a.i - b.i)
    .slice(0, PAIRS);
  const found = pairs.flatMap(({ s, e }, i) => {
    const r = route(s, e).route;
    const steps = r && stepsOfRoute(r, letter.objects);
    return steps ? [{ steps, cuts: r.cuts, second: r.turned.length > 0, i }] : [];
  });
  // as the font starts and ends it before all; the second choice after all
  found.sort((a, b) => +a.second - +b.second || +(a.i > 0) - +(b.i > 0) || a.cuts - b.cuts || a.i - b.i);
  for (const { steps, cuts, second } of found.slice(0, MEASURED)) if (l.clean(steps) !== null) return { steps, cuts, second };
  return null;
}

/**
 * Other routes of the letter without defects, from other starts to other ends (step 4b): the lettering chooses among them,
 * word by word. From the left to the right first, as it is written. They depend on the letter alone: which of them are
 * worth keeping, with the letters beside it, is in moreRoutes.ts.
 */
export function otherRoutes(letter: FontLetter, eng: StradaAEngine, sizes: number[], joined: { start: boolean; end: boolean } = { start: false, end: false }): RouteStep[][] {
  const columns = columnsOf(letter.objects);
  if (!columns) return [];
  const l = new Letter(letter, eng, sizes, 0, joined);
  const S = l.hand.start ? [l.hand.start] : l.ends;
  const E = l.hand.end ? [l.hand.end] : l.ends;
  if (S.length * E.length < 2) return [];
  const route = prepareLetter(columns);
  const found = S.flatMap((s) => E.map((e) => ({ s, e, far: s[0] - e[0] })))
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.far - b.far || a.i - b.i)
    .slice(0, MORE_PAIRS)
    .flatMap(({ s, e }) => {
      const r = route(s, e).route;
      // a column over one that covers it in the drawing: only for a letter with nothing else, never to join better
      const steps = r && !r.turned.length ? stepsOfRoute(r, letter.objects) : null;
      return steps ? [steps] : [];
    });
  return found.slice(0, MORE_MEASURED).filter((steps) => l.clean(steps) !== null);
}
