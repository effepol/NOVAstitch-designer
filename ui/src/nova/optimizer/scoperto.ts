// Module r (rev 2568, human decision-maker; board B123): every uncovered stretch of thread, inside a letter, between
// letters and anywhere else in the design, is at most «Sew straight up to» (machine.sewThrough) in a row, measured on the
// engine's real plan. Longer: the way between the two pieces sewn is given back to the engine, which cuts the thread (or
// jumps, where the design says so). Covered thread does not count: 8 mm with 2 uncovered are sewn.

import type { DesignObject, PlanData } from "../../types";
import { isPassage } from "./doc";
import type { PlanMeasure } from "./planMeasure";

/** What to change in the design: the passages that go, the objects that no longer join the next one. */
export interface LongBare { gone: Set<string>; free: Set<string> }

/** Longer than the limit by more than this (mm): the plan's points are single precision. */
const SAME = 0.01;

/** The ways of `plan` with a piece in sight longer than `limit`, that the optimizer joined; null: none. A piece inside one
 *  object, or that nobody joined, stays: it is not the route's. */
export function longBare(objects: readonly DesignObject[], plan: PlanData, m: PlanMeasure, limit: number): LongBare | null {
  const gone = new Set<string>(), free = new Set<string>();
  for (const { length, at } of m.bare) {
    if (length <= limit + SAME) continue;
    let a = plan.objects[at - 1], b = plan.objects[at];
    // the needle points of a join belong to the object before it: the way ends where the next one begins
    if (a === b && !isPassage(objects[a])) b++;
    while (a >= 0 && isPassage(objects[a])) a--;
    while (b < objects.length && isPassage(objects[b])) b++;
    if (a < 0 || b >= objects.length || objects[a].thread !== objects[b].thread || objects[a].link !== "join") continue;
    free.add(objects[a].id);
    for (let k = a + 1; k < b; k++) gone.add(objects[k].id);
  }
  return free.size ? { gone, free } : null;
}

/** The objects with those ways given back to the engine; the same array when none is among them. */
export function withoutLongBare(objects: DesignObject[], cut: LongBare): DesignObject[] {
  if (!objects.some((o) => cut.free.has(o.id) || cut.gone.has(o.id))) return objects;
  return objects.filter((o) => !cut.gone.has(o.id)).map((o) => {
    if (!cut.free.has(o.id)) return o;
    const { link: _link, ...rest } = o;
    void _link;
    return rest as DesignObject;
  });
}
