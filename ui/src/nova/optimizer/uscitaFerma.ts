// Module r (rev 2515, human decision-maker; board B59, B99): the last fill of a route before an object that stays as
// drawn (a ripple, a motif, a spiral fill, a line over a fill, a locked object) leaves from the point of its border
// nearest where that object begins. The route knows nothing of what is sewn after it: the fill ended wherever its rows
// ended, and a trim was made where the two are 2 mm apart.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { nearestOnSegment, dist } from "./cover";
import { ends } from "./engineLoop";
import { fillRings } from "./outline";

/** The point of the rings nearest to `q`. */
function nearestOnRings(rings: readonly Vec2[][], q: Vec2): Vec2 | null {
  let best: Vec2 | null = null;
  for (const r of rings) for (let k = 0; k < r.length; k++) { const p = nearestOnSegment(r[k], r[(k + 1) % r.length], q); if (!best || dist(p, q) < dist(best, q)) best = p; }
  return best;
}

/**
 * The objects with the E of those fills: a fill of the route (`route`: the ids it sews) without an E, followed by an
 * object of its thread the route does not sew. Where that object begins is read from the engine's plan of the two
 * (`planOf`), once for each fill, S and object. The same list when there is none.
 */
export function towardKept(doc: StitchDocument, planOf: (d: StitchDocument) => PlanData): (objects: DesignObject[], route: ReadonlySet<string>) => DesignObject[] {
  const asked = new Map<string, Vec2 | null>();
  return (objects, route) => {
    let out = objects;
    objects.forEach((o, i) => {
      const n = objects[i + 1];
      if (o.stitch.type !== "fill" || !route.has(o.id) || o.end || !n || n.thread !== o.thread || route.has(n.id)) return;
      const key = `${o.id}|${o.start?.join() ?? ""}|${n.id}`;
      let e = asked.get(key);
      if (e === undefined) {
        const at = ends(planOf({ ...doc, objects: [o, n] })).first.get(1);
        asked.set(key, (e = at ? nearestOnRings(fillRings(o.paths), at) : null));
      }
      if (!e) return;
      if (out === objects) out = [...objects];
      out[i] = { ...o, end: e };
    });
    return out;
  };
}
