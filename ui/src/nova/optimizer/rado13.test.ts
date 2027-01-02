// Module r (rev 2321 point 3, rev 2323/2325): the sparse satin of 13 «MIL», and the judge's model of it against 0's engine.
// The letters «MIL» of 13 (one thread, 45 objects). With the judge pricing per mm (#469) the route sews over the head of
// M's serif omxdr7auh5v1iyp a sparse copy «-rz1», span 1.59 mm, on a column narrower than 1 mm; before rev 2325 the
// engine sewed it with no row (only travel along the centre) and the judge priced it with one: the copy is kept here as
// the route made it (rado-13-copia.json).
// - rz13.1 rev 2323/2325 (the human decision-maker): the engine sews the copy with at least one row, rail to rail; every stitch a
//   travel (the first: the needle down where the thread lands, alone in its plan);
// - rz13.2 rev 2120: its stitches at least 0.4 mm inside both heads;
// - rz13.3 the judge's model (sparseAsSewn, rev 2122) against the engine on the copy: the first and last stitch within
//   0.05 mm, the thread within 0.2 mm (the engine's row is slanted as the column's guides, the model's square);
// - rz13.4 the same on 0's columns of #475 (0.4 and 0.8 mm wide: along the centre with one row in the middle) and on a
//   wide column with no row in the stretch (the grid's row nearest the middle): within 0.01 mm;
// - rz13.5 the whole piece optimized: the same trims as with the sparse satin off, no more over the sewing not allowed.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { optimizeDesignAWith, planWith } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import { rails } from "./postman";
import { sparseAsSewn, copyRoute } from "./stradaA";
import copia from "./rado-13-copia.json";
import piece from "./rado-13-pezzo.json";
import { PROGRAM_SEARCH } from "./params";

void satin; // fontkit loads the engine (as rado.test)
const eng = optimizerEngine();
type Span = { from: Vec2; to: Vec2; underlay?: string; sparse?: boolean };
const spanOf = (o: DesignObject) => (o as DesignObject & { span?: Span }).span;
const d = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const seg = (q: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0; return Math.hypot(a[0] + u * dx - q[0], a[1] + u * dy - q[1]); };
const toRail = (q: Vec2, r: Vec2[]) => { let m = Infinity; for (let k = 1; k < r.length; k++) m = Math.min(m, seg(q, r[k - 1], r[k])); return m; };

// the copy alone, as the engine sews it: its stitches (no trim, no jump) and their flags
const base = copia as unknown as StitchDocument;
const sewn = (o: DesignObject) => {
  const plan = planWith(eng, { ...base, objects: [o] }), pts: { p: Vec2; f: number }[] = [];
  for (let i = 0; i < plan.objects.length; i++) if (plan.objects[i] === 0 && !(plan.flags[i] & (FLAG.TRIM | FLAG.JUMP))) pts.push({ p: [plan.coords[2 * i], plan.coords[2 * i + 1]], f: plan.flags[i] });
  // the plan's first point of an object repeats its first stitch (its way in): once
  return pts.filter((x, i) => !i || d(x.p, pts[i - 1].p) > 1e-9);
};
// rows, rail to rail, as 0 counts them (satin.rs sparse_rows): the times the stitches change rail (about as near both: none)
const rowsOf = (pts: Vec2[], x: Vec2[], y: Vec2[]) => {
  let last: boolean | null = null, n = 0;
  for (const q of pts) {
    const a = toRail(q, x), b = toRail(q, y);
    if (Math.abs(a - b) <= 0.1) continue;
    if (last !== null && last !== b < a) n++;
    last = b < a;
  }
  return n;
};
const vsModel = (o: DesignObject) => {
  const sp = spanOf(o)!, pts = sewn(o), [x, y] = rails(o)!, m = sparseAsSewn({ x, y }, sp.from, sp.to);
  let len = d(sp.from, pts[0].p);
  for (let i = 1; i < pts.length; i++) len += d(pts[i - 1].p, pts[i].p);
  return { pts, x, y, first: d(pts[0].p, m.first), last: d(pts[pts.length - 1].p, m.last), len, model: m.len };
};

