// Module q (B55, PR 5): the recipes of a font in their workers: the letters computed ahead side by side, and the routes
// of a letter too when the first ones have defects, that may take minutes each; then the whole font in one of them, that
// finds nearly everything ready. How many workers, and which ends first, changes the time and never the recipes. Stop
// ends them at once. The tests give their own.

import { lettersToPrepare, type fontRecipes, type Kept, type Part, type RecipeInput, type Routes } from "./fontRecipes";
import type { Answer, Ask } from "./recipe.worker";

type Result = Awaited<ReturnType<typeof fontRecipes>>;
export type RecipeRunner = (input: RecipeInput, kept: Kept, signal: AbortSignal, onProgress: (total: number) => void, onLetter?: (name: string, entry: Kept[string]) => void) => Promise<Result>;

/** (`onLetter`: a letter all computed, to keep if the rest is stopped.) One core is left to the window; more than this many engines take memory for little. */
const MOST = 6;
/** How much of the bar the letters computed ahead take. */
const AHEAD = 0.9;
/** The routes of a letter that finds none at once are shared out in this many parts. */
const PARTS = 6;
/** How much of a letter each part of its work counts in the bar. */
const SHARE = { first: 0.2, routes: 0.6, rest: 0.2 };

type Port = Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<Answer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };

/** `open`: a new worker; `cores`: the computer's. */
export function recipeRunner(open: () => Port, cores: () => number): RecipeRunner {
  return async (input, kept, signal, onProgress, onLetter) => {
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
      new Promise<Exclude<Answer, { progress: number } | { error: string }>>((resolve) => {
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
      // Stop pressed while the letters were looked at: no worker is opened after it
      if (signal.aborted) throw new DOMException("stopped", "AbortError");
      const all: Kept = { ...kept };
      const count = Math.max(1, Math.min(MOST, cores() - 1));
      const lanes = Array.from({ length: count }, start);
      if (names.length) {
        const queue: { name: string; part: Part; known: Routes }[] = names.map((name) => ({ name, part: "first", known: [] }));
        // of each letter with its routes shared out: what the parts found, and how many are still out
        const shared = new Map<string, { routes: Routes; left: number; found: boolean; all: boolean }>();
        let done = 0;
        const step = (letter: number) => onProgress((AHEAD * (done += letter)) / names.length);
        await new Promise<void>((ready) => {
          const idle = [...lanes];
          let out = 0;
          // the slow ones go before the letters not looked at yet
          const share = (name: string, routes: Routes, all: boolean) => {
            shared.set(name, { routes: [...routes], left: PARTS, found: false, all });
            queue.unshift(...Array.from({ length: PARTS }, (_, at) => ({ name, part: { at, of: PARTS, all }, known: routes })));
          };
          const pump = () => {
            while (idle.length && queue.length) {
              const w = idle.pop()!;
              const { name, part, known } = queue.shift()!;
              out++;
              void ask(w, { input, prepare: name, part, known }).then((got) => {
                if (!("prepared" in got)) return fail(new Error("a worker of the recipes gave no letter"));
                const { entry, found } = got.prepared;
                if (part === "rest") {
                  all[name] = entry;
                  onLetter?.(name, entry);
                  step(SHARE.rest);
                } else if (part === "first") {
                  step(SHARE.first);
                  if (found || count === 1) {
                    step(SHARE.routes);
                    queue.push({ name, part: "rest", known: entry.routes });
                  } else {
                    share(name, entry.routes, false);
                  }
                } else {
                  const s = shared.get(name)!;
                  s.routes.push(...entry.routes);
                  s.found ||= found;
                  if (!--s.left) {
                    // none yet: the many more that a letter tries then
                    if (!s.found && !s.all) share(name, s.routes, true);
                    else {
                      step(SHARE.routes);
                      queue.unshift({ name, part: "rest", known: s.routes });
                    }
                  }
                }
                out--;
                idle.push(w);
                if (queue.length) pump();
                else if (!out) ready();
              });
            }
          };
          pump();
        });
      }
      const [first, ...others] = lanes;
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
