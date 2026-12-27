// Module q (rev 2782, 2795): a lettering in a font file of more than one colour: what the letters have in common is sewn
// together, letter after letter, and the thread is changed once. Each letter keeps its own order. A lettering with an
// applique (its cloth, or a stop for it) stays as it is, each letter with its own cloth, stops and edges; so do letters that
// touch: one sewn half under the other would not look the same.

import { objectBounds } from "../../lib/geometry";
import type { DesignObject } from "../../types";

/** One colour of a letter, up to its change. */
function stepsOf(objs: DesignObject[]): DesignObject[][] {
  const out: DesignObject[][] = [];
  for (const o of objs) {
    const last = out[out.length - 1];
    if (last?.[0].thread === o.thread) last.push(o);
    else out.push([o]);
  }
  return out;
}

/** The shortest order that has both `a` and `b` in theirs. */
function together(a: string[], b: string[]): string[] {
  const n = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length; i >= 0; i--) for (let j = b.length; j >= 0; j--) n[i][j] = i === a.length ? b.length - j : j === b.length ? a.length - i : a[i] === b[j] ? 1 + n[i + 1][j + 1] : 1 + Math.min(n[i + 1][j], n[i][j + 1]);
  const out: string[] = [];
  for (let [i, j] = [0, 0]; i < a.length || j < b.length; ) {
    if (i < a.length && j < b.length && a[i] === b[j]) out.push(a[(j++, i++)]);
    else if (j === b.length || (i < a.length && n[i + 1][j] <= n[i][j + 1])) out.push(a[i++]);
    else out.push(b[j++]);
  }
  return out;
}

const apart = (letters: DesignObject[][]): boolean => {
  const boxes = letters.map((l) => l.flatMap((o) => objectBounds(o) ?? []));
  const touch = (a: (typeof boxes)[0], b: (typeof boxes)[0]) => a.some((p) => b.some((q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h));
  return boxes.every((a, i) => boxes.slice(i + 1).every((b) => !touch(a, b)));
};

export function sameColours(objects: DesignObject[]): DesignObject[] {
  if (objects.some((o) => o.stopAfter || o.stitch.type === "applique")) return objects;
  const letters = new Map<number, DesignObject[]>();
  for (const o of objects) {
    const n = o.text?.letter;
    if (n === undefined) return objects;
    letters.set(n, [...(letters.get(n) ?? []), o]);
  }
  const steps = [...letters.values()].map(stepsOf);
  if (steps.length < 2 || steps.every((s) => s.length < 2)) return objects;
  const order = steps.map((s) => s.map(([o]) => o.thread)).reduce(together);
  if (order.length >= steps.reduce((n, s) => n + s.length, 0) || !apart([...letters.values()])) return objects;
  const at = steps.map(() => 0);
  return order.flatMap((thread) => {
    const now = steps.flatMap((s, i) => (s[at[i]]?.[0].thread === thread ? [s[at[i]++]] : []));
    // to the next letter the thread is cut
    return now.flatMap((objs, i) => (i === now.length - 1 ? objs : [...objs.slice(0, -1), { ...objs[objs.length - 1], trimAfter: true }]));
  });
}
