// Module q (B55, PR 5): the recipes of a font in their workers: the letters computed ahead side by side, then the whole
// font in one of them, that finds nearly everything ready. How many workers, and which ends first, changes the time and
// never the recipes. Stop ends them at once. The tests give their own.

import { lettersToPrepare, type fontRecipes, type Kept, type RecipeInput } from "./fontRecipes";
import type { Answer, Ask } from "./recipe.worker";

type Result = Awaited<ReturnType<typeof fontRecipes>>;
export type RecipeRunner = (input: RecipeInput, kept: Kept, signal: AbortSignal, onProgress: (total: number) => void) => Promise<Result>;

/** One core is left to the window; more than this many engines take memory for little. */
const MOST = 6;
/** How much of the bar the letters computed ahead take. */
const AHEAD = 0.9;

type Port = Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<Answer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };

/** `open`: a new worker; `cores`: the computer's. */
export function recipeRunner(open: () => Port, cores: () => number): RecipeRunner {
  return async (input, kept, signal, onProgress) => {
    const workers: Port[] = [];
    let fail: (e: unknown) => void = () => {};
    const failed = new Promise<never>((_, reject) => (fail = reject));
    failed.catch(() => {});
    const stop = () => fail(new DOMException("stopped", "AbortError"));
    const start = () => {
      const w = open();
      workers.push(w);
      w.onerror = (e) => fail(new Error(e.message || "a worker of the recipes stopped"));
      return w;
    };
    const ask = (w: Port, a: Ask) =>
      new Promise<Extract<Answer, { prepared: Kept } | { result: Result }>>((resolve) => {
        w.onmessage = ({ data }) => {
          if ("progress" in data) onProgress(from + (1 - from) * data.progress);
          else if ("error" in data) fail(new Error(data.error));
          else resolve(data);
        };
        w.postMessage(a);
      });
    let from = 0;
    const work = async (): Promise<Result> => {
      const names = await lettersToPrepare(input, kept);
      const all: Kept = { ...kept };
      let next = 0;
      let done = 0;
      const lane = async () => {
        const w = start();
        while (next < names.length) {
          const got = await ask(w, { input, prepare: names[next++] });
          if ("prepared" in got) Object.assign(all, got.prepared);
          onProgress((AHEAD * ++done) / names.length);
        }
        return w;
      };
      const [first, ...others] = await Promise.all(Array.from({ length: Math.max(1, Math.min(MOST, cores() - 1, names.length)) }, lane));
      for (const w of others) w.terminate();
      if (names.length) from = AHEAD;
      const got = await ask(first, { input, kept: all });
      if (!("result" in got)) throw new Error("the worker of the recipes gave no recipes");
      return got.result;
    };
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop, { once: true });
    try {
      return await Promise.race([failed, work()]);
    } finally {
      signal.removeEventListener("abort", stop);
      for (const w of workers) w.terminate();
    }
  };
}

export const recipesInWorker: RecipeRunner = recipeRunner(
  () => new Worker(new URL("./recipe.worker.ts", import.meta.url), { type: "module" }),
  () => navigator.hardwareConcurrency || 2,
);
