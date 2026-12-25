/// <reference lib="webworker" />
// Module q (B55, PR 5): the recipes of a font off the main thread, with the optimizer's engine (as stradaA.worker.ts).
import init from "../../../wasm/pkg/filum_wasm.js";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { fontRecipes, prepareLetter, type Kept, type Part, type RecipeInput, type Routes } from "./fontRecipes";

export type Ask = { input: RecipeInput } & ({ prepare: string; part: Part; known: Routes } | { kept: Kept });
export type Answer = { progress: number } | { prepared: Awaited<ReturnType<typeof prepareLetter>> } | { result: Awaited<ReturnType<typeof fontRecipes>> } | { error: string };

const ready = init().then(() => optimizerEngine());
const say = (a: Answer) => self.postMessage(a);

self.onmessage = async (e: MessageEvent<Ask>) => {
  const ask = e.data;
  try {
    if ("prepare" in ask) say({ prepared: await prepareLetter(ask.input, ask.prepare, await ready, ask.part, ask.known) });
    else say({ result: await fontRecipes(ask.input, await ready, ask.kept, (progress) => say({ progress })) });
  } catch (err) {
    say({ error: err instanceof Error ? err.message : String(err) });
  }
};
