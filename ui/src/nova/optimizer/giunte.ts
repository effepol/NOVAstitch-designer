// Module r (B179): where each letter of a row meets the next one. A letter is entered and left at any point of its columns,
// and its columns are divided anew for it (divide.ts, module u). One piece for two uses: «Ottimizza» and the lettering.
//
// Pure: no engine, no document. The limits are counts, never time, so the answer is always the same, with the memory or
// without. It proposes by the points alone: the engine then says whether the row is better, and that is up to who calls.

import type { Vec2 } from "../../types";
import { DIVIDE_LIVE, prepareLetter, type DivideColumn, type DividedRoute } from "../font-creator/recipe/divide";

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
  letters: Map<string, { ask: ReturnType<typeof prepareLetter>; points: Vec2[]; heads: number[]; sides: Sides[]; routes: Map<string, DividedRoute | null> }>;
}

export const joinMemory = (): JoinMemory => ({ letters: new Map() });

export interface JoinOptions {
  /** Up to here the machine sews on without a trim (mm in the design). */
  sewn: number;
  memory?: JoinMemory;
}

/** Between two places on a column (mm of the font). */
const STEP = 2;
/** Places looked at on each side of a joint: the nearest to the other letter, this far apart at least (mm of the font). */
const SIDE = 4;
/** The same, for a letter that has no route from those. */
const MORE = 8;
const APART = 1.5;
/** So many routes asked for a letter and none found: it stays as it is. */
const REFUSED = 4;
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

/** Which of `placesOf` are the two heads of a column: a route from there costs little, one from the middle of a column has
 *  the whole letter prepared again. */
const headsOf = (columns: readonly DivideColumn[]): number[] => {
  let n = 0;
  return columns.flatMap((c) => {
    const first = n;
    n += placesOf([c]).length;
    return [first, n - 1];
  });
};

const nearest = (points: readonly Vec2[], p: Vec2) => points.reduce((b, q, i) => (dist(q, p) < dist(points[b], p) - 1e-9 ? i : b), 0);

/** How far inside a column's side a run goes in (mm): there the column, sewn after it, covers it. */
const IN = 0.35;

/** Beside a place of a letter, across its column: where a run may come in, each point with the one of the side it passes (the
 *  middle: itself), and where the needle may be when the column ends there: the middle or either side. */
export interface Sides {
  ins: { p: Vec2; side: Vec2 }[];
  outs: Vec2[];
}

export function sidesOf(columns: readonly DivideColumn[], points: readonly Vec2[]): Sides[] {
  return points.map((p) => {
    let near = Infinity;
    let l = p;
    let q = p;
    for (const { left, right } of columns)
      left.forEach((a, i) => {
        const d = Math.hypot((a[0] + right[i][0]) / 2 - p[0], (a[1] + right[i][1]) / 2 - p[1]);
        if (d < near) [near, l, q] = [d, a, right[i]];
      });
    const t = Math.min(0.5, IN / (dist(l, q) || 1));
    const across = (k: number): Vec2 => [l[0] + (q[0] - l[0]) * k, l[1] + (q[1] - l[1]) * k];
    return { ins: [{ p, side: p }, { p: across(t), side: l }, { p: across(1 - t), side: q }], outs: [p, l, q] };
  });
}

/** From the end of a letter to the start of the next one, in the design: the points to leave from and to come in at, and
 *  how much thread is left in sight between them: what lies inside the column that covers it does not count. */
export function gapOf(outs: readonly Vec2[], ins: Sides["ins"]): { out: Vec2; in: Vec2; sight: number } {
  let best = { out: outs[0], in: ins[0].p, sight: Infinity };
  for (const out of outs)
    for (const { p, side } of ins) {
      const sight = dist(out, p) - dist(p, side);
      if (sight < best.sight - 1e-9) best = { out, in: p, sight };
    }
  return best;
}

/**
 * Where two letters of a row meet, by the routes `joinRoutes` gave them, in the design's mm. Whoever writes the routes:
 * - the passage goes from `out` to `in`: `in` is put before the next letter's first point;
 * - a letter that ends with a whole column: `out` is that column's `end`. With a piece of one (`span`): the engine has no end
 *   for it, so where the piece ends on the other side its `swapRails` is turned: the same rows, begun from the other side.
 */
