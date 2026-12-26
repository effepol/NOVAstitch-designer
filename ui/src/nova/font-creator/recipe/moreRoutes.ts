// Module q (B112, PR 4b): which routes of a letter go with it in the font's file, beside its recipe, for the lettering to
// choose from word by word (wordRoutes.ts). The ones that most shorten the way between the letters of the font, over all
// the pairs, as often as they stand side by side; none that shortens it by nothing.
// Pure, and always the same answer: ties go to the first.

import type { Vec2 } from "../../../types";
import { CUT, endOf, HIDDEN, hiddenWay, neighbours, SEWN_ON, startOf } from "./recipes";
import type { FontLetter, RouteStep } from "./types";

/** Routes of a letter in the file, its recipe among them. */
export const MOST_ROUTES = 6;
/** Not worth its place: on average it spares less than this between two letters (mm). */
const WORTH = 0.05;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function moreRoutes(
  letters: readonly FontLetter[],
  recipe: (name: string) => RouteStep[] | undefined,
  others: (name: string) => RouteStep[][],
  kern: (left: string, right: string) => number,
  sizes: readonly number[],
): Record<string, RouteStep[][]> {
  const way = (d: number) => d + (CUT * sizes.filter((s) => d * s > SEWN_ON).length) / sizes.length;
  const all = letters.flatMap((l) => {
    const steps = recipe(l.name);
    return steps ? [{ name: l.name, advance: l.advance, steps }] : [];
  });
  const out: Record<string, RouteStep[][]> = {};
  for (const l of all) {
    const beside = neighbours(l, all, kern);
    // what each route costs with each letter before, and with each after: the two sides are looked at together, since a
    // route is one from a start to an end
    const total = beside.before.reduce((s, x) => s + x.w, 0) * beside.after.reduce((s, x) => s + x.w, 0);
    if (!total) continue;
    const costs = (steps: RouteStep[]) => {
      const [s, e] = [startOf({ steps }), endOf({ steps })];
      const inside = hiddenWay(steps) * HIDDEN;
      return {
        before: beside.before.map(({ n, dx }) => { const [x, y] = endOf(n); return way(dist(s, [x + dx, y])) + inside; }),
        after: beside.after.map(({ n, dx }) => { const [x, y] = startOf(n); return way(dist(e, [x + dx, y])); }),
      };
    };
    const candidates = others(l.name).map((steps) => ({ steps, ...costs(steps) }));
    const chosen = [{ steps: l.steps, ...costs(l.steps) }];
    const mean = (list: typeof chosen) => {
      let sum = 0;
      beside.before.forEach((b, i) => {
        if (!b.w) return;
        beside.after.forEach((a, j) => {
          if (!a.w) return;
          let least = Infinity;
          for (const r of list) least = Math.min(least, r.before[i] + r.after[j]);
          sum += b.w * a.w * least;
        });
      });
      return sum / total;
    };
    let now = mean(chosen);
    while (chosen.length < MOST_ROUTES) {
      let best: { at: number; cost: number } | null = null;
      candidates.forEach((c, at) => {
        if (chosen.includes(c)) return;
        const cost = mean([...chosen, c]);
        if (cost < now - WORTH && (!best || cost < best.cost - 1e-9)) best = { at, cost };
      });
      const b = best as { at: number; cost: number } | null;
      if (!b) break;
      chosen.push(candidates[b.at]);
      now = b.cost;
    }
    if (chosen.length > 1) out[l.name] = chosen.slice(1).map((r) => r.steps);
  }
  return out;
}
