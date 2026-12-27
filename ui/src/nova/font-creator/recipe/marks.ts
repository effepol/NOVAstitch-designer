// Module q (B122, B123): the letters the program sews with a column in stretches, to be seen in the Font Creator: where the
// column divides and the order of the pieces. Only to look at: the program decides (divideRecipe.ts). Pure.

import { dist } from "../../../lib/geometry";
import type { DesignObject, Vec2 } from "../../../types";
import type { FontProject } from "../model";
import { placedGlyph } from "../glyphs";
import { along, middle, stepsByObject } from "./divided";
import type { RouteStep } from "./types";

/** A letter divided at the last export: its pieces then, and its steps where it was drawn. */
export interface Divided {
  objects: DesignObject[];
  steps: RouteStep[];
}

/** How many columns are sewn in more than one stretch, and in how many the most divided one. */
export function stretchesOf(steps: readonly RouteStep[]): { columns: number; times: number } {
  const n = [...(stepsByObject(steps)?.values() ?? [])].map((x) => x.length).filter((x) => x > 1);
  return { columns: n.length, times: Math.max(1, ...n) };
}

/** The letters with a column in stretches, of all the ones the export gave with `span` steps (one may only be left short). */
export function dividedLetters(f: FontProject, divided: Readonly<Record<string, RouteStep[]>>): Record<string, Divided> {
  const out: Record<string, Divided> = {};
  for (const [ch, steps] of Object.entries(divided)) {
    const objects = f.glyphs[ch]?.objects;
    const at = objects?.length ? placedGlyph(f, ch) : null;
    if (!at || !stretchesOf(steps).columns) continue;
    // the steps are of the letter at its left margin
    const dx = shift(objects, at.objects);
    if (dx === null) continue;
    const p = ([x, y]: Vec2): Vec2 => [x - dx, y];
    out[ch] = { objects, steps: steps.map((s) => ({ ...s, start: p(s.start), end: p(s.end), ...(s.via ? { via: s.via.map(p) } : {}), ...(s.span ? { span: { ...s.span, from: p(s.span.from), to: p(s.span.to) } } : {}) })) };
  }
  return out;
}

const firstNode = (objects: readonly DesignObject[]) => objects.flatMap((o) => o.paths.flatMap((x) => x.nodes))[0]?.p;
function shift(from: readonly DesignObject[], to: readonly DesignObject[]): number | null {
  const [a, b] = [firstNode(from), firstNode(to)];
  return a && b ? b[0] - a[0] : null;
}

const texts = new WeakMap<DesignObject[], string>();
/** The pieces as text, a hair of rounding left out: the canvas moves them to the cell and back. */
const textOf = (objects: DesignObject[]) => {
  let s = texts.get(objects);
  if (s === undefined) texts.set(objects, (s = JSON.stringify(objects, (_, v) => (typeof v === "number" ? Math.round(v * 1e4) / 1e4 + 0 : v))));
  return s;
};
/** Is the letter still as it was exported? Changed, its division is no longer known. */
export const stillDivided = (d: Divided | undefined, objects: DesignObject[]): d is Divided => !!d && (d.objects === objects || textOf(d.objects) === textOf(objects));

export interface Marks {
  /** Across the column, where it divides. */
  joints: [Vec2, Vec2][];
  /** On each piece, in the order it is sewn: 1, 2, 3… */
  numbers: Vec2[];
}

/** How far a joint's line goes beyond the column, and how far apart two numbers are at least (mm). */
const BEYOND = 0.8;
const APART = 2.6;
/** Where on its piece a number may go: the first with room for it. */
const PLACES = [0.5, 0.35, 0.65, 0.2, 0.8];

export function marksOf({ objects, steps }: Divided): Marks {
  const joints: [Vec2, Vec2][] = [];
  const seen: Vec2[] = [];
  const numbers: Vec2[] = [];
  const by = stepsByObject(steps) ?? new Map<string, RouteStep[]>();
  for (const s of steps) {
    const o = objects.find((x) => x.id === s.object);
    const line = o && middle(o);
    if (!line) {
      numbers.push([(s.start[0] + s.end[0]) / 2, (s.start[1] + s.end[1]) / 2]);
      continue;
    }
    const total = line[line.length - 1].mm;
    const place = (side: "from" | "to") => (s.span ? along(line, s.span[side], s.span[`${side}At`], 0.5) : null) ?? (side === "from" ? 0 : total);
    const [a, b] = [place("from"), place("to")];
    const point = (mm: number) => line.reduce((x, y) => (Math.abs(y.mm - mm) < Math.abs(x.mm - mm) ? y : x));
    const spots = PLACES.map((u) => point(a + (b - a) * u).p);
    const room = (p: Vec2) => Math.min(Infinity, ...numbers.map((q) => dist(p, q)));
    numbers.push(spots.find((p) => room(p) >= APART) ?? spots.reduce((x, y) => (room(y) > room(x) ? y : x)));
    for (const side of ["from", "to"] as const) {
      const p = s.span?.[side];
      const other = p && (by.get(s.object) ?? []).some((x) => x !== s && [x.span?.from, x.span?.to].some((q) => q && q[0] === p[0] && q[1] === p[1]));
      if (!p || !other || seen.some((q) => dist(p, q) < 0.01)) continue;
      seen.push(p);
      const [l, r] = point(side === "from" ? a : b).sides;
      const d = dist(l, r) || 1;
      const out = (q: Vec2, z: Vec2): Vec2 => [q[0] + ((q[0] - z[0]) / d) * BEYOND, q[1] + ((q[1] - z[1]) / d) * BEYOND];
      joints.push([out(l, r), out(r, l)]);
    }
  }
  return { joints, numbers };
}
