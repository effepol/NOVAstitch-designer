// Module r: smallest, largest and append over lists of any length (rev 1980). Math.min(...xs), Math.max(...xs) and
// a.push(...xs) pass every element as an argument, and past some 120 000 of them JavaScript's stack is full (the 30
// patches: 402 753 edges in minWeightMatching). These loop instead, with the same result: Math.min / Math.max taken
// pairwise from the same start (Infinity, -Infinity), so NaN and ±0 come out as with the spread.

/** The smallest of the numbers, as Math.min(...xs) (Infinity for none). */
export function minOf(xs: Iterable<number>): number {
  let m = Infinity;
  for (const x of xs) m = Math.min(m, x);
  return m;
}

/** The largest of the numbers, as Math.max(...xs) (-Infinity for none). */
export function maxOf(xs: Iterable<number>): number {
  let m = -Infinity;
  for (const x of xs) m = Math.max(m, x);
  return m;
}

/** The elements appended to `to` in order, as to.push(...xs); `to` returned. */
export function append<T>(to: T[], xs: Iterable<T>): T[] {
  for (const x of xs) to.push(x);
  return to;
}
