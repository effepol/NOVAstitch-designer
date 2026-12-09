// Module r: the repair of a walk on the same edges (rev 2000, the spur of GRAND's D).
//
// A move too long over pieces already sewn leaves node v, and the pieces under it were sewn in a loop that left v
// before and came back to it. The same edges in another order: that loop moved later, into a node of its own the route
// passes again after the move (turned to start there). The move then comes before the pieces it lies over.
// Where the loop's nodes are not met again after the move (a dead end) there is no such order: the walk stays as it is.

/** What the repair reads of a route's items: the nodes it joins and, for a move, its name. */
export interface WalkItem { from: number; to: number; kind: string; key?: string }

/** A judged walk: its route and the moves too long over the sewing. */
export interface JudgedWalk<T extends WalkItem> { route: T[]; long: Set<string> }

/**
 * The orders tried, in a fixed sequence: for each long move (in route order), each earlier visit of its node (the
 * nearest first), each later place where the loop can go in (the earliest first). `better(cand, best)` judges an order
 * and gives the walk if it is better than `best`, else null. The first better order is kept and the search starts
 * again from it; it ends when no order is better, when no move is long, or after `budget` orders judged (a number,
 * never a time: rev 1995). Deterministic: the same route, the same result.
 */
export function repairWalk<T extends WalkItem, W extends JudgedWalk<T>>(
  walk: W,
  budget: number,
  better: (cand: T[], best: W) => W | null,
): { walk: W; judged: number; kept: number } {
  let best = walk, judged = 0, kept = 0;
  search: for (;;) {
    const r = best.route;
    for (let t = 0; t < r.length; t++) {
      const m = r[t];
      if (m.key === undefined || !best.long.has(m.key)) continue;
      for (let t0 = t - 1; t0 >= 0; t0--) {
        if (r[t0].from !== m.from) continue;
        // the loop r[t0 .. t): from v back to v
        const X = r.slice(t0, t), rest = [...r.slice(0, t0), ...r.slice(t)];
        const first = new Map<number, number>();
        X.forEach((e, i) => { if (!first.has(e.from)) first.set(e.from, i); });
        // rest[t0] is the move: the places after it
        for (let q = t0 + 1; q <= rest.length; q++) {
          const i = first.get(q < rest.length ? rest[q].from : rest[q - 1].to);
          if (i === undefined) continue;
          if (judged >= budget) break search;
          judged++;
          const w = better([...rest.slice(0, q), ...X.slice(i), ...X.slice(0, i), ...rest.slice(q)], best);
          if (w) { best = w; kept++; if (!best.long.size) break search; continue search; }
        }
      }
    }
    break;
  }
  return { walk: best, judged, kept };
}
