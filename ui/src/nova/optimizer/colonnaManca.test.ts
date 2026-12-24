// Module r (the Architect's board B89): what the net «mai peggio» looks for of a column (unsewn). The engine ties a column to
// the next object with stitches off it, written as the column's own: they are no part of it, and a route without them
// loses nothing. A piece of a column really missing is still a red, with the pull compensation too (every needle point off
// the drawn outline).
// - cm.1 D3 before D2: its three stitches of the way to D2 are off it (hidden under D1, sewn after); D3 sewn first, without them, nothing is missing;
// - cm.2 a column sewn for two thirds: red, with pull compensation 0, 0.6 and 1.2 mm;
// - cm.3 a column not sewn at all: red.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith } from "./stradaAEngine";
import { unsewn } from "./planMeasure";

const eng = optimizerEngine();
const col = (id: string, a: Vec2, b: Vec2, c: Vec2, d: Vec2, extra: object = {}, stitch: object = {}) =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { ...defaultStitch("satin"), ...stitch }, paths: [[a, b], [c, d]].map((q) => ({ closed: false, nodes: q.map((p) => ({ p })) })), ...extra }) as unknown as DesignObject;
const side = (objects: DesignObject[]) => ({ objects, plan: planWith(eng, { ...emptyDoc(), threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects } as StitchDocument) });
const D1 = col("D1", [51.2, 20], [51.2, 32], [52.8, 20], [52.8, 32]), D4 = col("D4", [58, 20.8], [58, 31.2], [59.6, 20.8], [59.6, 31.2]);
const D3 = col("D3", [52, 32], [58, 32], [52, 30.4], [58, 30.4]), D2 = col("D2", [52, 21.6], [58, 21.6], [52, 20], [58, 20]);
{
  const was = side([D4, D3, D2, D1]), k = was.objects.indexOf(D3), off = [...was.plan.objects].filter((o, i) => o === k && !was.plan.flags[i] && was.plan.coords[2 * i + 1] < 30).length;
  const now = side([D3, D4, D2, D1]), miss = unsewn(was, now).filter((m) => m.missing);
  check(off === 3 && !miss.length, `cm.1 the way from D3 to D2: ${off} stitches off D3; after, missing: ${miss.map((m) => `${m.name} ${JSON.stringify(m.lost)}`).join() || "nothing"}`);
}
for (const pullComp of [0, 0.6, 1.2]) {
  const whole = col("A", [0, 0], [12, 0], [0, 3], [12, 3], {}, { pullComp }), two = col("A-v1", [0, 0], [8, 0], [0, 3], [8, 3], { visitOf: "A" }, { pullComp });
  const [m] = unsewn(side([whole]), side([two]));
  check(!!m?.missing && m.lost.length >= 10, `cm.2 pull ${pullComp}: a third of the column not sewn, ${m?.lost.length ?? 0} points of ${m?.points ?? 0} missing`);
  const [z] = unsewn(side([whole, D2]), side([D2]));
  check(!!z?.missing && z.id === "A", `cm.3 pull ${pullComp}: the column not sewn, red`);
}
done("colonnaManca");
