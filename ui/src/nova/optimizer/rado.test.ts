// Module r: the sparse satin over a column already sewn (rev 2085–2089, 2093, 2113, 2117, 2122; 0's engine, span.sparse).
// A real piece, the bench's 08-lettera-b: with the program's engine (optimizerEngine.ts) the route sews a move over a column
// already sewn sparse, a copy «<column>-rzN» with span.sparse. The pieces before, letters 16–20 of 01 and the «MIL» of 13,
// need no copy any more with that engine: the search finds a way with no move over the sewing beyond the limit. Both kept
// as rz.9.
// - rz.1 at least one «-rzN», each with span.sparse true and no underlay;
// - rz.2 rev 2113, 2117, 2122 (the human decision-maker): each runs ALONG its column: the stretch along the column's direction at
//   least SPARSE_MIN (1 mm), a row (0.9 mm) and half the copy's span; its stitches (0's engine, rev 2120: 0.45 mm inside
//   along the column) at least 0.4 mm from both heads (measured square to the head, a slanted head gives a little less);
// - rz.3 rev 2116: the same trims as with the sparse satin off (the moves it forbids stay as before);
// - rz.8 rev 2122 (strada B): the copy priced as the engine sews it, its ways in and out as the metro's: with it, no
//   more over the sewing not allowed than without;
// - rz.4 the measure (planMeasure): the sparse stitches are «rado», at least the copies' own stitches (and the first,
//   from span.from);
// - rz.5 sparse false: no «-rzN»;
// - rz.9 the letters 16–20 of 01 and the «MIL» of 13: with the sparse satin on, no more trims nor over the sewing not allowed than off;
// - rz.6 rev 2113: a long column H crossed ACROSS by moves between short columns above and below it: no «-rzN» (across
//   a column the move stays straight within 1 mm, else it is forbidden);
// - rz.7 rev 2117, 2122: prova 2b (a square of running, four columns at its corners): no piece over the sewing beyond
//   the limit (the ways in and out of a copy priced as the metro's), the same trims as with the sparse satin off.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { optimizerEngine } from "./optimizerEngine";
import { optimizeDesignAWith, planWith } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import piece01 from "./rado-01-pezzo.json";
import piece13 from "./rado-13-pezzo.json";
import lettere from "../satin-tools/fratello-lettere.json";
import { PROGRAM_SEARCH } from "./params";


const eng = optimizerEngine();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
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

const col = (id: string, x0: number, y0: number, x1: number, y1: number) => ({ ...satin(id, x0, y0, x1, y1, 3), thread: "k1" }) as DesignObject;
const doc = (lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"];
const out = optimizeDesignAWith(eng, doc, P).doc.objects;
const rz = copies(out);
check(rz.length > 0 && rz.every((o) => spanOf(o)?.sparse === true && spanOf(o)?.underlay === "none"),
  `rz.1 copies sewn sparse, span.sparse, no underlay (${rz.map((o) => o.id).join(" ")})`);
const along = rz.map((o) => { const s = spanOf(o)!, dir = dirAt(o, [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2]); return [Math.abs((s.to[0] - s.from[0]) * dir[0] + (s.to[1] - s.from[1]) * dir[1]), d2(s.from, s.to)]; });
const plan = planWith(eng, { ...doc, objects: out });
// the distance of a point from the column's heads (the segments between the rails' first and last points)
const seg = (q: number[], a: number[], b: number[]) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0; return Math.hypot(a[0] + u * dx - q[0], a[1] + u * dy - q[1]); };
const inside = rz.map((o) => {
  const k = out.indexOf(o), [x, y] = o.paths.slice(0, 2).map((q) => q.nodes.map((n) => n.p as number[]));
  const heads = [[x[0], y[0]], [x[x.length - 1], y[y.length - 1]]];
  let g = Infinity;
  plan.objects.forEach((ob, i) => { if (ob === k) g = Math.min(g, ...heads.map(([a, b]) => seg([plan.coords[2 * i], plan.coords[2 * i + 1]], a, b))); });
  return g;
});
check(along.every(([a, L]) => a >= 1 - 1e-6 && a >= 0.9 - 1e-6 && a >= 0.5 * L - 1e-6) && inside.every((g) => g >= 0.4), `rz.2 each runs along its column (${along.map(([a, L]) => `${a.toFixed(2)}/${L.toFixed(2)}`).join(" ")} mm), its stitches inside the heads (${inside.map((g) => g.toFixed(2)).join(" ")} mm)`);
const off = optimizeDesignAWith(eng, doc, { ...P, sparse: false }).doc.objects;
check(trimsOf(doc, out) === trimsOf(doc, off), `rz.3 the same trims as without (${trimsOf(doc, out)}, without ${trimsOf(doc, off)})`);
const m = measurePlan(out, plan), mOff = measurePlan(off, planWith(eng, { ...doc, objects: off }));
check(m.overNotAllowed <= mOff.overNotAllowed + 1e-6, `rz.8 over the sewing not allowed ${m.overNotAllowed.toFixed(2)} mm with the copies, ${mOff.overNotAllowed.toFixed(2)} without`);
const ks = new Set(rz.map((o) => out.indexOf(o)));
let inner = 0;
for (let i = 1; i < plan.objects.length; i++) if (ks.has(plan.objects[i]) && plan.objects[i - 1] === plan.objects[i]) inner += Math.hypot(plan.coords[2 * i] - plan.coords[2 * i - 2], plan.coords[2 * i + 1] - plan.coords[2 * i - 1]);
check(m.sparse > 0 && m.sparse >= inner - 0.05, `rz.4 «rado» ${m.sparse.toFixed(2)} mm, at least the copies' own stitches ${inner.toFixed(2)} mm`);
check(!copies(off).length, `rz.5 sparse false: no copy (${copies(off).map((o) => o.id).join(" ")})`);

