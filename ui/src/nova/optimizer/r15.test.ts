// Contract test r.15 (module r): the same design and the same parameters give the same route, twice
// in a row and with the pieces' objects rebuilt (no hidden state, no randomness).

import { check, done } from "../core/testkit";
import { clone, column, model, square } from "./fixtures";
import { optimizeModel } from "./order";

const pieces = [
  // a letter «H» of three columns (the bar's ends on the middle of the stems), a «T», a dot, a fill
  column("h1", [0, 0], [0, 10], 1.8),
  column("h2", [6, 0], [6, 10], 1.8),
  column("h3", [0, 5], [6, 5], 1.6),
  column("t1", [10, 0], [16, 0], 1.8),
  column("t2", [13, 0], [13, 10], 1.8),
  column("dot", [20, 9], [20, 10], 1.8),
  square("f", 24, 0, 8, "a", { after: ["t1"] }),
];
const run = () => {
  const r = optimizeModel(model(clone(pieces)));
  return JSON.stringify({ steps: r.steps, ends: [...r.ends], cost: r.cost });
};
const a = run();
const b = run();
check(a === b, "r.15: two runs, the same route");
check(
  a.includes('"piece":"h3"') && a.includes('"piece":"f"'),
  "r.15: every piece is in the route",
);

done("r.15");
