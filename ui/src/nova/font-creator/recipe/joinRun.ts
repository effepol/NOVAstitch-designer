// Module q (B124): where the letters of a lettering meet, worked out off the main thread (module r's joinText, module u's
// division): the window goes on while one writes. A letter already worked out is kept, so with one letter more only its own
// joints are new. The answer is the same with what is kept and without.

import type { Vec2 } from "../../../types";
import { joinMemory, joinText, type JoinedText, type JoinLetter } from "../../optimizer/giunte";
import type { DivideColumn } from "./divide";
import { readJoins, type JoinTable } from "./joins";

/** From the font's mm to the design's: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Place = [number, number, number, number, number, number];
/** A letter's columns, and the routes its font has for them. */
export interface JoinShape {
  columns: DivideColumn[];
  table?: JoinTable;
  /** Without its one dot or accent: the columns that stay, and their routes. */
  body?: { ids: string[]; table: JoinTable };
}
/** A letter as it goes to the worker: `place` in numbers, its shape only the first time (`key`). */
export type JoinAsk = Omit<JoinLetter, "place" | "columns" | "table" | "body"> & { place: Place; divide: boolean };
export interface JoinRequest {
  id: number;
  row: JoinAsk[];
  sewn: number;
  /** The shapes of the letters not sent yet. */
  shapes: [string, JoinShape][];
  /** What was sent before is not needed any more: these are all. */
  fresh?: true;
}
export type JoinAnswer = ({ id: number } & JoinedText) | { id: number; error: string };

/** Letters kept, at most: then it starts again. */
const KEPT = 600;
/** A worker that gives no answer for this long is closed (ms). A net only: a word takes a second at most, and whoever
 *  saves or exports waits for it. The lettering then stays as its font sews it. */
export const SILENT = 30_000;

export const placed = ([a, b, c, d, e, f]: Place) => ([x, y]: Vec2): Vec2 => [a * x + c * y + e, b * x + d * y + f];

/** Whoever works out the joints: it keeps the columns and what it found. */
export function joiner(): (q: JoinRequest) => JoinedText {
  const known = new Map<string, Pick<JoinLetter, "columns" | "table" | "body">>();
  const memory = joinMemory();
  return ({ row, sewn, shapes, fresh }) => {
    if (fresh) known.clear();
    for (const [k, { columns, table, body }] of shapes) {
      const own = table && readJoins(columns, table);
      const rest = body && readJoins(columns.filter((c) => body.ids.includes(c.id)), body.table);
      // no route at all: the letter stays as it is, nothing is worked out here
      const some = !!rest || [...(own?.values() ?? [])].some(Boolean);
      known.set(k, { columns: some ? columns : null, table: own, ...(rest ? { body: { ids: body!.ids, table: rest } } : {}) });
    }
    const got = joinText(row.map(({ place, divide, ...l }): JoinLetter => ({ ...l, place: placed(place), columns: null, ...(divide ? known.get(l.key) : {}) })), { sewn, memory });
    if (memory.letters.size > KEPT) memory.letters.clear();
    return got;
  };
}

type Port = Pick<Worker, "postMessage" | "terminate"> & { onmessage: ((e: MessageEvent<JoinAnswer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };
export type JoinRunner = (row: JoinAsk[], shapes: ReadonlyMap<string, JoinShape>, sewn: number) => Promise<JoinedText>;

/** `open`: a new worker, the first time it is needed, and again after one that failed, or gave no answer for `silent` ms. */
export function joinRunner(open: () => Port, silent = SILENT, kept = KEPT): JoinRunner {
  let w: Port | null = null;
  let sent = new Set<string>();
  let n = 0;
  const waiting = new Map<number, { resolve: (r: JoinedText) => void; reject: (e: Error) => void }>();
  let limit: ReturnType<typeof setTimeout> | undefined;
  /** Counted from the last request or answer, as long as one is waited for. */
  const count = () => {
    clearTimeout(limit);
    if (waiting.size) limit = setTimeout(() => failed(`the worker of the joints gave no answer for ${silent / 1000} s`), silent);
  };
  const failed = (message: string) => {
    clearTimeout(limit);
    w?.terminate();
    w = null;
    sent = new Set();
    for (const { reject } of waiting.values()) reject(new Error(message));
    waiting.clear();
  };
  return (row, shapes, sewn) => {
    if (!w) {
      w = open();
      w.onerror = (e) => failed(e.message || "the worker of the joints stopped");
      w.onmessage = ({ data }) => {
        const ask = waiting.get(data.id);
        waiting.delete(data.id);
        if ("error" in data) ask?.reject(new Error(data.error));
        else ask?.resolve({ order: data.order, routes: data.routes });
        count();
      };
    }
    const fresh = sent.size > kept;
    if (fresh) sent = new Set();
    const more = [...new Set(row.filter((l) => l.divide).map((l) => l.key))].filter((k) => !sent.has(k));
    for (const k of more) sent.add(k);
    const id = ++n;
    const answer = new Promise<JoinedText>((resolve, reject) => waiting.set(id, { resolve, reject }));
    w.postMessage({ id, row, sewn, shapes: more.map((k) => [k, shapes.get(k)!]), ...(fresh ? { fresh } : {}) } satisfies JoinRequest);
    count();
    return answer;
  };
}

const inWorker = joinRunner(() => new Worker(new URL("./join.worker.ts", import.meta.url), { type: "module" }));
let runner: JoinRunner = inWorker;
export const runJoin: JoinRunner = (...a) => runner(...a);
/** For the tests, where there are no workers: the same work, here; or what is given. */
export function joinHere(run?: JoinRunner): void {
  const join = joiner();
  runner = run ?? (async (row, shapes, sewn) => join({ id: 0, row, sewn, shapes: [...shapes] }));
}
