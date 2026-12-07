// Contract test r.2 (module r; Signor Poletti, 07/12), on the model: a satin over 3D foam is left out
// of the optimization altogether. It stays as drawn (start, end, its place in the order), it is not a
// cover (no run is hidden under it), and the pieces before and after it are optimized on their own
// side. The machine stop before it is the engine's (crates/core/src/stitches/foam.rs) and stays
// because the object is not touched: checked on the real plan in phase 2.

import { check, done } from "../core/testkit";
import { clone, column, model } from "./fixtures";
import { coverOf } from "./graph";
import { measure } from "./measure";
import { optimizeModel } from "./order";

const foam = column("F", [0, 10], [20, 10], 6, "a", {
  fixed: true,
  start: [20, 10],
  end: [0, 10],
});
const before = [
  column("B1", [0, 0], [10, 0], 3),
  column("B2", [30, 0], [20, 0], 3),
];
const after = [
  column("A1", [0, 20], [10, 20], 3),
  column("A2", [12, 20], [22, 20], 3),
];
const pieces = [...before, foam, ...after];
const original = clone(pieces);
const m = model(pieces);
const r = optimizeModel(m);

check(
  JSON.stringify(pieces) === JSON.stringify(original),
  "r.2: no piece changed (the foam satin included)",
);
check(coverOf(foam, m.params) === null, "r.2: the foam satin is not a cover");

const sewn = r.steps.flatMap((s) => (s.kind === "sew" ? [s.piece] : []));
const at = sewn.indexOf("F");
check(
  at === 2 &&
    sewn.slice(0, 2).every((id) => id.startsWith("B")) &&
    sewn.slice(3).every((id) => id.startsWith("A")),
  `r.2: the foam satin keeps its place (${sewn.join(", ")})`,
);
const fs = r.steps.find((s) => s.kind === "sew" && s.piece === "F");
check(
  !!fs &&
    fs.kind === "sew" &&
    fs.start[0] === 20 &&
    fs.end[0] === 0 &&
    !fs.reverse,
  "r.2: the foam satin keeps its start and end",
);

// a run across the foam satin is not hidden by it
const k = measure(m, [
  {
    kind: "run",
    path: [
      [5, 5],
      [5, 15],
    ],
    sight: 0,
  },
  { kind: "sew", piece: "F", reverse: false, start: [20, 10], end: [0, 10] },
]);
check(
  k.sight > 9,
  `r.2: a run under the foam satin shows (${k.sight.toFixed(1)} mm)`,
);

done("r.2");
