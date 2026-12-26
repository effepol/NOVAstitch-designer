// Module q (B112, PR 4b): in a word, which of its routes each letter is sewn by, so that every letter ends near where the
// next one starts. Only a proposal, by the points alone: the engine then says whether the word is better (measured.ts).

import type { LetterPlace } from "../../../lib/textLayout";
import type { DesignObject, Vec2 } from "../../../types";
import type { PlacedLetter } from "../lettering";
import { endsOf } from "../rtl";
import { CUT, endOf, HIDDEN, hiddenWay, startOf } from "./recipes";
import type { RouteStep } from "./types";

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** How a letter may be sewn: where it starts and ends in the design, and what it costs by itself (mm). */
interface Way {
  steps?: RouteStep[];
  start: Vec2;
  end: Vec2;
  inside: number;
}

/**
 * For each letter the route to use; undefined: its recipe, or none. `now`: the letters as sewn so far; `free`: the ones whose
 * recipe counts here; `sewn`: the machine sews on up to here (mm). Null when nothing changes.
 */
export function chooseRoutes(letters: PlacedLetter[], places: ReadonlyMap<number, LetterPlace>, now: DesignObject[][], free: boolean[], word: number[], sewn: number): (RouteStep[] | undefined)[] | null {
  if (!letters.some((l, i) => free[i] && places.get(l.letter)?.glyph.routes?.length)) return null;
  const ways = letters.map((l, i): Way[] => {
    const at = places.get(l.letter);
    const glyph = at?.glyph;
    if (free[i] && at && glyph?.route) {
      const size = dist(at.place([0, 0]), at.place([1, 0]));
      return [glyph.route, ...(glyph.routes ?? [])].map((steps, k) => ({ ...(k ? { steps } : {}), start: at.place(startOf({ steps })), end: at.place(endOf({ steps })), inside: hiddenWay(steps) * size * HIDDEN }));
    }
    const objs = now[i].filter((o) => o.visible !== false);
    const [a, b] = [objs[0] && endsOf(objs[0]), objs.length ? endsOf(objs[objs.length - 1]) : null];
    return a && b ? [{ start: a[0], end: b[1], inside: 0 }] : [];
  });
  const out: (RouteStep[] | undefined)[] = letters.map(() => undefined);
  const step = (a: Way, b: Way) => {
    const d = dist(a.end, b.start);
    return d + (d > sewn ? CUT : 0);
  };
  let first = 0;
  while (first < letters.length) {
    let end = first;
    while (end < letters.length && word[end] === word[first]) end++;
    // the least up to each way of a letter, and the way before it that gave it; on a tie the recipe, that comes first
    const least: number[][] = [];
    const from: number[][] = [];
    const list = ways.slice(first, end);
    if (list.every((w) => w.length)) {
      list.forEach((mine, i) => {
        least.push([]);
        from.push([]);
        mine.forEach((w) => {
          let [cost, k] = [i ? Infinity : 0, 0];
          if (i) list[i - 1].forEach((v, j) => { const c = least[i - 1][j] + step(v, w); if (c < cost - 1e-9) [cost, k] = [c, j]; });
          least[i].push(cost + w.inside);
          from[i].push(k);
        });
      });
      let k = least[list.length - 1].reduce((b, c, j, all) => (c < all[b] - 1e-9 ? j : b), 0);
      for (let i = list.length - 1; i >= 0; i--) {
        out[first + i] = list[i][k].steps;
        k = from[i][k];
      }
    }
    first = end;
  }
  return out.some(Boolean) ? out : null;
}
