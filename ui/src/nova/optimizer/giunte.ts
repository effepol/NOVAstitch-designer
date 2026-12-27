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
  /** The routes worked out beforehand with the font, by the places of `placesOf(columns)`, "start,end"; null: that pair has
   *  none. Then nothing is worked out here: of the pairs that have one, all are looked at. With the letter's first asking. */
  table?: ReadonlyMap<string, DividedRoute | null>;
  /** The letter without its one dot or accent: the columns that stay, and their routes by the places of `placesOf` of those. */
  body?: { ids: readonly string[]; table: ReadonlyMap<string, DividedRoute | null> };
  /** Between two words nothing is chosen. */
  word: number;
}

/** What was worked out for the letters of a font. Whoever calls keeps it, as long as the font is the same. */
export interface JoinMemory {
  letters: Map<string, { ask: ReturnType<typeof prepareLetter>; points: Vec2[]; heads: number[]; sides: Sides[]; routes: Map<string, DividedRoute | null>; table?: true }>;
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
/** The trims first, then the thread in sight, and what is under the columns only between two ways alike (board B206): a mm run
 *  there, and a column cut in two or an end left on top, against a mm in sight. */
const HIDDEN = 0.02;
const JOINT = 0.05;
/** Longer than this (mm in the design) the machine trims: a dot so far from its body is cut off, before and after. */
const TRIMMED = 3;
/** The way to a dot or an accent is gone and come back: twice in sight. */
const HOP = 2;

/** What a route costs in a letter `size` times the font's, in mm in sight. */
const costOf = (r: DividedRoute, size: number) => (r.run * HIDDEN + HOP * r.steps.reduce((a, s) => a + (s.hop?.mm ?? 0), 0)) * size + (r.cuts + r.on) * JOINT;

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
export function gapOf(outs: readonly Vec2[], ins: Sides["ins"]): { out: Vec2; in: Vec2; side: Vec2; sight: number } {
  let best = { out: outs[0], in: ins[0].p, side: ins[0].side, sight: Infinity };
  for (const out of outs)
    for (const { p, side } of ins) {
      const sight = dist(out, p) - dist(p, side);
      if (sight < best.sight - 1e-9) best = { out, in: p, side, sight };
    }
  return best;
}

/**
 * Where two letters of a row meet, by the routes `joinRoutes` gave them, in the design's mm. Whoever writes the routes:
 * - the passage goes from `out` to `in`: `in` is put before the next letter's first point;
 *   `side`, on the edge the passage crosses, before it: one stitch from `out` to `in` can be longer than what is in sight, and
 *   the machine would trim there;
 * - a letter that ends with a whole column: `out` is that column's `end`. With a piece of one (`span`): the engine has no end
 *   for it, so where the piece ends on the other side its `swapRails` is turned: the same rows, begun from the other side.
 */
export function meetingOf(a: JoinLetter, ra: DividedRoute, b: JoinLetter, rb: DividedRoute): { out: Vec2; in: Vec2; side: Vec2; sight: number } {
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
    const size = dist(l.place([0, 0]), l.place([1, 0]));
    for (const { hop } of routes[i]?.steps ?? [])
      if (hop && hop.mm * size > TRIMMED) trims++;
      else if (hop) sight += HOP * hop.mm * size;
    if (!i) return;
    const d = gapOf(out(i - 1), into(i)).sight;
    if (d > sewn) trims++;
    else sight += Math.max(0, d);
  });
  return { trims, sight };
}

/** A run nearer than this to the edge of the column that covers it is taken as seen (mm of the font). */
const EDGE = 0.2;
/** Two runs into a dot whose thread in sight differs by less are the same (mm of the font). */
const EVEN = 0.05;
/** So far inside the dot's edge a run comes in, so that the rows cover it (mm of the font). */
const INSIDE = 0.21;
/** The longest way to a dot of a route, as it will be sewn (mm of the font). */
const hopIn = (r: DividedRoute) => Math.max(0, ...r.steps.map((s) => s.hop?.mm ?? 0));

