// Module q, Varietà Creator: every value that is a choice, in one place. The
// three thresholds of the warnings are approved by the decisore umano (rev
// 2365): warnings only, a preset is saved all the same.

/** A stitch shorter than this is said (mm). */
export const SHORT = 1;
/** A stitch longer than this is said (mm). */
export const LONG = 7;
/** Needle points of neighbouring rows this close (mm) are one under the other… */
export const GROOVE_NEAR = 0.3;
/** …and this many rows in a line make a groove. */
export const GROOVE_ROWS = 3;

/** Dragging goes by this share of the sequence; with Shift, by FINE. */
export const SNAP = 0.05;
export const FINE = 0.01;

/** A new variety starts from these. */
export const NEW_LENGTH = 4;
export const NEW_SHIFTS = [0, 0.5];
/** «Casuale» turned on. */
export const NEW_LENGTH_RANGE: [number, number] = [2.5, 4.5];
export const NEW_SHIFT_RANGE: [number, number] = [0, 1];

/** The sample sewn by the engine: size, distance between the rows, angle. Never in the preset. */
export interface Sample {
  width: number;
  height: number;
  spacing: number;
  angle: number;
}
export const SAMPLES: Record<"fill" | "satin", Sample> = {
  fill: { width: 24, height: 16, spacing: 1, angle: 0 },
  satin: { width: 24, height: 12, spacing: 1, angle: 0 },
};
