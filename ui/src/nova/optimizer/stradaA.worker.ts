/// <reference lib="webworker" />
// Module r: strada A off the main thread, with its own engine (the same wasm as the app's worker), so the engine's
// calls it needs are sync: satinCentre for the rows, plan for the candidates (stradaAEngine.ts).
import init from "../../wasm/pkg/filum_wasm.js";
import { optimizerEngine } from "./optimizerEngine";
import type { StitchDocument } from "../../types";
import type { AuthorLetters } from "./lettereAutore";
import type { StradaAParams } from "./stradaA";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { setLanguage, type Language } from "../core/i18n";

let eng: StradaAEngine | null = null;
const ready = init().then(() => {
  // rev 2326 point c: the engine's visitStarts (a free function of the wasm) next to the engine's methods
  eng = optimizerEngine();
});

self.onmessage = async (e: MessageEvent<{ doc: StitchDocument; params: StradaAParams; authors?: AuthorLetters; lang?: Language }>) => {
  try {
    await ready;
    // the passages' names in the user's language (its own i18n starts in English)
    if (e.data.lang) setLanguage(e.data.lang);
    // rev 2209: the progress as messages of their own, { progress }, without «ok»; the answer stays as it was
    const params: StradaAParams = { ...e.data.params, onProgress: (progress) => self.postMessage({ progress }) };
    self.postMessage(stradaAAnswer(eng!, { doc: e.data.doc, params, authors: e.data.authors }));
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
