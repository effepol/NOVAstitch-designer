// Module r, bi-03 (rev 2417, B23): a hidden passage between two visits stays whole. The rule of #520 (a passage after
// a visit starts at its second node) emptied a two-node hidden passage: the engine went straight from the visit's
// last row along the column's edge, in sight (serie-patch-nova-bicolore-03, bordo-2: 9 mm), not under the visit after.
// r.nasc.1 the route: the passage between the visits is not empty, it runs along the centre under the visit after
// r.nasc.2 the judge walks the same line (hiddenFromExit, one definition): the route's passage is that line after the
//          rail point (where the engine is at the end of the visit)

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { asStretches, hiddenFromExit, translate } from "./postman";

const A: DesignObject = { ...satin("A", 0, 0, 10, 0, 2), thread: "k1" };
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A] };
// a spur: visit 0 → 5, hidden under the rest 5 → 10, visit 10 → 5 (the rest, sewn over the hidden passage)
const t = translate(doc, {
  S: [0, 0], E: [5, 0],
  route: [
    { kind: "satin", line: [[0, 0], [5, 0]] },
    { kind: "satin", hidden: true, line: [[5, 0], [10, 0]], exit: [5, 1] },
    { kind: "satin", line: [[10, 0], [5, 0]] },
  ],
});
const objs = asStretches(doc, t) as (DesignObject & { span?: unknown })[];
const pas = objs.filter((o) => !o.span && o.stitch.type === "running");
const nodes = pas.flatMap((o) => o.paths[0].nodes.map((n) => n.p as Vec2));
const len = nodes.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - nodes[i][0], q[1] - nodes[i][1]), 0);
check(pas.length === 1 && len > 4.9 && nodes.every((q) => Math.abs(q[1]) < 1e-6), `r.nasc.1 the hidden passage is whole, along the centre (${pas.length} passage(s), ${len.toFixed(2)} mm: ${JSON.stringify(nodes)})`);
const step = t.steps.find((s) => s.type === "passage" && s.why === "hidden") as { line: Vec2[] } | undefined;
const ex = step?.line[0];
const judge = ex ? hiddenFromExit(ex, [[5, 0], [10, 0]]) : [];
check(!!ex && JSON.stringify(judge.slice(1)) === JSON.stringify(nodes), `r.nasc.2 the judge walks the route's line (judge ${JSON.stringify(judge)}, route ${JSON.stringify(nodes)})`);
const other = hiddenFromExit([5, 1], [[5, 1], [10, 0]]);
check(other.length === 2 && other[0][1] === 1, "r.nasc.2 a line already starting on the rail point: no point twice");
done("nascostoIntero");
