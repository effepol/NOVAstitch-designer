// Module r: the sparse satin over a column already sewn (rev 2085–2089, 2093, 2113; 0's engine, span.sparse).
// A piece of 01 GRAND HOTEL (rado-01-pezzo.json: its 17 objects within 4 mm of a sparse copy, 3 mm): a move runs along
// a column of the thread already sewn, and the route sews it sparse, a copy «<column>-rzN» with span.sparse.
// - rz.1 at least one «-rzN», each with span.sparse true and no underlay;
// - rz.2 rev 2113 (Signor Poletti, strada a): each runs ALONG its column: the stretch along the column's direction at
//   least SPARSE_MIN (1 mm) and at least half the copy's span;
// - rz.3 no more trims than with the sparse satin off;
// - rz.4 the measure (planMeasure): the sparse stitches are «rado», at least the length of the copies' spans (the first
//   stitch, from span.from, included: over a narrow column 0's engine crosses it in that one stitch);
// - rz.5 sparse false: no «-rzN»;
// - rz.6 rev 2113: a long column H crossed ACROSS by moves between short columns above and below it: no «-rzN» (across
//   a column the move stays straight within 1 mm, else it is forbidden).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";

import pezzo from "./rado-01-pezzo.json";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const P = { rounds: 150, tries: 400 };
type Span = { from: number[]; to: number[]; underlay?: string; sparse?: boolean };
const spanOf = (o: DesignObject) => (o as DesignObject & { span?: Span }).span;
const d2 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const copies = (objs: DesignObject[]) => objs.filter((o) => /-rz\d+$/.test(o.id));
const trimsOf = (d: StitchDocument, objs: DesignObject[]) => { let n = 0; for (const f of planWith(eng, { ...d, objects: objs }).flags) if (f & FLAG.TRIM) n++; return n; };
// the column's direction at q: the side of its rails (paths 0 and 1 of the copy) nearest q
const dirAt = (o: DesignObject, q: number[]) => {
  let bd = Infinity, best = [1, 0];
  for (const path of o.paths.slice(0, 2))
    for (let k = 1; k < path.nodes.length; k++) {
      const a = path.nodes[k - 1].p as number[], b = path.nodes[k].p as number[], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (!l2) continue;
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)), dd = Math.hypot(a[0] + dx * u - q[0], a[1] + dy * u - q[1]);
      if (dd < bd) { bd = dd; best = [dx / Math.sqrt(l2), dy / Math.sqrt(l2)]; }
    }
  return best;
};

const doc: StitchDocument = { ...emptyDoc(), machine: { ...emptyDoc().machine, ...pezzo.machine }, threads: pezzo.threads, objects: pezzo.objects as unknown as DesignObject[] };
const out = optimizeDesignAWith(eng, doc, P).doc.objects;
const rz = copies(out);
check(rz.length > 0 && rz.every((o) => spanOf(o)?.sparse === true && spanOf(o)?.underlay === "none"),
  `rz.1 copies sewn sparse, span.sparse, no underlay (${rz.map((o) => o.id).join(" ")})`);
const along = rz.map((o) => { const s = spanOf(o)!, dir = dirAt(o, [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2]); return [Math.abs((s.to[0] - s.from[0]) * dir[0] + (s.to[1] - s.from[1]) * dir[1]), d2(s.from, s.to)]; });
check(along.every(([a, L]) => a >= 1 - 1e-6 && a >= 0.5 * L - 1e-6), `rz.2 each runs along its column (${along.map(([a, L]) => `${a.toFixed(2)}/${L.toFixed(2)}`).join(" ")} mm)`);
const off = optimizeDesignAWith(eng, doc, { ...P, sparse: false }).doc.objects;
check(trimsOf(doc, out) <= trimsOf(doc, off), `rz.3 no more trims than without (${trimsOf(doc, out)}, without ${trimsOf(doc, off)})`);
const m = measurePlan(out, planWith(eng, { ...doc, objects: out }));
const spans = rz.reduce((t, o) => t + d2(spanOf(o)!.from, spanOf(o)!.to), 0);
check(m.sparse >= spans - 0.05, `rz.4 «rado» ${m.sparse.toFixed(2)} mm, at least the spans ${spans.toFixed(2)} mm`);
check(!copies(off).length, `rz.5 sparse false: no copy (${copies(off).map((o) => o.id).join(" ")})`);

const col = (id: string, x0: number, y0: number, x1: number, y1: number) => ({ ...satin(id, x0, y0, x1, y1, 3), thread: "k1" }) as DesignObject;
const across: StitchDocument = {
  ...emptyDoc(),
  threads: [RED],
  objects: [col("H", 0, 10, 40, 10), col("A1", 5, 2, 5, 7), col("B1", 12, 13, 12, 18), col("A2", 19, 2, 19, 7), col("B2", 26, 13, 26, 18), col("A3", 33, 2, 33, 7)],
};
const ac = optimizeDesignAWith(eng, across, P).doc.objects;
check(!copies(ac).length, `rz.6 across a column: no sparse copy (${ac.map((o) => o.id).join(" ")})`);

done("r sparse satin");
