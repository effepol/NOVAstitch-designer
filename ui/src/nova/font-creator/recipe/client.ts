// Module q (B55, PR 5): the recipes of a font in their worker; Stop ends it at once. The tests give their own.

import type { fontRecipes, Kept, RecipeInput } from "./fontRecipes";

type Result = Awaited<ReturnType<typeof fontRecipes>>;
export type RecipeRunner = (input: RecipeInput, kept: Kept, signal: AbortSignal, onProgress: (total: number) => void) => Promise<Result>;

export const recipesInWorker: RecipeRunner = (input, kept, signal, onProgress) => {
  const w = new Worker(new URL("./recipe.worker.ts", import.meta.url), { type: "module" });
  return new Promise<Result>((resolve, reject) => {
    const stop = () => reject(new DOMException("stopped", "AbortError"));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    w.onmessage = (e: MessageEvent<{ progress: number } | { ok: true; result: Result } | { ok: false; error: string }>) => {
      const m = e.data;
      if ("progress" in m) onProgress(m.progress);
      else if (m.ok) resolve(m.result);
      else reject(new Error(m.error));
    };
    w.onerror = (e) => reject(new Error(e.message || "the worker of the recipes stopped"));
    w.postMessage({ input, kept });
  }).finally(() => w.terminate());
};
