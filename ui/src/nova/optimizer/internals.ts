// Module r (optimizer): the internal numbers of the algorithm. Not in the panel (the human decision-maker,
// 07/12: the order of the criterion and the internal numbers are not editable), but none is a
// hidden constant: each has its name and its reason here. The user's parameters are in params.ts.

/** mm between nodes along a column (module b study, STEP). */
export const NODE_STEP = 1;

/** mm: column ends closer than this are one junction (module b study, TOL 0.9). */
export const JUNCTION_TOLERANCE = 0.9;

/** mm between the samples with which a passage is judged covered or in sight. */
export const SAMPLE_STEP = 0.1;

/**
 * mm: a stretch of a connection not covered by anything sewn later shows only if longer than this.
 * The engine's own rule (crates/core/src/assemble.rs, VISIBLE_STRETCH), so the optimizer and the
 * plan's «visible» agree.
 */
export const VISIBLE_STRETCH = 1.0;

/** Points sampled on a fill's border (mm apart) as places for its start and end and as waypoints. */
export const BORDER_STEP = 1;

/** Rounds of local search on the order (each one tries every move once); the search stops earlier when nothing improves. */
export const MAX_SEARCH_ROUNDS = 50;

/** mm: a fill's start and end are set this far inside its border. The engine follows a fill's start
 *  only when the point is inside the shape (a point on the border is outside), and then sews from it
 *  under the fill to where the rows begin (fill.rs, fill_part_from). */
export const FILL_END_INSET = 0.3;

/** Up to this many units in a block, every move is tried from every start (above: from the original order and the greedy one). */
export const SMALL_BLOCK = 12;

/**
 * The criterion as one number for the matching (which needs a single weight): trims, then jumps,
 * then millimetres in sight, then millimetres of travel. Integers (micrometres) so that the matching
 * is exact; the scales keep the order of the criterion for any embroidery that fits a hoop
 * (under 100 m of travel and 1 m in sight).
 */
export const WEIGHT = { trim: 1e13, jump: 1e10, sightPerUm: 1e3, travelPerUm: 1 } as const;

/** Engine numbers the optimizer reads but does not change (crates/core/src/assemble.rs). */
export const ENGINE = {
  /** mm: a connection longer than this, not covered later, is drawn as visible. */
  visibleConnection: 2.0,
  /** mm: running stitches of a Join link (the optimizer makes its own runs with runLength). */
  joinStitch: 2.5,
} as const;
