// Module q: the favourites and the last varieties used, on this computer: they
// are the person's, not the design's.

import { safeSetItem } from "../../lib/storage";
import type { VarietyKind } from "../varieties/varieties";
import type { Item } from "./items";

const KEY = "nova.varieties";
/** How many the panel shows, and how many of them the favourites may take while there are others. */
export const QUICK = 6;
export const QUICK_STARRED = 4;

interface Kept {
  starred: string[];
  last: Record<VarietyKind, string[]>;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** What is kept, whatever is written there. */
export function readKept(text: string | null): Kept {
  let v: { starred?: unknown; last?: { tatami?: unknown; satin?: unknown } } | null = null;
  try {
    v = JSON.parse(text ?? "null");
  } catch {
    // damaged: as if there were nothing
  }
  return { starred: strings(v?.starred), last: { tatami: strings(v?.last?.tatami), satin: strings(v?.last?.satin) } };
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

/** The panel's row: favourites, then the last used; those no longer there are passed over. */
export function quick(items: readonly Item[], kind: VarietyKind, k: Kept = keptNow()): Item[] {
  const there = (keys: string[]) => keys.map((x) => items.find((i) => i.key === x)).filter((i): i is Item => !!i);
  const starred = there(k.starred);
  const last = there(k.last[kind]).filter((i) => !starred.includes(i));
  return [...starred.slice(0, Math.max(QUICK_STARRED, QUICK - last.length)), ...last].slice(0, QUICK);
}