export function meetingOf(a: JoinLetter, ra: DividedRoute, b: JoinLetter, rb: DividedRoute): { out: Vec2; in: Vec2; sight: number } {
  const first = rb.steps[0];
  return gapOf(outsIn(a, sidesOf(a.columns!, [ra.steps[ra.steps.length - 1].end])[0]), insIn(b, sidesOf(b.columns!, [first.via?.[0] ?? first.start])[0]));
}
const insIn = (l: JoinLetter, s: Sides): Sides["ins"] => s.ins.map(({ p, side }) => ({ p: l.place(p), side: l.place(side) }));
const outsIn = (l: JoinLetter, s: Sides): Vec2[] => s.outs.map(l.place);

/** Of `mine` (the design's mm, with `font` the same points in the font), the few nearest to `other`. */
function facing(font: readonly Vec2[], mine: readonly (readonly Vec2[])[], other: readonly Vec2[], most: number): number[] {
  const near = mine.map((p, i) => ({ i, d: Math.min(...p.map((a) => other.reduce((m, q) => Math.min(m, dist(a, q)), Infinity))) })).sort((a, b) => a.d - b.d || a.i - b.i);
  const out: number[] = [];
  for (const { i } of near) {
    if (out.length === most) break;
    if (out.every((k) => dist(font[k], font[i]) >= APART)) out.push(i);
  }
  return out;
}

