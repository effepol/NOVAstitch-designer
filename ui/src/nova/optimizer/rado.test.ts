// Module r: the sparse satin over a column already sewn (rev 2085–2089, 2093, 2113; 0's engine, span.sparse).
// A ladder: two long columns L and R, 12 mm apart, and three rungs between them, one thread. A move runs along L where it
// is already sewn, away from its heads, and the route sews it sparse, a copy «L-rzN» with span.sparse.
// - rz.1 at least one «-rzN», each with span.sparse true and no underlay;
// - rz.2 rev 2113, 2117 (Signor Poletti): each runs ALONG its column: the stretch along the column's direction at
//   least SPARSE_MIN (1 mm) and at least half the copy's span, its ends more than 0.5 mm from where the rails end;
// - rz.3 rev 2116: the same trims as with the sparse satin off (the moves it forbids stay as before);
// - rz.4 the measure (planMeasure): the sparse stitches are «rado», at least the length of the copies' spans (the first
//   stitch, from span.from, included: over a narrow column 0's engine crosses it in that one stitch);
// - rz.5 sparse false: no «-rzN»;
// - rz.6 rev 2113: a long column H crossed ACROSS by moves between short columns above and below it: no «-rzN» (across
//   a column the move stays straight within 1 mm, else it is forbidden);
// - rz.7 rev 2117: prova 2b (a square of running, four columns at its corners): no copy on a column's head (an end of
//   the piece within 0.5 mm of where the rails end), the same trims as with the sparse satin off.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";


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

const col = (id: string, x0: number, y0: number, x1: number, y1: number) => ({ ...satin(id, x0, y0, x1, y1, 3), thread: "k1" }) as DesignObject;
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [col("L", 0, 0, 0, 40), col("R", 12, 0, 12, 40), col("S1", 1.5, 8, 10.5, 8), col("S2", 1.5, 20, 10.5, 20), col("S3", 1.5, 32, 10.5, 32)] };
const out = optimizeDesignAWith(eng, doc, P).doc.objects;
const rz = copies(out);
check(rz.length > 0 && rz.every((o) => spanOf(o)?.sparse === true && spanOf(o)?.underlay === "none"),
  `rz.1 copies sewn sparse, span.sparse, no underlay (${rz.map((o) => o.id).join(" ")})`);
const along = rz.map((o) => { const s = spanOf(o)!, dir = dirAt(o, [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2]); return [Math.abs((s.to[0] - s.from[0]) * dir[0] + (s.to[1] - s.from[1]) * dir[1]), d2(s.from, s.to)]; });
const headGap = rz.map((o) => { const s = spanOf(o)!, ends = o.paths.slice(0, 2).flatMap((q) => [q.nodes[0].p as number[], q.nodes[q.nodes.length - 1].p as number[]]); return Math.min(...[s.from, s.to].map((q) => Math.min(Math.abs(q[1] - Math.min(...ends.map((e) => e[1]))), Math.abs(q[1] - Math.max(...ends.map((e) => e[1])))))); });
check(along.every(([a, L]) => a >= 1 - 1e-6 && a >= 0.5 * L - 1e-6) && headGap.every((g) => g > 0.5), `rz.2 each runs along its column (${along.map(([a, L]) => `${a.toFixed(2)}/${L.toFixed(2)}`).join(" ")} mm), away from its heads (${headGap.map((g) => g.toFixed(2)).join(" ")} mm)`);
const off = optimizeDesignAWith(eng, doc, { ...P, sparse: false }).doc.objects;
check(trimsOf(doc, out) === trimsOf(doc, off), `rz.3 the same trims as without (${trimsOf(doc, out)}, without ${trimsOf(doc, off)})`);
const m = measurePlan(out, planWith(eng, { ...doc, objects: out }));
const spans = rz.reduce((t, o) => t + d2(spanOf(o)!.from, spanOf(o)!.to), 0);
check(m.sparse >= spans - 0.05, `rz.4 «rado» ${m.sparse.toFixed(2)} mm, at least the spans ${spans.toFixed(2)} mm`);
check(!copies(off).length, `rz.5 sparse false: no copy (${copies(off).map((o) => o.id).join(" ")})`);

const across: StitchDocument = {
  ...emptyDoc(),
  threads: [RED],
  objects: [col("H", 0, 10, 40, 10), col("A1", 5, 2, 5, 7), col("B1", 12, 13, 12, 18), col("A2", 19, 2, 19, 7), col("B2", 26, 13, 26, 18), col("A3", 33, 2, 33, 7)],
};
const ac = optimizeDesignAWith(eng, across, P).doc.objects;
check(!copies(ac).length, `rz.6 across a column: no sparse copy (${ac.map((o) => o.id).join(" ")})`);

const ring = (id: string, x: number, y: number, sz: number) => ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("running"), paths: [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + sz, y] }, { p: [x + sz, y + sz] }, { p: [x, y + sz] }] }] }) as DesignObject;
const sq: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [ring("Q", 30, 30, 40), col("AS", 30, 15, 30, 30), col("AD", 70, 15, 70, 30), col("BD", 70, 70, 70, 85), col("BS", 30, 70, 30, 85)] };
const sqOn = optimizeDesignAWith(eng, sq, P).doc.objects, sqOff = optimizeDesignAWith(eng, sq, { ...P, sparse: false }).doc.objects;
check(!copies(sqOn).length && trimsOf(sq, sqOn) === trimsOf(sq, sqOff), `rz.7 prova 2b: no copy on a column's head (${copies(sqOn).map((o) => o.id).join(" ")}), trims ${trimsOf(sq, sqOn)} as without ${trimsOf(sq, sqOff)}`);

done("r sparse satin");
