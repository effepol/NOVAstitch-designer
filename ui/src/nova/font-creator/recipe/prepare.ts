// Module q (B139, B153; the pairs as module u's work chose them for its fonts): a letter's routes worked out beforehand, for
// the font's file (joins.ts). Not from every place to every other: a letter is met from its left and from its right, so the
// places on those two sides, in both directions, and the ones nearest to where the letter starts and ends today. It runs in a worker: nothing here may bring the engine or the window.

import type { Vec2 } from "../../../types";
import { placesOf } from "../../optimizer/giunte";
import { DIVIDE_LIVE, prepareLetter, type DivideColumn, type DividedRoute } from "./divide";
import { writeJoins, type JoinTable } from "./joins";

/** The places of a side: one for each stretch this high (mm of the font). */
const STEP = 2;
/** With no more places than this, all of them to all of them. */
const ALL = 14;

/** What is worked out in one go: the columns, where the letter starts and ends today, and the columns it is met on, when not
 *  all (a dot or an accent is sewn from its body). */
export interface Shape {
  key: string;
  columns: DivideColumn[];
  start: Vec2 | null;
  end: Vec2 | null;
  on?: string[];
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The shape's routes, null where there is none. Always the same for the same shape. */
export function prepareShape({ columns, start, end, on }: Shape): JoinTable {
  const points = placesOf(columns);
  const good: number[] = [];
  const heads: number[] = [];
  let n = 0;
  for (const c of columns) {
    const m = placesOf([c]).length;
    if (!on || on.includes(c.id)) {
      heads.push(n, n + m - 1);
      for (let i = 0; i < m; i++) good.push(n + i);
    }
    n += m;
  }
  const near = (p: Vec2 | null) => (p ? good.reduce((b, i) => (dist(points[i], p) < dist(points[b], p) - 1e-9 ? i : b), good[0]) : good[0]);
  /** The outermost place of each stretch of the height; `way`: 1 the left ones, -1 the right ones. */
  const side = (way: 1 | -1) => {
    const by = new Map<number, number>();
    for (const i of good) {
      const b = Math.round(points[i][1] / STEP);
      const was = by.get(b);
      if (was === undefined || way * points[i][0] < way * points[was][0]) by.set(b, i);
    }
    return [...by.values()];
  };
  const [left, right] = good.length <= ALL ? [good, good] : [side(1), side(-1)];
  const ask = prepareLetter(columns, DIVIDE_LIVE);
  const routes = new Map<string, DividedRoute | null>();
  const all = (from: number[], to: number[]) => {
    let some = false;
    for (const a of from) {
      for (const b of to) {
        const k = `${a},${b}`;
        if (!routes.has(k)) {
          const r = ask(points[a], points[b]).route;
          // a column over one that covers it in the drawing: never, to join better
          routes.set(k, r && !r.turned.length ? r : null);
        }
        some ||= !!routes.get(k);
      }
    }
    return some;
  };
  // no way from side to side: from the ends of the columns too
  for (const [a, b] of [[left, right], [right, left]]) if (!all(a, b)) all([...new Set([...a, ...heads])], [...new Set([...b, ...heads])]);
  const sides = [...new Set([...left, ...right])];
  all([near(start)], sides);
  all(sides, [near(end)]);
  return writeJoins(columns, routes);
}
