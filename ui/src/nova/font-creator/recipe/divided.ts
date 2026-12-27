// Module q (B112, PR 3; NSD standard, SPEC §16 «A divided column»): the steps of a recipe that sew a column in stretches.
// Whether they are right is looked at once, on the letter as it is in the file, when the font is read (spansFit); how they
// are sewn is in apply.ts. One thing wrong, and the whole recipe is ignored.

import { dist } from "../../../lib/geometry";
import type { DesignObject, SatinParams, Vec2 } from "../../../types";
import { rails } from "../../optimizer/postman";
import type { RouteSpan, RouteStep } from "./types";

/** How far from the point the column's middle may pass (mm), and how far its place may be from the one written (0–1). */
const POINT_TOL = 0.1;
const PLACE_TOL = 0.05;
/** The middle line is looked at every so many mm. */
const EVERY = 0.1;
/** A stretch no longer than this has nothing to sew (mm). */
const NOTHING = 0.01;

const vec = (p: unknown): p is Vec2 => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && Number.isFinite(x));
const pairs = (n: unknown) => n === undefined || (typeof n === "number" && Number.isInteger(n) && n >= 0);
const place = (n: unknown) => n === undefined || (typeof n === "number" && n >= 0 && n <= 1);

/** Is it a stretch as the standard writes it? The underlay and the sparse zigzag are an object's, never a step's. */
export function isSpan(v: unknown): v is RouteSpan {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return vec(s.from) && vec(s.to) && pairs(s.fromPairs) && pairs(s.toPairs) && place(s.fromAt) && place(s.toAt) && (s.fromAt === undefined) === (s.toAt === undefined) && s.underlay === undefined && s.sparse === undefined;
}

/** A column that can be sewn in stretches: as the engine cuts them (satin_span). */
export function canDivide(o: DesignObject): boolean {
  if (o.stitch.type !== "satin") return false;
  const st = o.stitch as SatinParams;
  return !(st.multi && o.paths.length > 1) && !st.foam && !st.bisatin && rails(o) !== null;
}

/** Each object's steps, in sewing order; null: an object sewn twice, or some of its steps without a stretch. One step alone
 *  may have one: a column left short at an end, and not divided. */
export function stepsByObject(steps: readonly RouteStep[]): Map<string, RouteStep[]> | null {
  const out = new Map<string, RouteStep[]>();
  for (const s of steps) out.set(s.object, [...(out.get(s.object) ?? []), s]);
  for (const own of out.values()) if ((own.length > 1 || own[0].span !== undefined) && !own.every((s) => isSpan(s.span))) return null;
  return out;
}

const samePoint = (a: Vec2, b: Vec2) => a[0] === b[0] && a[1] === b[1];
/** The end `side` of a stretch is where another one begins or ends: written with the same numbers. */
const meets = (s: RouteSpan, side: "from" | "to", others: readonly RouteSpan[]) =>
  others.some((x) => (["from", "to"] as const).some((e) => samePoint(s[side], x[e]) && s[`${side}At`] === x[`${e}At`]));

/**
 * The pairs beyond `from` and `to` in a letter `size` times the font's. At a joint they are the same at every size. Where the
 * column stops short, over or under another piece, they grow with a larger letter: the line that comes in there does too, and
 * the distance between the stitches does not.
 */
export function pairsAt(s: RouteSpan, others: readonly RouteSpan[], size: number): Pick<RouteSpan, "fromPairs" | "toPairs"> {
  const at = (side: "from" | "to") => {
    const n = s[`${side}Pairs`];
    if (!n) return {};
    // a size a hair over a whole number of pairs is that number
    return { [`${side}Pairs`]: size > 1 && !meets(s, side, others) ? Math.ceil(n * size - 1e-6) : n };
  };
  return { ...at("from"), ...at("to") };
}

/** The column's middle line, as the engine reads it: its two sides at the same part of their length. */
function middle(o: DesignObject): { p: Vec2; mm: number }[] | null {
  const r = rails(o);
  if (!r) return null;
  const long = r.map((l) => l.reduce<number[]>((a, q, i) => [...a, i ? a[i - 1] + dist(l[i - 1], q) : 0], []));
  const total = Math.max(...long.map((l) => l[l.length - 1]));
  const n = Math.min(4000, Math.max(1, Math.ceil(total / EVERY)));
  const walk = (l: Vec2[], at: number[]) => {
    let i = 1;
    return (t: number): Vec2 => {
      const x = at[at.length - 1] * t;
      while (i < l.length - 1 && at[i] < x) i++;
      const u = at[i] > at[i - 1] ? Math.min(1, (x - at[i - 1]) / (at[i] - at[i - 1])) : 0;
      return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u];
    };
  };
  if (r.some((l) => l.length < 2)) return null;
  const [a, b] = r.map((l, i) => walk(l, long[i]));
  const out: { p: Vec2; mm: number }[] = [];
  for (let k = 0; k <= n; k++) {
    const [x, y] = [a(k / n), b(k / n)];
    const p: Vec2 = [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2];
    out.push({ p, mm: k ? out[k - 1].mm + dist(out[k - 1].p, p) : 0 });
  }
  return out[n].mm > NOTHING ? out : null;
}

