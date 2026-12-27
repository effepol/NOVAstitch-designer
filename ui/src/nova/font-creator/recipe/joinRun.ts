// Module q (B124): where the letters of a lettering meet, worked out off the main thread (module r's joinRoutes, module u's
// division): the window goes on while one writes. A letter already worked out is kept, so with one letter more only its own
// joints are new. The answer is the same with what is kept and without.

import type { Vec2 } from "../../../types";
import { joinMemory, joinRoutes, type JoinLetter } from "../../optimizer/giunte";
import type { DivideColumn, DividedRoute } from "./divide";

/** From the font's mm to the design's: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Place = [number, number, number, number, number, number];
/** A letter as it goes to the worker: `place` in numbers, its columns only the first time (`key`). */
export type JoinAsk = Omit<JoinLetter, "place" | "columns"> & { place: Place; divide: boolean };
export interface JoinRequest {
  id: number;
  row: JoinAsk[];
  sewn: number;
  /** The columns of the letters not sent yet. */
  columns: [string, DivideColumn[]][];
}
export type JoinAnswer = { id: number; routes: (DividedRoute | null)[] } | { id: number; error: string };

/** Letters kept, at most: then it starts again. */
const KEPT = 600;

export const placed = ([a, b, c, d, e, f]: Place) => ([x, y]: Vec2): Vec2 => [a * x + c * y + e, b * x + d * y + f];

/** Whoever works out the joints: it keeps the columns and what it found. */
export function joiner(): (q: JoinRequest) => (DividedRoute | null)[] {
  const columns = new Map<string, DivideColumn[]>();
  const memory = joinMemory();
  return ({ row, sewn, columns: more }) => {
    for (const [k, c] of more) columns.set(k, c);
    const got = joinRoutes(row.map(({ place, divide, ...l }): JoinLetter => ({ ...l, place: placed(place), columns: divide ? (columns.get(l.key) ?? null) : null })), { sewn, memory });
    if (memory.letters.size > KEPT) memory.letters.clear();
    return got;
  };
}

type Port = Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<JoinAnswer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
export type JoinRunner = (row: JoinAsk[], columns: ReadonlyMap<string, DivideColumn[]>, sewn: number) => Promise<(DividedRoute | null)[]>;

/** `open`: a new worker, the first time it is needed, and again after one that failed. */
export function joinRunner(open: () => Port): JoinRunner {
  let w: Port | null = null;
  let sent = new Set<string>();
  let n = 0;
  const waiting = new Map<number, { resolve: (r: (DividedRoute | null)[]) => void; reject: (e: Error) => void }>();
  const failed = (message: string) => {
    w?.terminate();
    w = null;
    sent = new Set();
    for (const { reject } of waiting.values()) reject(new Error(message));
    waiting.clear();
  };
  return (row, columns, sewn) => {
    if (!w) {
      w = open();
      w.onerror = (e) => failed(e.message || "the worker of the joints stopped");
      w.onmessage = ({ data }) => {
        const ask = waiting.get(data.id);
        waiting.delete(data.id);
        if ("error" in data) ask?.reject(new Error(data.error));
        else ask?.resolve(data.routes);
      };
    }
    const more = [...new Set(row.filter((l) => l.divide).map((l) => l.key))].filter((k) => !sent.has(k));
    for (const k of more) sent.add(k);
    const id = ++n;
    const answer = new Promise<(DividedRoute | null)[]>((resolve, reject) => waiting.set(id, { resolve, reject }));
    w.postMessage({ id, row, sewn, columns: more.map((k) => [k, columns.get(k)!]) } satisfies JoinRequest);
    return answer;
  };
}

const inWorker = joinRunner(() => new Worker(new URL("./join.worker.ts", import.meta.url), { type: "module" }));
let runner: JoinRunner = inWorker;
export const runJoin: JoinRunner = (...a) => runner(...a);
/** For the tests, where there are no workers: the same work, here. */
export function joinHere(): void {
  const join = joiner();
  runner = async (row, columns, sewn) => join({ id: 0, row, sewn, columns: [...columns] });
}
