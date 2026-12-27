// Module q (rev 2773; the calculation and the form are module u's): the routes of a font's letters worked out beforehand and
// kept in its file, from every place to come in to every place to go out. A letter is known by its drawing (joinsKey): one
// that changed has no routes there, and they are worked out while one writes, as without them.

import type { Vec2 } from "../../../types";
import type { DivideColumn, DividedRoute } from "./divide";

/** Up by one when the places (giunte.ts, placesOf), the columns (columnsOf) or the calculation (divide.ts) change: what was
 *  worked out before no longer holds. */
export const JOINS_VERSION = 2;
/** Points in hundredths of a mm, places along a column in ten-thousandths of it. */
const [MM, PLACE] = [100, 10000];

/** One letter's routes, each thing written once: `v` the runs (x, y, then the way from point to point), `s` the steps, `r`
 *  the routes (their steps, then cuts, on, run), `q` from, to, and which route + 1, 0 for none. */
export interface JoinTable {
  v: number[][];
  s: number[][];
  r: number[][];
  q: number[];
}
/** A font's, by joinsKey. */
export type FontJoins = Readonly<Record<string, JoinTable>>;

const leftOf = (columns: readonly DivideColumn[]) => Math.min(...columns.flatMap((c) => [...c.left, ...c.right].map((p) => p[0])));

/** The letter's drawing, wherever it stands along the line. */
export function joinsKey(columns: readonly DivideColumn[]): string {
  const x = leftOf(columns);
  let [a, b] = [0x811c9dc5, 0x1b873593];
  const put = (v: number) => {
    a = Math.imul(a ^ v, 0x01000193);
    b = Math.imul(b ^ v, 0x5bd1e995);
    b ^= b >>> 13;
  };
  put(JOINS_VERSION);
  for (const c of columns) {
    put(-1);
    for (const side of [c.left, c.right])
      for (const p of side) {
        put(Math.round((p[0] - x) * 1000 + 0.137));
        put(Math.round(p[1] * 1000 + 0.137));
      }
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const numbers = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => Number.isFinite(x));
const lists = (v: unknown): v is number[][] => Array.isArray(v) && v.every(numbers);

/** As a font's file has them; undefined: it has none, or of another version. What is wrong in one letter is left out. */
export function fontJoins(v: unknown): FontJoins | undefined {
  const { version, letters } = (v && typeof v === "object" ? v : {}) as { version?: unknown; letters?: unknown };
  if (version !== JOINS_VERSION || !letters || typeof letters !== "object") return undefined;
  const good = Object.entries(letters).filter(([, t]) => t && typeof t === "object" && lists((t as JoinTable).v) && lists((t as JoinTable).s) && lists((t as JoinTable).r) && numbers((t as JoinTable).q));
  return good.length ? (Object.fromEntries(good) as FontJoins) : undefined;
}

/** The point at a place (0–1) along the middle of a column. */
function alongOf({ left, right }: DivideColumn): (at: number) => Vec2 {
  const mid = left.map((l, i): Vec2 => [(l[0] + right[i][0]) / 2, (l[1] + right[i][1]) / 2]);
  const far = [0];
  for (let i = 1; i < mid.length; i++) far.push(far[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  return (at) => {
    const x = at * far[far.length - 1];
    let i = 1;
    while (i < mid.length - 1 && far[i] < x) i++;
    const t = Math.max(0, Math.min(1, (x - far[i - 1]) / (far[i] - far[i - 1] || 1)));
    return [mid[i - 1][0] + (mid[i][0] - mid[i - 1][0]) * t, mid[i - 1][1] + (mid[i][1] - mid[i - 1][1]) * t];
  };
}

/** The routes by "from,to" (the places of placesOf); null: that pair has none. Undefined: the table is not a right one. */
export function readJoins(columns: readonly DivideColumn[], t: JoinTable): Map<string, DividedRoute | null> | undefined {
  const x = leftOf(columns);
  const along = columns.map(alongOf);
  const lineOf = (i: number): Vec2[] => {
    const out: Vec2[] = [];
    let p: Vec2 = [0, 0];
    for (let k = 0; k < t.v[i].length; k += 2) {
      p = [p[0] + t.v[i][k], p[1] + t.v[i][k + 1]];
      out.push([p[0] / MM + x, p[1] / MM]);
    }
    return out;
  };
  const routeOf = (l: number[]): DividedRoute => {
    const m = l.length - 3;
    const joints: DividedRoute["joints"] = [];
    const steps = l.slice(0, m).map((k, i): DividedRoute["steps"][number] => {
      const [c, from, to, pairs, start, end, via, after, mm] = t.s[k];
      const at: [number, number] = from < 0 ? [0, 1] : [from / PLACE, to / PLACE];
      const point = (z: number) => (z < 0 ? along[c](at[-1 - z]) : lineOf(z)[0]);
      if (pairs >> 2) joints.push({ step: i, end: "from", pairs: pairs >> 2 });
      if (pairs & 3) joints.push({ step: i, end: "to", pairs: pairs & 3 });
      return {
        object: columns[c].id,
        start: point(start),
        end: point(end),
        ...(via >= 0 ? { via: lineOf(via) } : {}),
        ...(from >= 0 ? { span: { from: along[c](at[0]), to: along[c](at[1]) }, at } : {}),
        ...(after !== undefined ? { hop: { after, mm: mm / MM } } : {}),
      };
    });
    return { steps, joints, cuts: l[m], on: l[m + 1], run: l[m + 2] / MM, turned: [] };
  };
  try {
    const routes = t.r.map(routeOf);
    const out = new Map<string, DividedRoute | null>();
    for (let i = 0; i < t.q.length; i += 3) {
      const route = t.q[i + 2] ? routes[t.q[i + 2] - 1] : null;
      if (route === undefined) return undefined;
      out.set(`${t.q[i]},${t.q[i + 1]}`, route);
    }
    return out;
  } catch {
    return undefined;
  }
}
