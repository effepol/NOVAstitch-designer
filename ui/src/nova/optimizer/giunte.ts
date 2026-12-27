// Module r (B179): where each letter of a row meets the next one. A letter is entered and left at any point of its columns,
// and its columns are divided anew for it (divide.ts, module u). One piece for two uses: «Ottimizza» and the lettering.
//
// Pure: no engine, no document. The limits are counts, never time, so the answer is always the same, with the memory or
// without. It proposes by the points alone: the engine then says whether the row is better, and that is up to who calls.

import type { Vec2 } from "../../types";
import { prepareLetter, type DivideColumn, type DividedRoute } from "../font-creator/recipe/divide";

export interface JoinLetter {
  /** The same for the same letter of the same font: only for the memory. */
  key: string;
  /** Its columns, in the font's mm; null: it stays as it is. */
  columns: DivideColumn[] | null;
  /** Where a point of the font falls in the design. */
  place: (p: Vec2) => Vec2;
  /** Where it starts and ends today, in the font's mm. `run`: today's route is without defects, and runs so many mm (of the
   *  font) under its columns: then it is one of the choices, and wins a tie. Absent: any route found is better. */
  now: { start: Vec2; end: Vec2; run?: number };
  /** Set by hand, in the font's mm: they stay. */
  hand?: { start?: Vec2; end?: Vec2 };
  /** Between two words nothing is chosen. */
  word: number;
}

/** What was worked out for the letters of a font. Whoever calls keeps it, as long as the font is the same. */
export interface JoinMemory {
  letters: Map<string, { ask: ReturnType<typeof prepareLetter>; points: Vec2[]; routes: Map<string, DividedRoute | null> }>;
}

export const joinMemory = (): JoinMemory => ({ letters: new Map() });

export interface JoinOptions {
  /** Up to here the machine sews on without a trim (mm in the design). */
  sewn: number;
  memory?: JoinMemory;
}

/** Between two places on a column (mm of the font). */
const STEP = 0.5;
/** Places looked at on each side of a joint: the nearest to the other letter, this far apart at least (mm of the font). */
const SIDE = 4;
/** The same, for a letter that has no route from those. */
const MORE = 8;
const APART = 1.5;
/** A trim, in mm of thread in sight. As in the recipes. */
const CUT = 20;
/** A mm run under the columns, against one in sight. As in the recipes. */
const HIDDEN = 0.25;
/** A column cut in two, or an end left on top: more thread in one place. */
const JOINT = 0.5;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The places of a letter: along the middle of each column, its ends included. */
export function placesOf(columns: readonly DivideColumn[]): Vec2[] {
  return columns.flatMap(({ left, right }) => {
    const mid = left.map((p, i): Vec2 => [(p[0] + right[i][0]) / 2, (p[1] + right[i][1]) / 2]);
    const at = [0];
    for (let i = 1; i < mid.length; i++) at.push(at[i - 1] + dist(mid[i - 1], mid[i]));
    const n = Math.max(1, Math.round(at[at.length - 1] / STEP));
    let i = 1;
    return Array.from({ length: n + 1 }, (_, k): Vec2 => {
      const x = (at[at.length - 1] * k) / n;
      while (i < mid.length - 1 && at[i] < x) i++;
      const t = Math.min(1, (x - at[i - 1]) / (at[i] - at[i - 1] || 1));
      return [mid[i - 1][0] + (mid[i][0] - mid[i - 1][0]) * t, mid[i - 1][1] + (mid[i][1] - mid[i - 1][1]) * t];
    });
  });
}

const nearest = (points: readonly Vec2[], p: Vec2) => points.reduce((b, q, i) => (dist(q, p) < dist(points[b], p) - 1e-9 ? i : b), 0);

/** Of `mine` (the design's mm, with `font` the same points in the font), the few nearest to `other`. */
function facing(font: readonly Vec2[], mine: readonly Vec2[], other: readonly Vec2[], most: number): number[] {
  const near = mine.map((p, i) => ({ i, d: other.reduce((m, q) => Math.min(m, dist(p, q)), Infinity) })).sort((a, b) => a.d - b.d || a.i - b.i);
  const out: number[] = [];
  for (const { i } of near) {
    if (out.length === most) break;
    if (out.every((k) => dist(font[k], font[i]) >= APART)) out.push(i);
  }
  return out;
}

/** The way a letter may be sewn: from one place to another. `cost` null: not asked yet, so nothing at best. */
interface Way {
  from: Vec2;
  to: Vec2;
  cost: number | null;
  route: DividedRoute | null;
  pair: [number, number] | null;
}

/**
 * For each letter of the row, in sewing order, the route to sew it by; null: it stays as it is, today's route being the
 * best (`now.run`), or none found. The first letter of a word starts, and the last one ends, where they do today: the way
 * between two words does not change. `place` may turn and scale each letter by itself (an arc): what the machine sews on
 * without a trim is measured in the design, the places along a column in the font.
 */
