// Module q (B139, B153): what of a font's letters is to be worked out beforehand (prepare.ts), and which tables its file takes.

import type { EmbroideryFont } from "../../../lib/fonts";
import type { DesignObject, Vec2 } from "../../../types";
import { placesOf } from "../../optimizer/giunte";
import { groupParts } from "../../optimizer/gruppo";
import { endsOf } from "../rtl";
import { columnsOf } from "./columns";
import type { DivideColumn } from "./divide";
import { piecesOf } from "./hand";
import { joinsKey, type FontJoins, type JoinTable } from "./joins";
import type { Shape } from "./prepare";

/** The columns a letter may have, as for the letterings (joined.ts). */
const COLUMNS = 12;

const sizeOf = ({ left, right }: DivideColumn) => {
  const [x, y] = [0, 1].map((k) => [...left, ...right].map((p) => p[k]));
  return Math.hypot(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y));
};

/** A letter's shapes: whole; and, when it has one dot or accent of one column, its body alone. */
export function shapesOf(pieces: DesignObject[], start: Vec2 | null, end: Vec2 | null): Shape[] {
  const columns = columnsOf(pieces, COLUMNS);
  if (!columns) return [];
  const parts = groupParts(pieces);
  const of = columns.map((c) => parts.get(c.id));
  const n = new Set(of).size;
  if (n === 1) return [{ key: joinsKey(columns), columns, start, end }];
  if (n > 2) return [];
  const sign = columns.filter((_, i) => of.filter((x) => x === of[i]).length === 1).sort((a, b) => sizeOf(a) - sizeOf(b))[0];
  if (!sign) return [];
  const body = columns.filter((c) => c !== sign);
  return [
    { key: joinsKey(columns), columns, start, end, on: body.map((c) => c.id) },
    { key: joinsKey(body), columns: body, start, end },
  ];
}

/** The shapes of a font's letters, by letter: only the letters that have some. */
export async function fontShapes(font: Pick<EmbroideryFont, "names" | "glyph">): Promise<Map<string, Shape[]>> {
  const out = new Map<string, Shape[]>();
  for (const name of font.names) {
    const g = await font.glyph(name);
    const pieces = g ? piecesOf(g.objects) : [];
    if (!g || !pieces.length) continue;
    const shapes = shapesOf(pieces, endsOf(pieces[0])?.[0] ?? null, endsOf(pieces[pieces.length - 1])?.[1] ?? null);
    if (shapes.length) out.set(name, shapes);
  }
  return out;
}

/** The tables these letters need, of the ones there are; and how many letters have all theirs. */
export function tablesFor(letters: ReadonlyMap<string, Shape[]>, have: FontJoins): { joins: FontJoins; ready: number; missing: Shape[] } {
  const joins: Record<string, JoinTable> = {};
  const missing = new Map<string, Shape>();
  let ready = 0;
  for (const shapes of letters.values()) {
    for (const s of shapes) {
      if (Object.hasOwn(have, s.key)) joins[s.key] = have[s.key];
      else missing.set(s.key, s);
    }
    if (shapes.every((s) => Object.hasOwn(have, s.key))) ready++;
  }
  // the shortest to work out first
  const work = new Map([...missing.values()].map((x) => [x, shapeWork(x)]));
  return { joins, ready, missing: [...work.keys()].sort((a, b) => work.get(a)! - work.get(b)!) };
}

/** How long a shape takes beside the others, about: every place to every other, on every column. */
export const shapeWork = ({ columns }: Shape): number => columns.length * placesOf(columns).length ** 2;
