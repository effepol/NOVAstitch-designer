// Module r, rev 2681, 2688 and 2706: the letters with a filling stay as they are drawn. Module q's isFilled says so of a letter
// whose pieces all lie in its satins; with one line out of them (a small line beside the letter, a filling that reaches the
// outside) it says no, and the route took hundreds of the letter's pieces apart. Here the letter is asked again, for the
// route alone: how a letter is written stays module q's.
//
// A letter is held when one of the three holds, for the pieces the machine sews:
// 1. it has satins and an area filled as large as the letter: its diagonal more than AREA of the letter's. A small figure
//    filled inside an empty letter is not a filling. Measured, at 10, 15, 20 and 25 cm: from 0.63 up the filled letters,
//    up to 0.42 the empty ones with a figure;
// 2. the lines in sight closed between its borders (a satin on all four sides), a line sewn twice in the same place
//    counted once, are more than CLOSED times the letter's diagonal: where a filling lies. Measured: the fonts filled with
//    lines from 3.3 up, at every size; the others up to 1.4;
// 3. the lines in sight, all of them, are more than SIGHT times the diagonal: a filling without borders all around.
//    Measured: from 5.2 up; letters 4 mm tall drawn with lines, not filled, up to 4.0.

import type { DesignObject, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinRailsOnce } from "../core/railsOnce";
import { distToRings, insideRings } from "./cover";

/** An area filled whose diagonal is beyond this part of the letter's: a filling. */
const AREA = 0.5;
/** Lines closed between the borders beyond this many diagonals of the letter: a filling. */
const CLOSED = 2;
/** Lines in sight beyond this many diagonals of the letter: a filling. */
const SIGHT = 5;
/** The lines are looked at every 1/STEPS of the diagonal; what is closed is counted in places 1/PLACES of it wide. */
const STEPS = 150;
const PLACES = 60;
/** Lines are flattened within this (mm). */
const FLAT_LINE = 0.1;
/** A line this near a border's edge (mm) is under it, as for isFilled. */
const EDGE = 0.3;

type Box = [number, number, number, number];
const around = (b: Box, c: readonly number[]): Box => [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])];
const NOWHERE: Box = [Infinity, Infinity, -Infinity, -Infinity];
const diagonalOf = (b: Box) => (b[2] >= b[0] ? Math.hypot(b[2] - b[0], b[3] - b[1]) : 0);
const boxOf = (o: DesignObject) => o.paths.flatMap((p) => flattenSubPath(p, FLAT_LINE)).reduce<Box>((b, [x, y]) => around(b, [x, y, x, y]), NOWHERE);
const length = (line: Vec2[]) => line.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - line[i][0], q[1] - line[i][1]), 0);

/** Whether a letter's objects make a filling by one of the three rules above. */
export function hasFilling(letter: readonly DesignObject[]): boolean {
  const sewn = letter.filter((o) => o.visible !== false);
  const has = (type: DesignObject["stitch"]["type"]) => sewn.some((o) => o.stitch.type === type);
  if (has("fill") && has("satin")) {
    const letterBox = sewn.map(boxOf).reduce<Box>(around, NOWHERE);
    if (sewn.some((o) => o.stitch.type === "fill" && diagonalOf(boxOf(o)) > AREA * diagonalOf(letterBox))) return true;
  }
  if (!has("running")) return false;
  const borders = sewn.flatMap((o) => {
    const rails = satinRailsOnce(o);
    if (!rails) return [];
    const ring: Vec2[] = [...rails[0], ...[...rails[1]].reverse()];
    return [{ ring, box: ring.reduce<Box>((b, [x, y]) => around(b, [x, y, x, y]), NOWHERE) }];
  });
  if (!borders.length) return false;
  const all = borders.reduce<Box>((b, { box }) => around(b, box), NOWHERE);
  const diagonal = Math.hypot(all[2] - all[0], all[3] - all[1]);
  const lines = sewn.filter((o) => o.stitch.type === "running" && o.paths.length).map((o) => flattenSubPath(o.paths[0], FLAT_LINE));
  // not even all the lines together are enough: nothing to look at
  if (!(diagonal > 0) || lines.reduce((sum, l) => sum + length(l), 0) <= CLOSED * diagonal) return false;

  const under = (p: Vec2) => borders.some(({ ring, box }) => p[0] >= box[0] - EDGE && p[0] <= box[2] + EDGE && p[1] >= box[1] - EDGE && p[1] <= box[3] + EDGE && (insideRings([ring], p) || distToRings([ring], p) <= EDGE));
  /** A border on the way from p in this direction. */
  const meets = (p: Vec2, [dx, dy]: Vec2) =>
    borders.some(({ ring, box }) => {
      if (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? box[2] < p[0] : box[0] > p[0]) : dy > 0 ? box[3] < p[1] : box[1] > p[1]) return false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const ex = ring[i][0] - ring[j][0], ey = ring[i][1] - ring[j][1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const wx = ring[j][0] - p[0], wy = ring[j][1] - p[1], u = (wx * dy - wy * dx) / den;
        if (u >= 0 && u <= 1 && (wx * ey - wy * ex) / den > 0) return true;
      }
      return false;
    });
  // the four directions lean a little, not to run along a straight side
  const sides: Vec2[] = [[1, 0.013], [-1, 0.017], [0.011, 1], [0.019, -1]];
  const place = diagonal / PLACES, seen = new Set<string>();
  let sight = 0, closed = 0;
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil((l * STEPS) / diagonal);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, p: Vec2 = [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])];
        if (under(p)) continue;
        sight += l / n;
        if (sight > SIGHT * diagonal) return true;
        const key = `${Math.floor(p[0] / place)},${Math.floor(p[1] / place)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (sides.every((d) => meets(p, d)) && ++closed > CLOSED * PLACES) return true;
      }
    }
  return false;
}