/** Along a column, never nearer than INSIDE to its edge: the middle, and beside it a point near either side. */
function wellInside({ left, right }: DivideColumn): { m: Vec2; sides: Vec2[] }[] {
  const at = [0];
  for (let i = 1; i < left.length; i++) at.push(at[i - 1] + (dist(left[i - 1], left[i]) + dist(right[i - 1], right[i])) / 2);
  const all = at[at.length - 1];
  const from = Math.min(INSIDE, all / 2);
  const n = Math.max(1, Math.ceil((all - 2 * from) / 0.5));
  return Array.from({ length: n + 1 }, (_, k) => {
    const x = from + ((all - 2 * from) * k) / n;
    let i = 1;
    while (i < at.length - 1 && at[i] < x) i++;
    const t = (x - at[i - 1]) / (at[i] - at[i - 1] || 1);
    const on = (r: readonly Vec2[]): Vec2 => [r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t];
    const [l, q] = [on(left), on(right)];
    const across = (u: number): Vec2 => [l[0] + (q[0] - l[0]) * u, l[1] + (q[1] - l[1]) * u];
    const u = Math.min(0.5, INSIDE / (dist(l, q) || 1));
    return { m: across(0.5), sides: [across(u), across(1 - u)] };
  });
}

/**
 * The ways of a letter that begins (`first`) or ends a word in its dot or accent (rev 2800): the body whole, by its own
 * routes, and the dot before or after it, so there is no way back. The run crosses where least of it is seen.
 */
function atTheSign(l: JoinLetter, first: boolean, size: number): Way[] {
  const sign = l.columns!.filter((c) => !l.body!.ids.includes(c.id));
  if (sign.length !== 1) return [];
  const body = l.columns!.filter((c) => c !== sign[0]);
  const { left, right, id } = sign[0];
  const mid = left.map((p, i): Vec2 => [(p[0] + right[i][0]) / 2, (p[1] + right[i][1]) / 2]);
  const last = mid.length - 1;
  const points = placesOf(body);
  const sides = sidesOf(body, points);
  // only what is sewn after covers the run: the dot when it is last, the body when the dot is first
  const cover = first ? body : sign;
  const at = first ? 0 : 1;
  const pairs = [...l.body!.table].flatMap(([k, r]) => (r ? [{ r, pair: k.split(",").map(Number) as [number, number] }] : []));
  const dots = first
    ? [0, last].flatMap((h) => [mid[h], left[h], right[h]].map((p) => ({ dot: [p], head: h })))
    : [...mid.map((m, i) => ({ m, sides: [left[i], right[i]] })), ...wellInside(sign[0])].flatMap(({ m, sides: at }) => [0, last].flatMap((h) => [...at, m].map((p) => ({ dot: [p, m, mid[h]], head: h }))));
  /** From the places of the body nearest to the dot, or back to them: the point there, and the run in the dot from its edge to
   *  one end. A run along the edge of what covers it shows: it must be well inside. */
  const near = [...new Set(pairs.map((x) => x.pair[at]))].map((z) => ({ z, d: Math.min(...mid.map((m) => dist(points[z], m))) })).sort((a, b) => a.d - b.d).slice(0, SIDE);
  const cross = new Map<number, { mm: number; there: Vec2; dot: Vec2[]; head: number }>();
  for (const { z } of near) {
    const there = first ? sides[z].ins.map((x) => x.p) : sides[z].outs;
    const some = there.flatMap((t) => dots.map((d) => ({ there: t, ...d, d: dist(t, d.dot[0]) }))).sort((a, b) => a.d - b.d).slice(0, 40);
    const seen = some.map((c) => ({ ...c, safe: inSight([c.there, ...c.dot], cover, EDGE), mm: inSight([c.there, ...c.dot], cover) }));
    // of those as good as the best (EVEN), the one of which less is seen, the edge apart
    const least = Math.min(...seen.map((c) => c.safe)) + EVEN;
    const best = seen.filter((c) => c.safe <= least).sort((a, b) => a.mm - b.mm)[0];
    if (best) cross.set(z, best);
  }
  return pairs.flatMap(({ r, pair }): Way[] => {
    const c = cross.get(pair[at]);
    if (!c) return [];
    const { mm, there, dot, head } = c;
    const hop = { after: 0, mm };
    const [a, b] = [mid[last - head], mid[head]];
    const n = r.steps.length - 1;
    const route: DividedRoute = first
      ? { ...r, steps: [{ object: id, start: a, end: dot[0] }, { ...r.steps[0], via: [dot[0], there, ...(r.steps[0].via ?? [r.steps[0].start])], hop }, ...r.steps.slice(1)], joints: r.joints.map((j) => ({ ...j, step: j.step + 1 })) }
      : { ...r, steps: [...r.steps.slice(0, n), { ...r.steps[n], end: there }, { object: id, start: b, end: a, via: [there, ...dot], hop }] };
    const from: Sides["ins"] = first ? [{ p: l.place(a), side: l.place(a) }] : insIn(l, sides[pair[0]]);
    const to = first ? outsIn(l, sides[pair[1]]) : [l.place(a)];
    // one way only: the dot is not come back from
    return [{ from, to, cost: costOf(route, size) - (HOP - 1) * mm * size, route, pair: null }];
  });
}