const rz = base.objects[0];
const c = vsModel(rz);
const rows = rowsOf(c.pts.map((q) => q.p), c.x, c.y);
check(spanOf(rz)?.sparse === true && rows >= 1 && c.pts.slice(1).every((q) => q.f & FLAG.TRAVEL), `rz13.1 the copy ${rz.id} sewn with ${rows} row(s), ${c.pts.length} stitches, all travel after the first (the needle down where the thread lands)`);
const heads: [Vec2, Vec2][] = [[c.x[0], c.y[0]], [c.x[c.x.length - 1], c.y[c.y.length - 1]]];
const inside = Math.min(...c.pts.map((q) => Math.min(...heads.map(([a, b]) => seg(q.p, a, b)))));
check(inside >= 0.4, `rz13.2 its stitches ${inside.toFixed(2)} mm inside the heads`);
check(c.first <= 0.05 && c.last <= 0.05 && Math.abs(c.len - c.model) <= 0.2, `rz13.3 the judge's model against the engine: first ${c.first.toFixed(3)}, last ${c.last.toFixed(3)} mm, thread ${c.model.toFixed(2)} against ${c.len.toFixed(2)} mm`);

// 0's columns (#475 a_sparse_passage_always_has_a_row) and a wide one with no row in the stretch
const col = (w: number, a: number, b: number): DesignObject =>
  ({ ...rz, id: "col", paths: [{ closed: false, nodes: [{ p: [10, 40] }, { p: [20, 40] }] }, { closed: false, nodes: [{ p: [10, 40 + w] }, { p: [20, 40 + w] }] }], span: { from: [a, 40 + w / 2], to: [b, 40 + w / 2], underlay: "none", sparse: true } }) as unknown as DesignObject;
const cases: [number, number, number][] = [[0.4, 15, 16.42], [0.4, 11, 19], [0.8, 18.58, 20], [0.8, 16.42, 15], [2, 13.1, 13.5], [4, 13.5, 13.1]];
const bad = cases.flatMap(([w, a, b]) => {
  const r = vsModel(col(w, a, b)), n = rowsOf(r.pts.map((q) => q.p), r.x, r.y);
  return n >= 1 && r.first <= 0.01 && r.last <= 0.01 && Math.abs(r.len - r.model) <= 0.01 ? [] : [`w ${w} ${a}→${b}: rows ${n}, first ${r.first.toFixed(3)}, last ${r.last.toFixed(3)}, thread ${r.model.toFixed(2)}/${r.len.toFixed(2)}`];
});
check(!bad.length, `rz13.4 the judge's model against the engine on ${cases.length} columns${bad.length ? `: ${bad.join("; ")}` : ""}`);

// the whole piece
const P = PROGRAM_SEARCH;
const doc = piece as unknown as StitchDocument;
const trimsOf = (objs: DesignObject[]) => { let n = 0; for (const f of planWith(eng, { ...doc, objects: objs }).flags) if (f & FLAG.TRIM) n++; return n; };
const on = optimizeDesignAWith(eng, doc, P).doc.objects, off = optimizeDesignAWith(eng, doc, { ...P, sparse: false }).doc.objects;
const mOn = measurePlan(on, planWith(eng, { ...doc, objects: on })), mOff = measurePlan(off, planWith(eng, { ...doc, objects: off }));
const copies = on.filter((o) => /-rz\d+$/.test(o.id)).length;
check(trimsOf(on) === trimsOf(off) && mOn.overNotAllowed <= mOff.overNotAllowed + 1e-6, `rz13.5 the piece: ${copies} sparse copies, trims ${trimsOf(on)} (off ${trimsOf(off)}), over not allowed ${mOn.overNotAllowed.toFixed(2)} mm (off ${mOff.overNotAllowed.toFixed(2)}), in sight ${mOn.sight.toFixed(2)} (off ${mOff.sight.toFixed(2)})`);
// rz13.6 a walk copied: a stretch over two moves still names its first move, the copy's own; else it was left out of the
// route and the engine sewed straight there (board B262)
const moves: any[] = [{ key: "a" }, { key: "b" }];
for (const m of moves) m.sparse = [{ col: "c", a: [0, 0], b: [1, 0], run: { first: moves[0], to: [2, 0] } }];
const twin = copyRoute(moves);
check(twin.every((m, i) => m !== moves[i] && m.sparse[0].run.first === twin[0]) && moves[1].sparse[0].run.first === moves[0], "rz13.6 a copied walk names its own first move");
done("r sparse satin of 13 «MIL», the judge's model against the engine (rev 2325)");
