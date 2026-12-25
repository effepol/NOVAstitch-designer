/// <reference lib="webworker" />
// Module q (B55, PR 5): the recipes of a font off the main thread, with the optimizer's engine (as stradaA.worker.ts).
import init from "../../../wasm/pkg/filum_wasm.js";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { fontRecipes, type Kept, type RecipeInput } from "./fontRecipes";

const ready = init().then(() => optimizerEngine());

self.onmessage = async (e: MessageEvent<{ input: RecipeInput; kept: Kept }>) => {
  try {
    const result = await fontRecipes(e.data.input, await ready, e.data.kept, (progress) => self.postMessage({ progress }));
    self.postMessage({ ok: true, result });
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
