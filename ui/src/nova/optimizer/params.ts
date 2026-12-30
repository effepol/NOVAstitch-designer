// Module r (optimizer): the parameters the user can choose (the human decision-maker, 07/12; field names agreed
// with module a, contract rev 1888). The values live in doc.nova.optimizer (phase 2) and start from
// the NOVAstitch preset below. r has no thresholds of its own (contract rev 1896): it uses the
// machine's «Sew straight up to» (machine.sewThrough, 3 mm) and «Trim jumps over» (machine.trimDistance,
// 10 mm), and each object's «Minimum jump» (minJump), as they are (graph.ts, Model).

export type ManualSE = "ask" | "keep" | "override";
export type AfterEdit = "ask" | "reoptimize" | "follow";
export type ColorOrder = "keep" | "may";

export interface OptimizerParams {
  /** Hidden runs under what is sewn later. */
  hiddenRuns: boolean;
  /** mm: stitch length of the runs and connections the optimizer makes. */
  runLength: number;
  /** mm: a run under a fill keeps this far from its border (strada A: where it can, as prudence; rev 1986). */
  fillMargin: number;
  /** mm: the narrowest satin column that covers a run (nova.optimizer.coverMinWidth; rev 2051: no more options.coverMinWidth). */
  coverMinWidth: number;
  /** Starts and ends set by hand. */
  manualSE: ManualSE;
  /** After an edit to an optimized group (used by the commands, phase 2). */
  afterEdit: AfterEdit;
  /** The order of the colours: kept, or may change if no colour change is added. */
  colorOrder: ColorOrder;
  /** mm: along a column, how often the route may stop, sew something else and come back (rev 3025). Absent: VISIT_STEP. */
  visitStep?: number;
}

/** The NOVAstitch preset. */
export const PRESET: Readonly<OptimizerParams> = Object.freeze({
  hiddenRuns: true,
  runLength: 2.5,
  fillMargin: 1,
  coverMinWidth: 1.5,
  manualSE: "ask",
  afterEdit: "ask",
  colorOrder: "keep",
});

export const PRESET_ID = { id: "novastitch.r", rev: 2 } as const;

/**
 * The base of nova.optimizer.thresholds.overMax (mm, the standard's; rev 1928, 1989): straight stitch over what is
 * already sewn allowed up to this, in one line. A design without it: this.
 */
export const OVER_MAX = 1;

/** The base of nova.optimizer.visitStep (mm; rev 3025, 3028) and the values allowed. A design without it: this. */
export const VISIT_STEP = 1, VISIT_STEP_MAX = 5;

/** The preset with the given values over it. */
export const withDefaults = (
  p: Partial<OptimizerParams> = {},
): OptimizerParams => ({ ...PRESET, ...p });

/** The search «Ottimizza disegno» runs with in the program: the rounds and the walks tried in each. One definition (board
 *  B65) for the program, its bench and its tests: ROUNDS_BASE and TRIES_BASE of stradaA.ts are another, smaller search. */
export const PROGRAM_SEARCH = { rounds: 150, tries: 400 };
