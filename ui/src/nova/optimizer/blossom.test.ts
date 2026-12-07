// Module r: the matching (blossom.ts). (1) The same pairs as NetworkX 3.7 on 24 complete graphs
// (blossom-networkx.json, made with NetworkX itself), tie-breaks included; (2) the optimum against an
// exhaustive search on small random graphs; (3) the example of NetworkX's documentation.

import { check, done } from "../core/testkit";
import {
  Graph,
  matchingPairs,
  maxWeightMatching,
  minWeightMatching,
} from "./blossom";
import fixture from "./blossom-networkx.json";

const norm = (p: [number, number][]) =>
  JSON.stringify(
    p
      .map((e) => [...e].sort((a, b) => a - b))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
  );

// 1. NetworkX's own results
let same = 0;
for (const c of fixture.cases) {
  const G = new Graph();
  for (const [a, b, w] of c.edges) G.addEdge(a, b, w);
  if (norm(minWeightMatching(G)) === JSON.stringify(c.pairs)) same++;
}
check(
  same === fixture.cases.length,
  `blossom: same pairs as NetworkX 3.7 on ${same}/${fixture.cases.length} complete graphs`,
);

// 2. exhaustive search on small graphs (a fixed-seed generator)
let seed = 12345;
const rnd = () =>
  (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
function bestByHand(
  n: number,
  w: (number | null)[][],
  maxCard: boolean,
): { size: number; weight: number } {
  let best = { size: 0, weight: 0 };
  const go = (i: number, used: boolean[], size: number, weight: number) => {
    if (i === n) {
      if (
        maxCard
          ? size > best.size || (size === best.size && weight > best.weight)
          : weight > best.weight
      )
        best = { size, weight };
      return;
    }
    if (used[i]) return go(i + 1, used, size, weight);
    go(i + 1, used, size, weight);
    for (let j = i + 1; j < n; j++)
      if (!used[j] && w[i][j] !== null) {
        used[i] = used[j] = true;
        go(i + 1, used, size + 1, weight + w[i][j]!);
        used[i] = used[j] = false;
      }
  };
  go(0, new Array(n).fill(false), 0, 0);
  return best;
}
let ok = 0;
const tries = 300;
for (let t = 0; t < tries; t++) {
  const n = 2 + Math.floor(rnd() * 8);
  const w: (number | null)[][] = Array.from({ length: n }, () =>
    new Array(n).fill(null),
  );
  const G = new Graph();
  for (let i = 0; i < n; i++) G.addNode(i);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (rnd() < 0.6) {
        const x = Math.floor(rnd() * 40);
        w[i][j] = w[j][i] = x;
        G.addEdge(i, j, x);
      }
  const maxCard = t % 2 === 0;
  const pairs = matchingPairs(maxWeightMatching(G, maxCard));
  const got = {
    size: pairs.length,
    weight: pairs.reduce((s, [a, b]) => s + w[a][b]!, 0),
  };
  const want = bestByHand(n, w, maxCard);
  if (
    maxCard
      ? got.size === want.size && got.weight === want.weight
      : got.weight === want.weight
  )
    ok++;
}
check(
  ok === tries,
  `blossom: optimum on ${ok}/${tries} random graphs, checked by exhaustive search`,
);

// 3. NetworkX's documentation example
{
  const G = new Graph();
  for (const [a, b, x] of [
    [1, 2, 6],
    [1, 3, 2],
    [2, 3, 1],
    [2, 4, 7],
    [3, 5, 9],
    [4, 5, 3],
  ])
    G.addEdge(a, b, x);
  check(
    norm(matchingPairs(maxWeightMatching(G))) === "[[2,4],[3,5]]",
    "blossom: NetworkX's example gives (2, 4), (5, 3)",
  );
}

done("blossom");
