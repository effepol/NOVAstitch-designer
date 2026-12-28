// Module r (rev 2809): the guard of «Ottimizza» on what a column gets. The check of the sewing (unsewn) looks for what is
// missing, and never saw a column sewn twice. Here, on the engine's plans before and after: the column's needle points
// before in bits of BIT, each point after counted on the nearest bit; a bit with many more (sewn twice) or next to none
// (missing) is a red. A column is its drawn sides: all the objects sewing it count together, however they are called.

import { FLAG, type DesignObject, type PlanData } from "../../types";

/** Needle points in a bit (six rows). */
const BIT = 12;
/** Twice: from this many times the points of before. A visit's ends add a row or two. */
const TWICE = 1.7;
/** Missing: up to this part of them. */
const MISSING = 0.1;
/** Points in rows as near as this (mm) are compared; one farther from every point of before is not the column's. */
const NEAR = 1.5;

const NOT = FLAG.JUMP | FLAG.TRIM | FLAG.STOP | FLAG.END | FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE;
type Sewn = { objects: readonly DesignObject[]; plan: PlanData };

const columnOf = (o: DesignObject): string | null =>
  o.visible === false || o.stitch.type !== "satin" || /-rz\d+$/.test(o.id) ? null : JSON.stringify([o.thread, o.paths.map((p) => p.nodes.map((n) => n.p.map((v) => Math.round(v * 100))))]);

function points(x: Sewn): Map<string, { name: string; at: number[] }> {
  const keys = x.objects.map(columnOf), out = new Map<string, { name: string; at: number[] }>();
  for (let i = 0; i < x.plan.flags.length; i++) {
    const k = x.plan.flags[i] & NOT ? null : keys[x.plan.objects[i]];
    if (!k) continue;
    const c = out.get(k) ?? { name: x.objects[x.plan.objects[i]].name ?? "", at: [] };
    c.at.push(x.plan.coords[2 * i], x.plan.coords[2 * i + 1]);
    out.set(k, c);
  }
  return out;
}

/** The columns with a stretch sewn twice, or missing, that before was sewn once. A column drawn otherwise is not judged. */
export function countedOdd(before: Sewn, after: Sewn): { name: string; twice: number; missing: number }[] {
  const was = points(before), now = points(after), out: { name: string; twice: number; missing: number }[] = [];
  for (const [k, { name, at }] of was) {
    const got = now.get(k)?.at, n = at.length / 2;
    if (!got || n < BIT) continue;
    const cells = new Map<string, number[]>(), cell = (v: number) => Math.floor(v / NEAR);
    for (let i = 0; i < n; i++) {
      const c = `${cell(at[2 * i])},${cell(at[2 * i + 1])}`;
      const own = cells.get(c);
      if (own) own.push(i);
      else cells.set(c, [i]);
    }
    const bits = Math.floor(n / BIT), hits = new Array<number>(bits).fill(0), size = new Array<number>(bits).fill(0);
    const bit = (i: number) => Math.min(bits - 1, Math.floor(i / BIT));
    for (let i = 0; i < n; i++) size[bit(i)]++;
    for (let j = 0; j < got.length; j += 2) {
      let best = NEAR, at0 = -1;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const i of cells.get(`${cell(got[j]) + a},${cell(got[j + 1]) + b}`) ?? []) {
            const d = Math.hypot(at[2 * i] - got[j], at[2 * i + 1] - got[j + 1]);
            if (d < best) (best = d), (at0 = i);
          }
      if (at0 >= 0) hits[bit(at0)]++;
    }
    const twice = hits.filter((h, b) => h >= size[b] * TWICE).length, missing = hits.filter((h, b) => h <= size[b] * MISSING).length;
    if (twice || missing) out.push({ name, twice, missing });
  }
  return out;
}
