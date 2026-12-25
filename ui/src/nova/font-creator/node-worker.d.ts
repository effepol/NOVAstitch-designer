// The Node modules worker.test.ts runs the recipes' worker with (tests only).
declare module "node:module" {
  export function createRequire(file: string): (id: string) => unknown;
}
declare module "node:worker_threads" {
  export class Worker {
    constructor(code: string, options: { eval: boolean; workerData: unknown });
    postMessage(message: unknown): void;
    terminate(): Promise<number>;
    on(event: "message" | "error", heard: (value: unknown) => void): void;
  }
}