const across: StitchDocument = {
  ...emptyDoc(),
  threads: [RED],
  objects: [col("H", 0, 10, 40, 10), col("A1", 5, 2, 5, 7), col("B1", 12, 13, 12, 18), col("A2", 19, 2, 19, 7), col("B2", 26, 13, 26, 18), col("A3", 33, 2, 33, 7)],
};
const ac = optimizeDesignAWith(eng, across, P).doc.objects;
check(!copies(ac).some((o) => o.id.startsWith("H")), `rz.6 across a column: no sparse copy of it (${ac.map((o) => o.id).join(" ")})`);

for (const [name, d1] of [["letters of 01", piece01], ["«MIL» of 13", piece13]] as unknown as [string, StitchDocument][]) {
  const on1 = optimizeDesignAWith(eng, d1, P).doc.objects, off1 = optimizeDesignAWith(eng, d1, { ...P, sparse: false }).doc.objects;
  const a = measurePlan(on1, planWith(eng, { ...d1, objects: on1 })), b = measurePlan(off1, planWith(eng, { ...d1, objects: off1 }));
  check(a.trims <= b.trims && a.overNotAllowed <= b.overNotAllowed + 1e-6, `rz.9 ${name}: trims ${a.trims} (off ${b.trims}), over not allowed ${a.overNotAllowed.toFixed(2)} mm (off ${b.overNotAllowed.toFixed(2)}), ${copies(on1).length} copies`);
}

const ring = (id: string, x: number, y: number, sz: number) => ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("running"), paths: [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + sz, y] }, { p: [x + sz, y + sz] }, { p: [x, y + sz] }] }] }) as DesignObject;
const sq: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [ring("Q", 30, 30, 40), col("AS", 30, 15, 30, 30), col("AD", 70, 15, 70, 30), col("BD", 70, 70, 70, 85), col("BS", 30, 70, 30, 85)] };
const sqOn = optimizeDesignAWith(eng, sq, P).doc.objects, sqOff = optimizeDesignAWith(eng, sq, { ...P, sparse: false }).doc.objects;
const m7 = measurePlan(sqOn, planWith(eng, { ...sq, objects: sqOn }));
check(m7.overNotAllowed < 1e-6 && trimsOf(sq, sqOn) === trimsOf(sq, sqOff), `rz.7 prova 2b: no piece over the sewing beyond the limit (${m7.overNotAllowed.toFixed(2)} mm; copies ${copies(sqOn).map((o) => o.id).join(" ") || "none"}), trims ${trimsOf(sq, sqOn)} as without ${trimsOf(sq, sqOff)}`);

done("r sparse satin");