/** The way a letter may be sewn: from one place to another. `cost` null: not asked yet, so nothing at best. */
interface Way {
  from: Sides["ins"];
  to: Vec2[];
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

export interface JoinedText {
  /** The letters' places in `row`, in the order they are sewn. */
  order: number[];
  /** For each letter of `row`, as `joinRoutes` gives it for that order. */
  routes: (DividedRoute | null)[];
}

/**
 * The same, each word sewn from its first letter or from its last, whichever leaves fewer trims; then less thread in
 * sight; on a tie from the first. The second way is worked out only where the first leaves a trim.
 */
export function joinText(row: readonly JoinLetter[], { sewn, memory = joinMemory() }: JoinOptions): JoinedText {
  const out: JoinedText = { order: [], routes: row.map(() => null) };
  for (let first = 0, end = 0; first < row.length; first = end) {
    while (end < row.length && row[end].word === row[first].word) end++;
    const from = row.slice(first, end).map((_, i) => first + i);
    const way = (order: number[], back = false) => {
      const word = order.map((i) => row[i]);
      const routes = joinWord(word, sewn, memory, back);
      return { order, routes, ...leftIn(word, routes, sewn) };
    };
    let best = way(from);
    if (best.trims) {
      const back = way([...from].reverse(), true);
      if (back.trims < best.trims || (back.trims === best.trims && back.sight < best.sight - 0.05)) best = back;
    }
    out.order.push(...best.order);
    best.order.forEach((i, k) => (out.routes[i] = best.routes[k]));
  }
  return out;
}

/** The trims a word leaves: at its joints, and one for each letter that stays as it is with a route not without defects. */
function leftIn(word: readonly JoinLetter[], routes: readonly (DividedRoute | null)[], sewn: number): { trims: number; sight: number } {
  let trims = 0;
  let sight = 0;
  const out = (i: number) => {
    const r = routes[i];
    return r ? outsIn(word[i], sidesOf(word[i].columns!, [r.steps[r.steps.length - 1].end])[0]) : [word[i].place(word[i].now.end)];
  };
  const into = (i: number): Sides["ins"] => {
    const r = routes[i];
    const p = word[i].place(word[i].now.start);
    return r ? insIn(word[i], sidesOf(word[i].columns!, [r.steps[0].via?.[0] ?? r.steps[0].start])[0]) : [{ p, side: p }];
  };
  word.forEach((l, i) => {
    if (!routes[i] && l.columns && l.now.run === undefined) trims++;
    if (!i) return;
    const d = gapOf(out(i - 1), into(i)).sight;
    if (d > sewn) trims++;
    else sight += Math.max(0, d);
  });
  return { trims, sight };
}

/** `back`: the word is sewn from its last letter: its two outer ends can be on either side of today's. */
function joinWord(word: readonly JoinLetter[], sewn: number, memory: JoinMemory, back = false): (DividedRoute | null)[] {
  const known = word.map((l) => {
    if (!l.columns?.length) return null;
    let m = memory.letters.get(l.key);
    if (!m) {
      const points = placesOf(l.columns);
      memory.letters.set(l.key, (m = { ask: prepareLetter(l.columns, DIVIDE_LIVE), points, heads: headsOf(l.columns), sides: sidesOf(l.columns, points), routes: new Map() }));
    }
    return m;
  });
  // Where it can start and end: what is set by hand, or the few places that face the letter beside it. The first start and
  // the last end of the word stay near today's: the words beside are sewn as before.
  const asIs = word.map((l): Way => ({ from: [{ p: l.place(l.now.start), side: l.place(l.now.start) }], to: [l.place(l.now.end)], cost: 0, route: null, pair: null }));
  const spots = word.map((l, i) => {
    const m = known[i];
    return m ? { ins: m.sides.map((s) => insIn(l, s)), outs: m.sides.map((s) => outsIn(l, s)) } : null;
  });
  // The heads of the columns first; the places along them only at a joint where a trim is left, or if no route is found.
  const along = word.map(() => ({ start: false, end: false }));
  const side = (i: number, which: "start" | "end", most: number): number[] => {
    const { points, heads } = known[i]!;
    const hand = word[i].hand?.[which];
    if (hand) return [nearest(points, hand)];
    const j = which === "start" ? i - 1 : i + 1;
    if (j < 0 || j >= word.length) return [...new Set((back ? [which, which === "start" ? "end" : "start"] as const : [which]).map((w) => nearest(points, word[i].now[w])))];
    const handThere = word[j].hand?.[which === "start" ? "end" : "start"];
    const other = handThere ? [word[j].place(handThere)] : which === "start" ? (spots[j]?.outs.flat() ?? asIs[j].to) : (spots[j]?.ins.flat() ?? asIs[j].from).map((x) => x.side);
    const mine = which === "start" ? spots[i]!.ins.map((x) => x.map((y) => y.side)) : spots[i]!.outs;
    const some = along[i][which] ? points.map((_, z) => z) : heads;
    return facing(some.map((z) => points[z]), some.map((z) => mine[z]), other, most).map((z) => some[z]);
  };
  const size = word.map((l) => dist(l.place([0, 0]), l.place([1, 0])));
  const waysOf = (i: number, most: number): Way[] => {
    if (!known[i]) return [asIs[i]];
    const [S, E] = [side(i, "start", most), side(i, "end", most)];
    const found = S.flatMap((s) => E.map((e): Way => ({ from: spots[i]!.ins[s], to: spots[i]!.outs[e], cost: null, route: null, pair: [s, e] })));
    const { run } = word[i].now;
    return run === undefined ? found : [{ ...asIs[i], cost: run * size[i] * HIDDEN }, ...found];
  };
  const ways = word.map((_, i) => waysOf(i, SIDE));
  const wide = word.map(() => false);
  // counted here and not in the memory: the answer is the same whatever was written before, and in either direction
  const answers = word.map(() => ({ none: 0, some: false }));
  const refused = (i: number) => !answers[i].some && answers[i].none >= REFUSED;

  // The least way through the row, asking only for the routes it needs: what is not known yet counts nothing, so when the
  // whole way is known no other can be shorter. Each turn learns one route at least.
  for (;;) {
    const way = leastWay(ways, sewn);
    const ask = way.map((k, i) => [ways[i][k], i] as const).filter(([w]) => w.cost === null);
    if (!ask.length) {
      // a trim is left: the places along the columns too, on both sides of it, once
      const more = new Set<number>();
      way.forEach((k, i) => {
        if (!i || gapOf(ways[i - 1][way[i - 1]].to, ways[i][k].from).sight <= sewn) return;
        for (const [z, which] of [[i - 1, "end"], [i, "start"]] as const)
          if (known[z] && !refused(z) && !along[z][which]) {
            along[z][which] = true;
            more.add(z);
          }
      });
      if (!more.size) return way.map((k, i) => ways[i][k].route);
      for (const z of more) ways[z] = waysOf(z, wide[z] ? MORE : SIDE);
      continue;
    }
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
      if (w.route) answers[i].some = true;
      else answers[i].none++;
      if (w.route) w.cost = w.route.run * size[i] * HIDDEN + (w.route.cuts + w.route.on) * JOINT;
      else {
        ways[i] = ways[i].filter((x) => x !== w);
        if (refused(i)) {
          ways[i] = [asIs[i]];
          continue;
        }
        if (ways[i].some((x) => x.pair)) continue;
        // none: more places, once; what was asked for already is remembered
        along[i] = { start: true, end: true };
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
          const d = gapOf(v.to, w.from).sight;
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
