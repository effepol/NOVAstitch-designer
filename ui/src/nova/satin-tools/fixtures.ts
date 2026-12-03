// Module m's test shapes: a lowercase «a» as a font would give it, and its cuts.

import type { DesignObject, SubPath, Vec2 } from "../../types";
import type { Line } from "./split";

export const arc = (c: Vec2, r: number, a0: number, a1: number, n: number): Vec2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Vec2;
  });
export const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });

// A lowercase «a» (mm, y up): the stem on the right (x 8–10), the arch on top
// (a half ring round (6, 9)), the belly (a ring round (6, 3.5)) joined to the
// stem, its counter reaching almost to the stem (as in a typeface).
const BOWL_A = (Math.acos(2 / 3.5) * 180) / Math.PI; // where the belly meets the stem's left edge
export const A_OUT: Vec2[] = [
  [10, 0],
  [10, 9],
  ...arc([6, 9], 4, 0, 160, 32).slice(1),
  ...arc([6, 9], 2, 160, 0, 24),
  ...arc([6, 3.5], 3.5, BOWL_A, 360 - BOWL_A, 64),
  [8, 0],
];
export const A_HOLE: Vec2[] = arc([6, 3.5], 1.8, 0, 360, 48).slice(0, -1);
/** The «a» as an imported fill. */
export const letterA = (): DesignObject => ({
  id: "a",
  name: "a",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [ring(A_OUT), ring(A_HOLE)],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
// the cuts between belly and stem (rails rule of 02/12): one along the stem's
// flank (x = 8) from where the belly leaves it below to where it leaves it
// above, and a T from the counter to it, opening the belly
const BOWL_Y = Math.sqrt(3.5 * 3.5 - 4);
export const A_CUTS: Line[] = [
  [
    [8, 3.5 - BOWL_Y],
    [8, 3.5 + BOWL_Y],
  ],
  [
    [7.8, 3.5],
    [8, 3.5],
  ],
];


// --- m parte 3: the letters of the Architect's drawings (k, b, a, t), mm, y up ---

/** A filled shape from rings (the first is the outline, the others counters). */
export const shape = (id: string, rings: Vec2[][]): DesignObject => ({ ...letterA(), id, name: id, paths: rings.map(ring) });
const deg = (d: number) => (d * Math.PI) / 180;

// «k»: stem x 0–2; the arm goes up right from the stem's flank (y 5–7.5); the leg
// goes down right from the arm's lower edge (between (4,7) and (6,9))
export const K_OUT: Vec2[] = [
  [0, 0],
  [2, 0],
  [2, 5],
  [4, 7],
  [6.5, 0],
  [9, 0],
  [6, 9],
  [8, 11],
  [6.5, 12],
  [2, 7.5],
  [2, 14],
  [0, 14],
];
/** The two cuts: the stem's flank where the arm joins it, the arm's lower edge where the leg joins it. */
export const K_CUTS: Line[] = [
  [
    [2, 5],
    [2, 7.5],
  ],
  [
    [4, 7],
    [6, 9],
  ],
];

// «b»: stem x 0–2, y 0–14; the belly a ring round (4, 4.5), radii 4.5 and 2.5,
// its counter closed by the stem's flank (x = 2)
const bOuter = Math.acos(2 / 4.5) * (180 / Math.PI); // where the belly's outside meets x = 2
const bInner = Math.acos(2 / 2.5) * (180 / Math.PI); // where the counter meets x = 2
export const B_OUT: Vec2[] = [
  [0, 0],
  [2, 0],
  [2, 4.5 - Math.sqrt(4.5 * 4.5 - 4)],
  ...arc([4, 4.5], 4.5, 180 + bOuter, 540 - bOuter, 64).slice(1, -1),
  [2, 4.5 + Math.sqrt(4.5 * 4.5 - 4)],
  [2, 14],
  [0, 14],
];
export const B_HOLE: Vec2[] = [...arc([4, 4.5], 2.5, 180 + bInner, 540 - bInner, 40)];
/** One cut along the stem's flank, from where the belly leaves it below to where it leaves it above. */
export const B_CUTS: Line[] = [
  [
    [2, 4.5 - Math.sqrt(4.5 * 4.5 - 4)],
    [2, 4.5 + Math.sqrt(4.5 * 4.5 - 4)],
  ],
];

// «a»: stem x 8–10, y 0–9, the hook a half ring round (6, 9) on top; the belly a
// ring round (6, 3.5), radii 3.5 and 2.4, its counter closed by the stem's flank (x = 8)
const aOuter = (Math.asin(Math.sqrt(3.5 * 3.5 - 4) / 3.5) * 180) / Math.PI;
const aInner = (Math.asin(Math.sqrt(2.4 * 2.4 - 4) / 2.4) * 180) / Math.PI;
export const A3_OUT: Vec2[] = [
  [10, 0],
  [10, 9],
  ...arc([6, 9], 4, 0, 160, 32).slice(1),
  ...arc([6, 9], 2, 160, 0, 24),
  ...arc([6, 3.5], 3.5, aOuter, 360 - aOuter, 64),
  [8, 0],
];
export const A3_HOLE: Vec2[] = arc([6, 3.5], 2.4, aInner, 360 - aInner, 40);
export const A3_CUTS: Line[] = [
  [
    [8, 3.5 - Math.sqrt(3.5 * 3.5 - 4)],
    [8, 3.5 + Math.sqrt(3.5 * 3.5 - 4)],
  ],
];

// «t»: stem x 0–2 from y 14 down to 2, the tail a quarter ring round (4, 2) to the
// right; the bar y 9–11 from x −3 to 5, across the stem
export const T_OUT: Vec2[] = [
  [0, 14],
  [0, 11],
  [-3, 11],
  [-3, 9],
  [0, 9],
  ...arc([4, 2], 4, 180, 270, 24),
  [4, 0],
  ...arc([4, 2], 2, 270, 180, 16),
  [2, 9],
  [5, 9],
  [5, 11],
  [2, 11],
  [2, 14],
];
/** Cuts along the two flanks of the stem, across the bar. */
export const T_CUTS: Line[] = [
  [
    [0, 9],
    [0, 11],
  ],
  [
    [2, 9],
    [2, 11],
  ],
];
void deg;
