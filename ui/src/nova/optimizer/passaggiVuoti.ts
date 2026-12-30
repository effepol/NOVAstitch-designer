// Module r: a passage of no length that sews nothing leaves the design (board B189, rev 3092, the human decision-maker's
// yes). The route writes one between two visits that touch; it gives no needle point, and in the program it was a piece
// of 0.00 mm with its «no stitches» warning. Some of them tell the engine where the visit before ends (assemble.rs,
// linked_ends): without them that end moves, up to 1 mm more thread in sight in a lettering. Those stay.

import type { DesignObject, PlanData, Vec2 } from "../../types";

/** The same point (mm): what is under it is the rounding of the engine's numbers, a hundredth of a machine's step. */
const SAME = 1e-3;

const noLength = (o: DesignObject) => {
  const n = o.paths[0]?.nodes.map((x) => x.p as Vec2) ?? [];
  return /-rp\d+$/.test(o.id) && o.stitch.type === "running" && o.paths.length === 1 && n.length > 0 && n.every((p) => Math.hypot(p[0] - n[0][0], p[1] - n[0][1]) < 1e-6);
};

/** Each object's records in the plan: x, y, flag. `at`: the objects before `objects` in the plan. */
function recordsOf(objects: DesignObject[], plan: PlanData, at: number): Map<DesignObject, number[]> {
  const out = new Map<DesignObject, number[]>();
  plan.objects.forEach((k, i) => {
    const o = objects[k - at];
    if (!o) return;
    if (!out.has(o)) out.set(o, []);
    out.get(o)!.push(plan.coords[2 * i], plan.coords[2 * i + 1], plan.flags[i]);
  });
  return out;
}

const same = (a: ArrayLike<number> = [], b: ArrayLike<number> = [], tol = SAME) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > tol) return false;
  return true;
};

/**
 * `objects` without the passages of no length and no needle point, the plan the same point by point (`planOf`: the
 * engine's plan of these objects, `at` objects before them). One whose going moves a point of its neighbours stays.
 * Nothing to take out: `objects` and `plan` themselves.
 */
export function withoutEmptyPassages(objects: DesignObject[], plan: PlanData, planOf: (objects: DesignObject[]) => PlanData, at = 0): { objects: DesignObject[]; plan: PlanData } {
  const was = recordsOf(objects, plan, at);
  let out = new Set(objects.filter((o) => noLength(o) && !was.has(o)));
  while (out.size) {
    const left = objects.filter((o) => !out.has(o)), p = planOf(left);
    if (same(plan.flags, p.flags, 0) && same(plan.coords, p.coords)) return { objects: left, plan: p };
    const now = recordsOf(left, p, at), moved = (o: DesignObject | undefined) => !!o && !same(was.get(o), now.get(o));
    const fewer = new Set([...out].filter((o) => {
      const i = objects.indexOf(o), a = objects.slice(0, i).reverse().find((x) => !out.has(x)), b = objects.slice(i + 1).find((x) => !out.has(x));
      return !moved(a) && !moved(b);
    }));
    // a point moved, and next to none of them: the design as it is
    if (fewer.size === out.size) break;
    out = fewer;
  }
  return { objects, plan };
}