/** `back`: the word is sewn from its last letter: its two outer ends can be on either side of today's. */
function joinWord(word: readonly JoinLetter[], sewn: number, memory: JoinMemory, back = false): (DividedRoute | null)[] {
  const known = word.map((l) => {
    if (!l.columns?.length) return null;
    let m = memory.letters.get(l.key);
    if (!m) {
      const points = placesOf(l.columns);
      const some = [...(l.table ?? [])].some(([, x]) => x) || !!l.body;
      const ask = some ? () => ({ route: null, complete: true, tried: 0 }) : prepareLetter(l.columns, DIVIDE_LIVE);
      memory.letters.set(l.key, (m = { ask, points, heads: headsOf(l.columns), sides: sidesOf(l.columns, points), routes: new Map(some ? l.table : []), ...(some && { table: true as const }) }));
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
  /** Letters whose dot was looked at as an end of the word. */
  const signed = new Set<number>();
  const endsAtTheSign = (i: number): Way[] => [
    ...(i === 0 && !word[i].hand?.start ? atTheSign(word[i], true, size[i]) : []),
    ...(i === word.length - 1 && !word[i].hand?.end ? atTheSign(word[i], false, size[i]) : []),
  ];
  const waysOf = (i: number, most: number): Way[] => {
    if (!known[i]) return [asIs[i]];
    const { run } = word[i].now;
    const today = run === undefined ? [] : [{ ...asIs[i], cost: run * size[i] * HIDDEN }];
    if (known[i]!.table) {
      const { points, routes } = known[i]!;
      let pairs = [...routes].flatMap(([k, route]) => (route ? [{ route, pair: k.split(",").map(Number) as [number, number] }] : []));
      // set by hand: the places that have a route, the nearest to it
      for (const [z, which] of [[0, "start"], [1, "end"]] as const) {
        const hand = word[i].hand?.[which];
        if (!hand) continue;
        const best = pairs.reduce((b, x) => Math.min(b, dist(points[x.pair[z]], hand)), Infinity);
        pairs = pairs.filter((x) => dist(points[x.pair[z]], hand) < best + 1e-6);
      }
      // no route with its dot: at an end of the word the letter begins or ends in it, elsewhere it stays as it is
      if (!pairs.length) {
        const ends = word[i].body ? endsAtTheSign(i) : [];
        if (ends.length) signed.add(i);
        return today.length || ends.length ? [...today, ...ends] : [asIs[i]];
      }
      return [...today, ...pairs.map(({ route, pair }): Way => ({ from: spots[i]!.ins[pair[0]], to: spots[i]!.outs[pair[1]], cost: costOf(route, size[i]), route, pair }))];
    }
    const [S, E] = [side(i, "start", most), side(i, "end", most)];
    const found = S.flatMap((s) => E.map((e): Way => ({ from: spots[i]!.ins[s], to: spots[i]!.outs[e], cost: null, route: null, pair: [s, e] })));
    return [...today, ...found];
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
          if (known[z] && !known[z]!.table && !refused(z) && !along[z][which]) {
            along[z][which] = true;
            more.add(z);
          }
      });
      if (!more.size) {
        const routes = way.map((k, i) => {
          const { route } = ways[i][k];
          return route?.steps.some((x) => x.hop) && !signed.has(i) ? dotsFacing(route, word[i].columns!) : route;
        });
        // a dot too far to come back from, at either end of the word: the word begins or ends in it
        let again = false;
        for (const i of new Set([0, word.length - 1])) {
          const r = routes[i];
          if (!r || signed.has(i) || !word[i].body || hopIn(r) * size[i] <= TRIMMED) continue;
          signed.add(i);
          const others = endsAtTheSign(i).filter((w) => hopIn(w.route!) * size[i] <= TRIMMED);
          if (!others.length) continue;
          ways[i] = others;
          again = true;
        }
        if (!again) return routes;
        continue;
      }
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
      if (w.route) w.cost = costOf(w.route, size[i]);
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
  // the ways that end in the same place cost the same from there on: of those only the best counts
  const least: { cost: number; k: number }[][] = [];
  ways.forEach((mine, i) => {
    const ends = new Map<Vec2[], { cost: number; j: number }>();
    if (i) ways[i - 1].forEach((v, j) => {
      const c = least[i - 1][j].cost, b = ends.get(v.to);
      if (!b || c < b.cost - 1e-9) ends.set(v.to, { cost: c, j });
    });
    const starts = new Map<Sides["ins"], { cost: number; k: number }>();
    least.push(mine.map((w) => {
      let b = starts.get(w.from);
      if (!b) {
        b = { cost: i ? Infinity : 0, k: 0 };
        for (const [to, { cost, j }] of ends) {
          const d = gapOf(to, w.from).sight, c = cost + Math.max(0, d) + (d > sewn ? CUT : 0);
          if (c < b.cost - 1e-9) b = { cost: c, k: j };
        }
        starts.set(w.from, b);
      }
      return { cost: b.cost + (w.cost ?? 0), k: b.k };
    }));
  });
  const last = least[least.length - 1];
  let k = last.reduce((b, c, j) => (c.cost < last[b].cost - 1e-9 ? j : b), 0);
  const out: number[] = [];
  for (let i = ways.length - 1; i >= 0; i--) { out[i] = k; k = least[i][k].k; }
  return out;
}

const ringOf = (c: DivideColumn): Vec2[] => [...c.left, ...[...c.right].reverse()];
const within = ([x, y]: Vec2, ring: readonly Vec2[]) => {
  let on = false;
  ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  });
  return on;
};