export function joinRoutes(row: readonly JoinLetter[], { sewn, memory = joinMemory() }: JoinOptions): (DividedRoute | null)[] {
  const out: (DividedRoute | null)[] = row.map(() => null);
  for (let first = 0, end = 0; first < row.length; first = end) {
    while (end < row.length && row[end].word === row[first].word) end++;
    joinWord(row.slice(first, end), sewn, memory).forEach((r, i) => (out[first + i] = r));
  }
  return out;
}

function joinWord(word: readonly JoinLetter[], sewn: number, memory: JoinMemory): (DividedRoute | null)[] {
  const known = word.map((l) => {
    if (!l.columns?.length) return null;
    let m = memory.letters.get(l.key);
    if (!m) memory.letters.set(l.key, (m = { ask: prepareLetter(l.columns), points: placesOf(l.columns), routes: new Map() }));
    return m;
  });
  // Where it can start and end: what is set by hand, or the few places that face the letter beside it. The first start and
  // the last end of the word stay near today's: the words beside are sewn as before.
  const asIs = word.map((l): Way => ({ from: l.place(l.now.start), to: l.place(l.now.end), cost: 0, route: null, pair: null }));
  const spots = word.map((l, i) => {
    const m = known[i];
    return m ? m.points.map(l.place) : null;
  });
  const side = (i: number, which: "start" | "end", most: number): number[] => {
    const { points } = known[i]!;
    const hand = word[i].hand?.[which];
    if (hand) return [nearest(points, hand)];
    const j = which === "start" ? i - 1 : i + 1;
    if (j < 0 || j >= word.length) return [nearest(points, word[i].now[which])];
    const handThere = word[j].hand?.[which === "start" ? "end" : "start"];
    const other = handThere ? [word[j].place(handThere)] : (spots[j] ?? [which === "start" ? asIs[j].to : asIs[j].from]);
    return facing(points, spots[i]!, other, most);
  };
  const size = word.map((l) => dist(l.place([0, 0]), l.place([1, 0])));
  const waysOf = (i: number, most: number): Way[] => {
    if (!known[i]) return [asIs[i]];
    const [S, E] = [side(i, "start", most), side(i, "end", most)];
    const found = S.flatMap((s) => E.map((e): Way => ({ from: spots[i]![s], to: spots[i]![e], cost: null, route: null, pair: [s, e] })));
    const { run } = word[i].now;
    return run === undefined ? found : [{ ...asIs[i], cost: run * size[i] * HIDDEN }, ...found];
  };
  const ways = word.map((_, i) => waysOf(i, SIDE));
  const wide = word.map(() => false);

  // The least way through the row, asking only for the routes it needs: what is not known yet counts nothing, so when the
  // whole way is known no other can be shorter. Each turn learns one route at least.
  for (;;) {
    const way = leastWay(ways, sewn);
    const ask = way.map((k, i) => [ways[i][k], i] as const).filter(([w]) => w.cost === null);
    if (!ask.length) return way.map((k, i) => ways[i][k].route);
    for (const [w, i] of ask) {
      const m = known[i]!;
      const [s, e] = w.pair!;
      const name = `${s},${e}`;
      if (!m.routes.has(name)) {
        const r = m.ask(m.points[s], m.points[e]).route;
        // a column over one that covers it in the drawing: never, to join better
        m.routes.set(name, r && !r.turned.length ? r : null);
      }
      w.route = m.routes.get(name)!;
      if (w.route) w.cost = w.route.run * size[i] * HIDDEN + (w.route.cuts + w.route.on) * JOINT;
      else {
        ways[i] = ways[i].filter((x) => x !== w);
        if (ways[i].some((x) => x.pair)) continue;
        // none: more places, once; what was asked for already is remembered
        ways[i] = wide[i] ? [asIs[i]] : waysOf(i, MORE);
        wide[i] = true;
      }
    }
  }
}

/** For each letter which of its ways, so that the row costs the least; on a tie the first. */
function leastWay(ways: readonly Way[][], sewn: number): number[] {
  const least: number[][] = [];
  const from: number[][] = [];
  ways.forEach((mine, i) => {
    const cells = mine.map((w) => {
      let [cost, k] = [i ? Infinity : 0, 0];
      if (i)
        ways[i - 1].forEach((v, j) => {
          const d = dist(v.to, w.from);
          const c = least[i - 1][j] + d + (d > sewn ? CUT : 0);
          if (c < cost - 1e-9) [cost, k] = [c, j];
        });
      return [cost + (w.cost ?? 0), k];
    });
    least.push(cells.map(([c]) => c));
    from.push(cells.map(([, k]) => k));
  });
  const last = least[least.length - 1];
  let k = last.reduce((b, c, j) => (c < last[b] - 1e-9 ? j : b), 0);
  const out: number[] = [];
  for (let i = ways.length - 1; i >= 0; i--) {
    out[i] = k;
    k = from[i][k];
  }
  return out;
}
