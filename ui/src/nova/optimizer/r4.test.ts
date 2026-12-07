// Contract test r.4 (module r; Signor Poletti, 07/12), on the model: a fill is sewn as drawn. The
// optimizer moves only its start and end, on its border, toward the piece before and the piece after;
// it is one whole piece in the order, and nothing else of it changes. Rows, angle, density and
// underlay are fields of the object that the optimizer never writes: checked on the document in phase 2.

import { check, done } from "../core/testkit";
import { distToRings } from "./cover";
import { clone, column, model, square } from "./fixtures";
import { optimizeModel } from "./order";

const fill = square("T", 0, 0, 20);
const left = column("L", [-10, 5], [-3, 5], 3);
const right = column("R", [23, 15], [30, 15], 3);
const pieces = [left, fill, right];
const original = clone(pieces);
const r = optimizeModel(model(pieces));

check(
  JSON.stringify(pieces) === JSON.stringify(original),
  "r.4: the fill piece is not changed",
);
const sews = r.steps.filter((s) => s.kind === "sew" && s.piece === "T");
check(sews.length === 1, "r.4: the fill is sewn once, whole");
const s = sews[0];
const onBorder = (p: [number, number]) => distToRings(fill.rings!, p) < 1e-9;
check(
  !!s && s.kind === "sew" && onBorder(s.start) && onBorder(s.end),
  "r.4: its start and end are on its border",
);
// toward the piece before (L ends near x = -3) and the piece after (R starts near x = 23)
const e = r.ends.get("T");
check(
  !!e && e.start[0] === 0 && e.end[0] === 20,
  `r.4: start toward the piece before, end toward the piece after (${JSON.stringify(e)})`,
);

done("r.4");
