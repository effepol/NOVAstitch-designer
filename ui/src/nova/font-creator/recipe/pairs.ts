// Module q (B55): how often a letter stands beside another, one table for every font
// (pairs.json, made by scripts/pair-table.mjs; its source and terms are written in it).
// It only chooses among routes already without defects: a wrong weight costs a little
// thread between two letters, never a defect.

import table from "./pairs.json";

const PAIRS = table.pairs as Record<string, number>;
/** A pair never seen, or with a sign: the same for all. */
const RARE = 1;
/** An accented letter as a neighbour, against its plain one. */
const ACCENT = 0.05;
/** Beside a capital: most letters of a text are small. */
const CAPITAL = 0.2;

const plain = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const isCapital = (c: string) => c !== c.toLowerCase();

/** The weight of `b` sewn right after `a` (single characters; anything else counts as a sign). */
export function pairWeight(a: string, b: string): number {
  const [x, y] = [plain(a), plain(b)];
  const [p, q] = [x.toLowerCase(), y.toLowerCase()];
  if (/^[0-9]$/.test(p) && /^[0-9]$/.test(q)) return 1000;
  if (!/^[a-z]$/.test(p) || !/^[a-z]$/.test(q)) return RARE;
  // a capital follows a small letter in no ordinary word
  const cases = isCapital(x) ? CAPITAL : isCapital(y) ? 0 : 1;
  const accents = (x === a.normalize("NFD") ? 1 : ACCENT) * (y === b.normalize("NFD") ? 1 : ACCENT);
  return Math.max(RARE, (PAIRS[p + q] ?? 0) * cases * accents);
}
