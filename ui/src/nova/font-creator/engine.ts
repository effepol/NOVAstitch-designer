// Module k (Font Creator): what the Font Creator asks of the stitch engine.
// In the app the engine's worker (engine/client.ts); in the tests the same
// WebAssembly engine called directly.

import type { PlanData, StitchDocument } from "../../types";

export interface FontEngine {
  exportSvg(doc: StitchDocument): Promise<string>;
  importSvg(text: string): Promise<{ document: StitchDocument; warnings: string[] }>;
  importEmbroidery(bytes: Uint8Array, fileName: string): Promise<StitchDocument>;
  plan(doc: StitchDocument): Promise<PlanData>;
  /** A design as an embroidery file ("dst", "pes"…). */
  export(doc: StitchDocument, format: string): Promise<Uint8Array>;
}

// NOVAstitch (module 0, B152): engine.plan is the canvas's own: a newer request takes the place of the one waiting, which
// is then never answered («superseded»). The lettering asks for many plans at once and needs them all: here one after the
// other, in a lane of their own, so none is lost and none takes the canvas's place.
let last: Promise<unknown> = Promise.resolve();
function inTurn<T>(ask: () => Promise<T>): Promise<T> {
  const mine = last.then(ask, ask);
  last = mine.catch(() => {});
  return mine;
}

/** The app's engine (loaded only when asked: the tests have no worker). */
export async function appEngine(): Promise<FontEngine> {
  const { engine } = await import("../../engine/client");
  return {
    exportSvg: (doc) => engine.exportSvg(doc),
    importSvg: (text) => engine.importSvg(text),
    importEmbroidery: (bytes, name) => engine.importEmbroidery(bytes, name),
    plan: (doc) => inTurn(() => engine.planLatest("k.fonts", doc)),
    export: (doc, format) => engine.export(doc, format),
  };
}
