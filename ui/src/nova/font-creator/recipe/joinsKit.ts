// Module q (B152): for the tests, a letter's routes as a font's table has them, some of its places only.

import type { EmbroideryGlyph } from "../../../lib/fonts";
import type { DesignObject } from "../../../types";
import { placesOf } from "../../optimizer/giunte";
import { columnsOf } from "./columns";
import { DIVIDE_LIVE, prepareLetter, type DivideColumn } from "./divide";
import { joinsKey, writeJoins, type JoinTable } from "./joins";
import { piecesOf } from "./hand";

/** The letter's columns, and its routes from the ends and the middle of every column to each other, as a font has them. */
const tables = new Map<string, JoinTable>();
export function shapeOf(objects: DesignObject[]): { columns: DivideColumn[]; table: JoinTable } {
  const columns = columnsOf(objects)!;
  const key = joinsKey(columns);
  if (!tables.has(key)) {
    const [points, ask] = [placesOf(columns), prepareLetter(columns, DIVIDE_LIVE)];
    let n = 0;
    const some = columns.flatMap((c) => {
      const [first, last] = [n, (n += placesOf([c]).length) - 1];
      return [first, (first + last) >> 1, last];
    });
    tables.set(key, writeJoins(columns, new Map(some.flatMap((i) => some.map((j) => [`${i},${j}`, ask(points[i], points[j]).route] as const)))));
  }
  return { columns, table: tables.get(key)! };
}

/** These letters of a font of the program, as if its file had their routes. */
export function withJoins(glyphs: readonly EmbroideryGlyph[]): void {
  const joins = Object.fromEntries(glyphs.map((g) => shapeOf(piecesOf(g.objects))).map(({ columns, table }) => [joinsKey(columns), table]));
  for (const g of glyphs) g.joins = joins;
}
