// Module r, board B265 (rule of the human decision-maker, rev 1928: over what is already sewn, 1 mm at most).
// - vb.1 two columns side by side: the first ends on its far side, and the thread goes back across its rows to the second;
//   the first is begun from its other side, and nothing else of the design changes;
// - vb.2 begun from the right side already: the design comes out as it is;
// - vb.3 locked: it stays as the user left it.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { planOf } from "../font-creator/fontkit";
import type { Sewn } from "./tratti";
import { measurePlan } from "./planMeasure";
import { sidesTurned } from "./versoBordo";

const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const column = (id: string, x0: number, y0: number, y1: number, swapRails: boolean): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, link: "join", ties: "none", stitch: { ...defaultStitch("satin"), swapRails },
     paths: [x0, x0 + 4].map((x) => ({ closed: false, nodes: [{ p: [x, y0] as Vec2 }, { p: [x, y1] as Vec2 }] })) }) as unknown as DesignObject;
const sew = (d: StitchDocument): Sewn => { const plan = planOf(d); return { doc: d, plan, m: measurePlan(d.objects, plan, { overMax: 1, sewThrough: 3 }) }; };
const both = [false, true].map((swap) => sew({ ...emptyDoc(), threads: [K], objects: [column("a", 0, 0, 8, swap), column("b", 4.5, 4, 12, false)] }));
const [clean, across] = both.sort((a, b) => a.m.overNotAllowed - b.m.overNotAllowed);
const longest = (s: Sewn) => Math.max(0, ...s.m.pieces.map((p) => p.length));
const fine = (a: Sewn, b: Sewn) => a.m.trims <= b.m.trims;

const out = sidesTurned(across, 1, sew, fine);
const bare = (d: StitchDocument) => JSON.stringify(d.objects.map((o) => ({ ...o, stitch: { ...o.stitch, swapRails: 0 } })));
check(longest(across) > 1 && longest(out) <= 1 && out.m.trims === across.m.trims && bare(out.doc) === bare(across.doc),
  `vb.1 begun from its other side (${longest(across).toFixed(2)} -> ${longest(out).toFixed(2)} mm over the sewing)`);
check(longest(clean) <= 1 && sidesTurned(clean, 1, sew, fine) === clean, "vb.2 nothing over the limit: as it is");
const held = sew({ ...across.doc, objects: across.doc.objects.map((o) => ({ ...o, locked: true })) });
check(longest(held) > 1 && sidesTurned(held, 1, sew, fine) === held, "vb.3 locked: as the user left it");
done("versoBordo");
