// Module r: minOf, maxOf, append (rev 1980) give what the spread gives, on lists of any length.
// - l.1 the same as Math.min / Math.max with the spread: empty, NaN, -0 and 0, mixed;
// - l.2 append as push with the spread, in order;
// - l.3 402 753 numbers (the 30 patches' edges): the spread overflows the stack, minOf / maxOf do not.

import { check, done } from "../core/testkit";
import { append, maxOf, minOf } from "./lists";

const same = (a: number, b: number) => Object.is(a, b);
{
  const cases: number[][] = [[], [3], [2, -1, 5], [NaN, 1], [1, NaN], [0, -0], [-0, 0], [-0], [Infinity, -Infinity], [1e-300, -1e-300]];
  const bad = cases.filter((c) => !same(minOf(c), Math.min(...c)) || !same(maxOf(c), Math.max(...c)) || !same(minOf(new Set(c).values()), Math.min(...new Set(c))));
  check(bad.length === 0, `l.1 minOf / maxOf as the spread (${cases.length} cases${bad.length ? "; differ: " + bad.map((c) => JSON.stringify(c)).join(" ") : ""})`);
}
{
  const a = [1, 2], b = [1, 2];
  a.push(...[3, 4, 5]);
  append(b, [3, 4, 5]);
  check(JSON.stringify(a) === JSON.stringify(b) && append([], new Set(["x", "y"])).join() === "x,y", `l.2 append as push (${b.join()})`);
}
{
  const big = Array.from({ length: 402753 }, (_, i) => ((i * 7919) % 100003) / 7);
  let spread = "ok";
  try {
    Math.max(...big);
  } catch (e) {
    spread = (e as Error).name;
  }
  let m = -Infinity;
  for (const x of big) if (x > m) m = x;
  check(maxOf(big) === m && minOf(big) === 0, `l.3 402 753 numbers: maxOf ${maxOf(big).toFixed(3)}, minOf ${minOf(big)} (the spread: ${spread})`);
}

done("lists");
