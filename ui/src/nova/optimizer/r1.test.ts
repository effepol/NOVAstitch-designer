// Contract test r.1 (module r; Signor Poletti, 07/12), on the model: in the grid A B C / D T E / F G H,
// T a fill drawn over the corners of A and H (so it is sewn after them): A, a run under T, H, the
// connection toward T, T. No trim and no jump between them (the only trim is the one at the end of the
// design), nothing in sight over T, and the run under T stays at least the margin inside its border.
// The same test on the engine's real plan comes in phase 2.

import { check, done } from "../core/testkit";
import { distToRings, insideRings } from "./cover";
import { model, square } from "./fixtures";
import { measure } from "./measure";
import { optimizeModel } from "./order";

const T = square("T", 10, 10, 10, "a", { after: ["A", "H"] });
const A = square("A", 2, 2, 10);
const H = square("H", 18, 18, 10);
const m = model([A, H, T]);
const r = optimizeModel(m);

const sewn = r.steps.flatMap((s) => (s.kind === "sew" ? [s.piece] : []));
check(
  JSON.stringify(sewn) === '["A","H","T"]',
  `r.1: order A, H, T (${sewn.join(", ")})`,
);

const runs = r.steps.filter((s) => s.kind === "run");
const firstRun = r.steps.findIndex((s) => s.kind === "run");
const hIndex = r.steps.findIndex((s) => s.kind === "sew" && s.piece === "H");
check(
  firstRun >= 0 && firstRun < hIndex,
  "r.1: between A and H a run, not a jump",
);
const t = T.rings!;
const under = runs[0] && runs[0].kind === "run" ? runs[0].path : [];
const inside =
  under.length > 0 &&
  under.every(
    (p) => insideRings(t, p) && distToRings(t, p) >= m.params.fillMargin - 1e-9,
  );
check(
  inside,
  "r.1: the run between A and H lies under T, at least the margin (1 mm) from its border",
);

const k = measure(m, r.steps);
check(
  k.trims === 0 && k.jumps === 0,
  `r.1: no trim and no jump between the pieces (${k.trims} trims, ${k.jumps} jumps)`,
);
check(k.sight === 0, `r.1: nothing in sight (${k.sight.toFixed(2)} mm)`);
check(
  r.steps.every((s) => s.kind !== "jump"),
  "r.1: no jump at all",
);
check(
  Math.abs(k.trims - r.cost.trims) +
    Math.abs(k.jumps - r.cost.jumps) +
    Math.abs(k.sight - r.cost.sight) <
    1e-6,
  "r.1: the search's numbers are the measure's",
);

done("r.1");
