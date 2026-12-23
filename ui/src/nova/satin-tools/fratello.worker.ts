/// <reference lib="webworker" />
// Module m: the «fratello minore» off the main thread (rev 2219–2220), with its own engine (the same wasm as the app's
// worker, as strada A's worker): the group alone in, the group with the brother's route out (null: today's stays).
import init, { StitchEngine, visitShape, visitStarts } from "../../wasm/pkg/filum_wasm.js";
import type { StitchDocument } from "../../types";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import { setLanguage, type Language } from "../core/i18n";
import { brotherDoc } from "./fratello";

let eng: StradaAEngine | null = null;
const ready = init().then(() => {
  // rev 2326 point c: the engine's visitStarts (a free function of the wasm) next to the engine's methods, as strada A's worker
  eng = Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts, visitShape });
});

self.onmessage = async (e: MessageEvent<{ n: number; doc: StitchDocument; group: string; lang: Language }>) => {
  const { n, doc, group, lang } = e.data;
  try {
    await ready;
    // the links' names in the user's language
    setLanguage(lang);
    self.postMessage({ n, ok: true, doc: brotherDoc(doc, group, eng!) });
  } catch (err) {
    self.postMessage({ n, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
