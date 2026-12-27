// Module q (B112, rev 2773): a letter's columns as the calculation wants them (divide.ts, module u), and its route as the
// steps of a recipe. The routes in a font's file are known by these very columns (joins.ts, joinsKey): what changes a point
// here makes every one of them unknown, and JOINS_VERSION goes up by one (test q.249).

import type { DesignObject, Vec2 } from "../../../types";
import type { DivideColumn, DividedRoute } from "./divide";
import { canDivide, spansFit, UNCLEAR_WRITTEN } from "./divided";
import { evenSides } from "./paired";
import type { RouteSpan, RouteStep } from "./types";

/** The columns a letter may have, when nobody says otherwise. */
const COLUMNS = 9;
/** The points on each side of a column, for the calculation. */
const POINTS = 60;

/** Two ends nearer than this are the same cut (mm). */
const SAME_PLACE = 0.05;

const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const tidy = (p: Vec2): Vec2 => [r6(p[0]), r6(p[1])];

/** The letter's columns as the calculation wants them; null: it has something else, or too many. */
export function columnsOf(objects: readonly DesignObject[], most = COLUMNS): DivideColumn[] | null {
  if (!objects.length || objects.length > most || !objects.every((o) => o.thread === objects[0].thread && canDivide(o))) return null;
  return objects.map((o) => {
    const [left, right] = evenSides(o, POINTS)!;
    return { id: o.id, left, right };
  });
}

/** Where a column is cut in two, the row more goes to the piece sewn after: it covers the thread that comes in there.
 *  The engine does not sew the row of the cut twice, so with the first piece it would lie under that thread. */
function laterCovers(route: DividedRoute): DividedRoute["joints"] {
  const at = (i: number, end: "from" | "to") => route.steps[i].span?.[end];
  return route.joints.map((j) => {
    const here = at(j.step, j.end);
    if (!here || j.pairs !== 1) return j;
    for (let i = j.step + 1; i < route.steps.length; i++) {
      if (route.steps[i].object !== route.steps[j.step].object) continue;
      for (const end of ["from", "to"] as const) {
        const there = at(i, end);
        if (there && Math.hypot(there[0] - here[0], there[1] - here[1]) < SAME_PLACE) return { ...j, step: i, end };
      }
    }
    return j;
  });
}

/** The calculation's route as steps of a recipe; null: the standard can't say it. `later`: laterCovers. */
export function stepsOfRoute(route: DividedRoute, objects: readonly DesignObject[], later = false): RouteStep[] | null {
  const joints = later ? laterCovers(route) : route.joints;
  const places = (withAt: ReadonlySet<string>): RouteStep[] =>
    route.steps.map((s, i) => {
      const pairs = (end: "from" | "to") => joints.find((j) => j.step === i && j.end === end)?.pairs;
      const [a, b] = [pairs("from"), pairs("to")];
      const span: RouteSpan | null = s.span
        ? { from: tidy(s.span.from), to: tidy(s.span.to), ...(a ? { fromPairs: a } : {}), ...(b ? { toPairs: b } : {}), ...(s.at && withAt.has(s.object) ? { fromAt: r6(s.at[0]), toAt: r6(s.at[1]) } : {}) }
        : null;
      return { object: s.object, start: tidy(s.start), end: tidy(s.end), ...(s.via && s.via.length > 1 ? { via: s.via.map(tidy) } : {}), ...(span ? { span } : {}) };
    });
  // the places along a column only where a point alone does not say which it is (an O, even one that closes a hair short; an 8)
  const plain = places(new Set());
  const unclear = new Set(objects.flatMap((o) => (spansFit([o], plain.filter((s) => s.object === o.id), UNCLEAR_WRITTEN) ? [] : [o.id])));
  const steps = unclear.size ? places(unclear) : plain;
  return spansFit(objects, steps) ? steps : null;
}
