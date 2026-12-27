// Module q (B153): the shapes of a font's letters worked out side by side, one core left to the window. How many workers
// changes the time and never the routes. Stop ends them at once; what was ready is kept by who asked (`onShape`).

import type { JoinTable } from "./joins";
import type { Shape } from "./prepare";
import type { ShapeAnswer } from "./prepare.worker";

export type ShapeRunner = (shapes: readonly Shape[], signal: AbortSignal, onShape: (key: string, table: JoinTable) => void) => Promise<void>;
type Port = Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<ShapeAnswer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };

const MOST = 6;

/** The shapes: the shortest first. `open`: a new worker; `cores`: the computer's. */
export function shapeRunner(open: () => Port, cores: () => number): ShapeRunner {
  return async (shapes, signal, onShape) => {
    const workers: Port[] = [];
    let stop = () => {};
    try {
      await new Promise<void>((ready, fail) => {
        stop = () => fail(new DOMException("stopped", "AbortError"));
        if (signal.aborted) return stop();
        signal.addEventListener("abort", stop, { once: true });
        const queue = [...shapes];
        let left = queue.length;
        if (!left) return ready();
        for (let i = Math.max(1, Math.min(MOST, cores() - 1, left)); i > 0; i--) {
          // the first from the shortest, that soon some letters are ready; the others from the longest, not to end alone with them
          const short = !workers.length;
          const w = open();
          workers.push(w);
          w.onerror = (e) => fail(new Error(e.message || "a worker of the letters stopped"));
          const next = () => {
            const shape = short ? queue.shift() : queue.pop();
            if (!shape) return;
            w.onmessage = ({ data }) => {
              if ("error" in data) return fail(new Error(data.error));
              onShape(shape.key, data.table);
              if (--left) next();
              else ready();
            };
            w.postMessage(shape);
          };
          next();
        }
      });
    } finally {
      signal.removeEventListener("abort", stop);
      for (const w of workers) w.terminate();
    }
  };
}

export const shapesInWorkers: ShapeRunner = shapeRunner(
  () => new Worker(new URL("./prepare.worker.ts", import.meta.url), { type: "module" }),
  () => navigator.hardwareConcurrency || 2,
);