/** Where along the middle line the point is, mm; `at` (0–1): the one of its places near there; null: none is. */
function along(line: { p: Vec2; mm: number }[], p: Vec2, at: number | undefined, tol: number): number | null {
  const total = line[line.length - 1].mm;
  let best = Infinity;
  let mm: number | null = null;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [x, y] = [b.p[0] - a.p[0], b.p[1] - a.p[1]];
    const u = Math.max(0, Math.min(1, ((p[0] - a.p[0]) * x + (p[1] - a.p[1]) * y) / (x * x + y * y || 1)));
    const d = Math.hypot(p[0] - a.p[0] - x * u, p[1] - a.p[1] - y * u);
    const here = a.mm + (b.mm - a.mm) * u;
    if (at !== undefined && (d > tol || Math.abs(here / total - at) > PLACE_TOL)) continue;
    if (d < best) [best, mm] = [d, here];
  }
  return mm;
}

/** Could the point be two places of the line? Another one passes within `near` mm as well: where a ring closes (its two ends a
 *  hair apart), where an 8 crosses. Along the line itself a point is as far as the way to it. */
function twoPlaces(line: { p: Vec2; mm: number }[], p: Vec2, at: number, near: number): boolean {
  return line.some((x) => Math.abs(x.mm - at) > 3 * near && dist(x.p, p) <= near);
}

/** One column: its stretches meet, and cover it once from end to end, but for an end left short that has its pairs. `near`: a
 *  point without its place that could be two is not right, or the engine could sew one half twice and leave the other. */
function covers(o: DesignObject, own: readonly RouteSpan[], tol = POINT_TOL, near = 0): boolean {
  const line = canDivide(o) ? middle(o) : null;
  if (!line) return false;
  const total = line[line.length - 1].mm;
  const parts: { lo: number; hi: number; s: RouteSpan; ends: ["from" | "to", "from" | "to"] }[] = [];
  for (const s of own) {
    const [a, b] = [along(line, s.from, s.fromAt, tol), along(line, s.to, s.toAt, tol)];
    if (a === null || b === null || Math.abs(a - b) <= NOTHING) return false;
    if (near && ((s.fromAt === undefined && twoPlaces(line, s.from, a, near)) || (s.toAt === undefined && twoPlaces(line, s.to, b, near)))) return false;
    // the places written say the way: if the points say another, it can't be told which is meant
    if (s.fromAt !== undefined && s.fromAt < s.toAt! !== a < b) return false;
    parts.push(a < b ? { lo: a, hi: b, s, ends: ["from", "to"] } : { lo: b, hi: a, s, ends: ["to", "from"] });
  }
  parts.sort((x, y) => x.lo - y.lo);
  const [first, last] = [parts[0], parts[parts.length - 1]];
  if (first.lo > tol && !first.s[`${first.ends[0]}Pairs`]) return false;
  if (last.hi < total - tol && !last.s[`${last.ends[1]}Pairs`]) return false;
  // one stretch alone that leaves no end short is the piece whole: the standard writes it without a stretch
  if (parts.length === 1 && first.lo <= tol && last.hi >= total - tol) return false;
  return parts.every((x, i) => {
    if (!i) return true;
    const [was, now] = [parts[i - 1], x];
    const [e, f] = [was.ends[1], now.ends[0]];
    return samePoint(was.s[e], now.s[f]) && was.s[`${e}At`] === now.s[`${f}At`] && Math.abs(was.hi - now.lo) <= NOTHING;
  });
}

/** Two places of a column nearer than this (mm) can't be told by a point: in a file read, and in one written, on the safe side. */
const UNCLEAR = 0.1;
export const UNCLEAR_WRITTEN = 0.5;

/** Are the stretches of the recipe right on the letter as it is in the font? True for a recipe that divides nothing. */
export function spansFit(objects: readonly DesignObject[], steps: readonly RouteStep[], near = UNCLEAR): boolean {
  if (!steps.some((s) => s.span !== undefined)) return true;
  const by = stepsByObject(steps);
  if (!by) return false;
  return [...by].every(([id, own]) => {
    if (own[0].span === undefined) return true;
    const o = objects.find((x) => x.id === id);
    return !!o && covers(o, own.map((s) => s.span as RouteSpan), POINT_TOL, near);
  });
}

/** In a design a letter is sewn at any size, and the points are off the middle by as much more (mm). */
const PLACED_TOL = 0.5;

/** The settings a stretch has of its own: the rest is the column's, the same on all of them. */
const columnOf = (o: DesignObject) => {
  const { id: _i, visitOf: _v, span: _s, link: _l, trimAfter: _t, ...column } = o;
  void _i, void _v, void _s, void _l, void _t;
  return column;
};
const equal = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a, b] as Record<string, unknown>[];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => equal(x[k], y[k]));
};

/** The column whole again from its stretches in a design; null: one is missing (they were `count`), or was changed on its
 *  own. The number is needed: a stretch left alone looks like a column left short, its pairs at the joint like an end's. */
export function wholeColumn(stretches: readonly DesignObject[], count: number): DesignObject | null {
  const [first] = stretches;
  if (stretches.length !== count || !first?.visitOf || !stretches.every((o) => o.span && !o.span.sparse && o.visitOf === first.visitOf)) return null;
  const column = columnOf(first);
  if (!stretches.every((o) => equal(columnOf(o), column)) || !covers(first, stretches.map((o) => o.span!), PLACED_TOL)) return null;
  return { ...column, id: first.visitOf, trimAfter: false } as DesignObject;
}
