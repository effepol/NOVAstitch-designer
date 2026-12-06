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

/** The app's engine (loaded only when asked: the tests have no worker). */
export async function appEngine(): Promise<FontEngine> {
  const { engine } = await import("../../engine/client");
  return {
    exportSvg: (doc) => engine.exportSvg(doc),
    importSvg: (text) => engine.importSvg(text),
    importEmbroidery: (bytes, name) => engine.importEmbroidery(bytes, name),
    plan: (doc) => engine.plan(doc),
    export: (doc, format) => engine.export(doc, format),
  };
}
