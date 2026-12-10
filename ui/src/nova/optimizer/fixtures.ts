// Module r: pieces for the tests, built by hand (millimetres).

import type { Vec2 } from "../../types";
import { thresholdsOf, type Machine, type Model, type Piece } from "./graph";
import { withDefaults, type OptimizerParams } from "./params";

/** A square fill with its corner at (x, y). */
export const square = (id: string, x: number, y: number, size: number, spool = "a", more: Partial<Piece> = {}): Piece => ({
  id,
  kind: "fill",
  spool,
  rings: [
    [
      [x, y],
      [x + size, y],
      [x + size, y + size],
      [x, y + size],
    ],
  ],
  ...more,
});

/** A straight satin column from a to b, `width` mm wide, a rung every mm. */
export function column(id: string, a: Vec2, b: Vec2, width: number, spool = "a", more: Partial<Piece> = {}): Piece {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(2, Math.round(len) + 1);
  const nx = -(b[1] - a[1]) / len;
  const ny = (b[0] - a[0]) / len;
  const r0: Vec2[] = [];
  const r1: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const m: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    r0.push([m[0] + (nx * width) / 2, m[1] + (ny * width) / 2]);
    r1.push([m[0] - (nx * width) / 2, m[1] - (ny * width) / 2]);
  }
  return { id, kind: "satin", spool, rails: [r0, r1], ...more };
}

/** A model; the machine's thresholds at their defaults (3 mm and 10 mm) unless given. */
export const model = (pieces: Piece[], params: Partial<OptimizerParams> = {}, machine: Machine = {}): Model => ({ pieces, ...thresholdsOf(machine), params: withDefaults(params) });

/** A copy that shares nothing with the original (to check a piece is left untouched). */
export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