const toLine = (p: Vec2, a: Vec2, b: Vec2) => {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t);
};

/** How much of a run lies out of every column, or nearer than `edge` to its edge: what is seen of it (mm of the font). */
export function inSight(line: readonly Vec2[], columns: readonly DivideColumn[], edge = 0): number {
  const rings = columns.map(ringOf);
  let mm = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const n = Math.max(1, Math.ceil(dist(a, b) / (edge ? 0.1 : 0.05)));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const p: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (!rings.some((r) => within(p, r) && (!edge || r.every((q, j) => toLine(p, q, r[(j + 1) % r.length]) >= edge)))) mm += dist(a, b) / n;
    }
  }
  return mm;
}

/** How much shorter (mm of the font) the way back from a dot must get for the dot to be sewn in two halves. */
const DOT_GAIN = 0.3;
/** Nearer than this to an end of its column (0-1) a dot is not cut: the half would be a few stitches. */
const DOT_END = 0.15;

/**
 * Board B206: a dot, or an accent, is sewn from the letter's body. The thread leaves the body at the point nearest to it, under
 * the column sewn after, and comes back there; the dot ends on the edge that faces the body, so the thread back does not lie on
 * it. Where its column ends to one side, the two halves are sewn each from its end to the point that faces the body, the thread
 * going to the ends underneath. `hop.mm` is then the longer of the two ways, there and back, in sight: past what the machine
 * sews on without a trim, whoever sews it trims both.
 */
