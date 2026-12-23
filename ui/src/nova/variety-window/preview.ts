// Module q: a variety tried on the object while the pointer is on it. Only the
// stitches shown change: the design, its undo steps and «not saved» are never
// touched. The latest one asked wins; one at a time goes to the engine.

import type { PlanData, StitchDocument } from "../../types";

export interface PreviewIO {
  doc(): StitchDocument;
  /** The stitches shown now. */
  shown(): PlanData | null;
  show(p: PlanData | null): void;
  /** The design's own stitches, when they are known. */
  own(doc: StitchDocument): PlanData | undefined;
  plan(doc: StitchDocument): Promise<PlanData>;
}

export interface Preview {
  /** Show the design as `change` would make it. */
  show(change: (doc: StitchDocument) => StitchDocument): void;
  /** Back to the design's own stitches. */
  back(): void;
  /** Make the change for real: what is shown stays until the program has sewn it. */
  settle(change: () => void): void;
}

export function createPreview(io: PreviewIO): Preview {
  let wanted: ((doc: StitchDocument) => StitchDocument) | null = null;
  let running = false;
  let mine: PlanData | null = null;
  let before: PlanData | null = null;

  const back = () => {
    wanted = null;
    // stitches made since by the program are newer: they stay
    if (mine && io.shown() === mine) io.show(io.own(io.doc()) ?? before);
    mine = before = null;
  };
  const run = async () => {
    if (running) return;
    running = true;
    while (wanted) {
      const change = wanted;
      const doc = io.doc();
      try {
        const next = change(doc);
        const plan = next === doc ? null : await io.plan(next);
        if (wanted !== change) continue;
        if (io.doc() !== doc) wanted = null;
        else if (!plan) back();
        else {
          if (!mine || io.shown() !== mine) before = io.shown();
          mine = plan;
          io.show(plan);
          wanted = null;
        }
      } catch (e) {
        console.error("nova: variety preview", e);
        if (wanted === change) back();
      }
    }
    running = false;
  };
  return {
    show(change) {
      wanted = change;
      void run();
    },
    back,
    settle(change) {
      wanted = null;
      const doc = io.doc();
      change();
      if (io.doc() === doc) back();
      else mine = before = null;
    },
  };
}
