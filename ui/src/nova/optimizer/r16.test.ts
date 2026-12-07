// Contract test r.16 (module r): a satin column narrower than coverMinWidth (1.5 mm by default) does not
// cover a run sewn before it; one at least that wide does. The same column, measured with a lower
// coverMinWidth, covers.

import { check, done } from "../core/testkit";
import { column, model } from "./fixtures";
import { measure } from "./measure";
import type { Step } from "./order";

const run: Step = {
  kind: "run",
  path: [
    [1, 0],
    [9, 0],
  ],
  sight: 0,
};
const over = (id: string): Step => ({
  kind: "sew",
  piece: id,
  reverse: false,
  start: [0, 0],
  end: [10, 0],
});

const narrow = model([column("n", [0, 0], [10, 0], 1.0)]);
const wide = model([column("w", [0, 0], [10, 0], 2.0)]);
const lowered = model([column("n", [0, 0], [10, 0], 1.0)], {
  coverMinWidth: 0.8,
});

check(
  measure(narrow, [run, over("n")]).sight > 7.9,
  "r.16: a 1.0 mm column does not cover (coverMinWidth 1.5)",
);
check(
  measure(wide, [run, over("w")]).sight === 0,
  "r.16: a 2.0 mm column covers",
);
check(
  measure(lowered, [run, over("n")]).sight === 0,
  "r.16: the 1.0 mm column covers with coverMinWidth 0.8",
);
check(
  measure(wide, [over("w"), run]).sight > 7.9,
  "r.16: a run sewn after the column shows",
);

done("r.16");