export function dotsFacing(route: DividedRoute, columns: readonly DivideColumn[]): DividedRoute {
  const steps = [...route.steps];
  const joints = route.joints.map((j) => ({ ...j }));
  for (let k = 0; k < steps.length - 1; k++) {
    const s = steps[k];
    const { hop } = s;
    if (!hop) continue;
    // the step after says the way back: the dot's own says both
    if (steps[k + 1].hop) {
      const { hop: _back, ...rest } = steps[k + 1];
      steps[k + 1] = rest;
    }
    const next = steps[k + 1];
    if (!s.via || s.via.length < 2 || steps.filter((x) => x.object === s.object).length > 1) continue;
    const c = columns.find((x) => x.id === s.object)!;
    const body = columns.filter((x) => x !== c);
    const back = next.via ?? [s.end, next.start];
    const onBody = (p: Vec2) => !within(p, ringOf(c)) && body.some((x) => within(p, ringOf(x)));
    const g = s.via.reduce((b, p, i) => (onBody(p) ? i : b), -1);
    const r = back.findIndex(onBody);
    if (g < 0 || r < 0) continue;
    const rails = [c.left, c.right];
    /** The point of the dot's edge nearest to `q`. */
    const edge = (q: Vec2) => {
      let b = { d: Infinity, i: 0, p: c.left[0] };
      for (const rail of rails) rail.forEach((p, i) => dist(q, p) < b.d && (b = { d: dist(q, p), i, p }));
      return b;
    };
    /** Where to leave the body: just inside a column's edge, reached from the run without coming out. */
    const leave = (at: Vec2): Vec2 => {
      let b = { d: edge(at).d, p: at };
      for (const x of body)
        x.left.forEach((l, i) => {
          const w = dist(l, x.right[i]) || 1;
          for (const t of [IN / w, 0.25, 0.5, 0.75, 1 - IN / w]) {
            const q: Vec2 = [l[0] + (x.right[i][0] - l[0]) * t, l[1] + (x.right[i][1] - l[1]) * t];
            const { d } = edge(q);
            if (d < b.d - 0.05 && inSight([at, q], body) < 0.06) b = { d, p: q };
          }
        });
      return b.p;
    };
    const [from, to] = [s.via[g], back[r]];
    const [out, home] = [leave(from), leave(to)];
    const goes = [...s.via.slice(0, g + 1), ...(out === from ? [] : [out])];
    const comes = [...(home === to ? [] : [home]), ...back.slice(r)];
    const seen = (a: Vec2, b: Vec2) => ({ after: goes.length - 1, mm: Math.max(inSight([out, a], columns), inSight([b, home], columns)) });

    const mid = c.left.map((l, i): Vec2 => [(l[0] + c.right[i][0]) / 2, (l[1] + c.right[i][1]) / 2]);
    const far = [0];
    for (let i = 1; i < mid.length; i++) far.push(far[i - 1] + dist(mid[i - 1], mid[i]));
    const last = mid.length - 1;
    const [enter, face] = [edge(out), edge(home)];
    const at = far[face.i] / far[last];
    // where its column ends now: the point of that head nearest to the body
    const head = dist(s.end, mid[0]) < dist(s.end, mid[last]) ? 0 : last;
    const corner = [s.end, c.left[head], c.right[head]].reduce((a, p) => (dist(p, home) < dist(a, home) - 0.05 ? p : a));
    if (at < DOT_END || at > 1 - DOT_END || dist(corner, home) - face.d < DOT_GAIN) {
      steps[k] = { ...s, hop: seen(enter.p, corner), end: corner, via: [...goes, enter.p, mid[enter.i], s.via[s.via.length - 1]] };
      steps[k + 1] = { ...next, via: [corner, ...comes] };
      continue;
    }
    const m = mid[face.i];
    const [a, b] = dist(out, mid[0]) > dist(out, mid[last]) ? [0, 1] : [1, 0];
    const [A, B] = [mid[a ? last : 0], mid[b ? last : 0]];
    steps.splice(
      k,
      2,
      { ...s, hop: seen(face.p, face.p), start: A, end: m, span: { from: A, to: m }, at: [a, at], via: [...goes, face.p, m, A] },
      { object: s.object, start: B, end: face.p, span: { from: B, to: m }, at: [b, at], via: [m, B] },
      { ...next, via: [face.p, ...comes] },
    );
    for (const j of joints) if (j.step > k) j.step++;
    joints.push({ step: k + 1, end: "to", pairs: 1 });
    k++;
  }
  return { ...route, steps, joints };
}
