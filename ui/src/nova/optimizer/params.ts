// Module r (optimizer): the parameters the user can choose (Signor Poletti, 07/12; field names agreed
// with module a, contract rev 1888). The values live in doc.nova.optimizer (phase 2) and start from
// the NOVAstitch preset below. The trim threshold is not here: it is the machine's «Trim jumps over»
// (machine.trimDistance) and each object's «Minimum jump» (minJump), as they are.

export type ManualSE = "ask" | "keep" | "override";
export type AfterEdit = "ask" | "reoptimize" | "follow";
export type ColorOrder = "keep" | "may";

export interface OptimizerParams {
  /** mm: the longest straight running connection in sight; longer, a trim. */
  linkMax: number;
  /** Hidden runs under what is sewn later. */
  hiddenRuns: boolean;
  /** mm: stitch length of the runs and connections the optimizer makes. */
  runLength: number;
  /** mm: a run under a fill keeps this far from its border. */
  fillMargin: number;
  /** mm: the narrowest satin column that covers a run (options.coverMinWidth). */
  coverMinWidth: number;
  /** Starts and ends set by hand. */
  manualSE: ManualSE;
  /** After an edit to an optimized group (used by the commands, phase 2). */
  afterEdit: AfterEdit;
  /** The order of the colours: kept, or may change if no colour change is added. */
  colorOrder: ColorOrder;
}

/** The NOVAstitch preset. */
export const PRESET: Readonly<OptimizerParams> = Object.freeze({
  linkMax: 3,
  hiddenRuns: true,
  runLength: 2.5,
  fillMargin: 1,
  coverMinWidth: 1.5,
  manualSE: "ask",
  afterEdit: "ask",
  colorOrder: "keep",
});

export const PRESET_ID = { id: "novastitch.r", rev: 1 } as const;

/** The preset with the given values over it. */
export const withDefaults = (p: Partial<OptimizerParams> = {}): OptimizerParams => ({ ...PRESET, ...p });
