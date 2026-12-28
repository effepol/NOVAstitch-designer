// Module q (rev 2773; the calculation and the form are module u's): the routes of a font's letters worked out beforehand and
// kept in its file, from every place to come in to every place to go out. A letter is known by its drawing (joinsKey): one
// that changed has no routes there, and is sewn as its font says: nothing is worked out while one writes (B152).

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
/** As the font's file has them: the version, and the letters' tables as JSON, gzip, base64. */
export interface PackedJoins {
  version: number;
  letters: string;
}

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

const through = async (bytes: Uint8Array, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(by)).arrayBuffer());

export async function packJoins(joins: FontJoins): Promise<PackedJoins> {
  const bytes = await through(new TextEncoder().encode(JSON.stringify(joins)), new CompressionStream("gzip"));
  let letters = "";
  for (let i = 0; i < bytes.length; i += 0x8000) letters += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { version: JOINS_VERSION, letters: btoa(letters) };
}

/** As a font's file has them; undefined: it has none, of another version, or not readable. */
export async function fontJoins(v: unknown): Promise<FontJoins | undefined> {
  const { version, letters } = (v && typeof v === "object" ? v : {}) as Partial<PackedJoins>;
  if (version !== JOINS_VERSION || typeof letters !== "string") return undefined;
  try {
    const joins: unknown = JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(letters), (c) => c.charCodeAt(0)), new DecompressionStream("gzip"))));
    return joins && typeof joins === "object" && !Array.isArray(joins) ? (joins as FontJoins) : undefined;
  } catch {
    return undefined;
  }
}

const numbers = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => Number.isFinite(x));
const lists = (v: unknown): v is number[][] => Array.isArray(v) && v.every(numbers);
/** The table of these columns; undefined: the font has none for them, or it is not a right one. */
export function tableOf(joins: FontJoins, columns: readonly DivideColumn[]): JoinTable | undefined {
  const t = Object.hasOwn(joins, joinsKey(columns)) ? joins[joinsKey(columns)] : undefined;
  return t && lists(t.v) && lists(t.s) && lists(t.r) && numbers(t.q) ? t : undefined;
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

/** The routes as a font's file keeps them. */
export function writeJoins(columns: readonly DivideColumn[], routes: ReadonlyMap<string, DividedRoute | null>): JoinTable {
  const x = leftOf(columns);
  const along = columns.map(alongOf);
  const pool = () => {
    const [list, at] = [[] as number[][], new Map<string, number>()];
    const put = (l: number[]) => {
      const k = l.join();
      if (!at.has(k)) at.set(k, list.push(l) - 1);
      return at.get(k)!;
    };
    return { list, put };
  };
  const [v, s, r] = [pool(), pool(), pool()];
  const line = (l: readonly Vec2[]) => {
    let [px, py] = [0, 0];
    return v.put(
      l.flatMap((p) => {
        const [a, b] = [Math.round((p[0] - x) * MM), Math.round(p[1] * MM)];
        const step = [a - px, b - py];
        [px, py] = [a, b];
        return step;
      }),
    );
  };
  const q = [...routes].flatMap(([pair, route]) => {
    const [i, j] = pair.split(",").map(Number);
    if (!route) return [i, j, 0];
    const steps = route.steps.map((t, n) => {
      const c = columns.findIndex((z) => z.id === t.object);
      const [from, to] = t.at ?? [0, 1];
      const pairs = (end: "from" | "to") => route.joints.find((z) => z.step === n && z.end === end)?.pairs ?? 0;
      // one of the two heads of the stretch, or a point of its own
      const point = (p: Vec2) => {
        const k = [from, to].findIndex((z) => Math.hypot(along[c](z)[0] - p[0], along[c](z)[1] - p[1]) < 0.004);
        return k < 0 ? line([p]) : -1 - k;
      };
      return s.put([c, t.at ? Math.round(from * PLACE) : -1, Math.round(to * PLACE), pairs("from") * 4 + pairs("to"), point(t.start), point(t.end), t.via ? line(t.via) : -1, ...(t.hop ? [t.hop.after, Math.round(t.hop.mm * MM)] : [])]);
    });
    return [i, j, r.put([...steps, route.cuts, route.on, Math.round(route.run * MM)]) + 1];
  });
  return { v: v.list, s: s.list, r: r.list, q };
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
