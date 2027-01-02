// Module q: the favourites and the last varieties used, on this computer: they
// are the person's, not the design's.

import { safeSetItem } from "../../lib/storage";
import type { FileIds, VarietyKind } from "../varieties/varieties";
import type { Item } from "./items";

const KEY = "nova.varieties";
/** How many the panel shows, and how many of them the favourites may take while there are others. */
export const QUICK = 6;
export const QUICK_STARRED = 4;

interface Kept {
  starred: string[];
  last: Record<VarietyKind, string[]>;
  /** The id each of the person's files has in the list; not there: never kept yet. */
  files?: FileIds;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** What is kept, whatever is written there. */
export function readKept(text: string | null): Kept {
  let v: { starred?: unknown; last?: { tatami?: unknown; satin?: unknown }; files?: unknown } | null = null;
  try {
    v = JSON.parse(text ?? "null");
  } catch {
    // damaged: as if there were nothing
  }
  const files = v?.files && typeof v.files === "object" && !Array.isArray(v.files) ? Object.fromEntries(Object.entries(v.files).filter(([, id]) => typeof id === "string")) : null;
  return { starred: strings(v?.starred), last: { tatami: strings(v?.last?.tatami), satin: strings(v?.last?.satin) }, ...(files ? { files } : {}) };
}

let kept: Kept | null = null;
const listeners = new Set<() => void>();
export function keptNow(): Kept {
  if (!kept) {
    let text: string | null = null;
    try {
      text = localStorage.getItem(KEY);
    } catch {
      // no storage: kept until the program closes
    }
    kept = readKept(text);
  }
  return kept;
}
export function onKept(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
function put(next: Kept): void {
  kept = next;
  safeSetItem(KEY, JSON.stringify(next));
  for (const fn of [...listeners]) fn();
}

export function toggleStar(key: string): void {
  const k = keptNow();
  put({ ...k, starred: k.starred.includes(key) ? k.starred.filter((x) => x !== key) : [...k.starred, key] });
}
export function used(kind: VarietyKind, key: string): void {
  const k = keptNow();
  put({ ...k, last: { ...k.last, [kind]: [key, ...k.last[kind].filter((x) => x !== key)].slice(0, QUICK) } });
}

/** The ids of the person's files; null: never kept yet. */
export const filesNow = (): FileIds | null => keptNow().files ?? null;
/** Keeps the ids of the person's files (those of a file no longer there too: it may come back), and moves what was kept under an id that changed. */
export function keepFiles(ids: FileIds, moved: Record<string, string>): void {
  const k = keptNow();
  const files = { ...k.files, ...ids };
  const move = (keys: string[]) => [...new Set(keys.map((x) => (Object.hasOwn(moved, x) ? moved[x] : x)))];
  const next: Kept = { starred: move(k.starred), last: { tatami: move(k.last.tatami), satin: move(k.last.satin) }, files };
  if (JSON.stringify(next) !== JSON.stringify(k)) put(next);
}

/** The panel's row: favourites, then the last used; those no longer there are passed over. */
export function quick(items: readonly Item[], kind: VarietyKind, k: Kept = keptNow()): Item[] {
  const there = (keys: string[]) => keys.map((x) => items.find((i) => i.key === x)).filter((i): i is Item => !!i);
  const starred = there(k.starred);
  const last = there(k.last[kind]).filter((i) => !starred.includes(i));
  return [...starred.slice(0, Math.max(QUICK_STARRED, QUICK - last.length)), ...last].slice(0, QUICK);
}
