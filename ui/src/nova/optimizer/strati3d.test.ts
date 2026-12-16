// Module r: the layered 3D in «Ottimizza disegno» (contract rev 2166–2168, on module 0's PR B: the whole piece from the
// head the caller chooses, the hidden entry from the S, the sparse satin on the final layer for a copy with span.sparse).
// The piece enters the route whole, as an open line from head to head along its centre; the route gives the engine
// the head as the piece's S. A piece that ends at the head it was entered from (an odd number of layers, as the engine
// sews it) leaves by the other head with the sparse satin back over it: a copy «<piece>-rzN» with span.sparse.
// - s3.1 t04 (a fill and a piece of 2 layers): the piece joined to the fill, its S on a head, no «-rz» copy; one trim
//   fewer than the design as drawn (2 → 1);
// - s3.2 3 layers: the copy «X-rz1» right after the piece, span.sparse, from the piece's S to the other head; the
//   thread leaves the piece by the other head;
// - s3.3 for 2, 3 and 4 layers and a narrow piece (1.2 mm): the thread leaves the piece by the head opposite the one
//   it entered (the end read from the engine's plan; on t04 no width from 3.4 to 0.8 mm makes the engine leave a
//   layer out, so the plan and the number of layers agree here);
// - s3.4 a piece with the user's S, and a locked one: as drawn (no S of the route's, no copy);
// - s3.5 the head chosen by the route: a column 2.7 mm from the piece's first head: the piece entered from the head
//   that joins it to the column, no trim between them;
// - s3.6 the metro: no piece over the sewing beyond the limit; in sight at most 1 mm more than the design as drawn (the
//   way into the sparse copy: the engine starts it on a rail).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import { centre } from "./postman";
import t04 from "./strati3d-t04.json";

void emptyDoc; void satin; void defaultStitch;
const eng = new StitchEngine() as unknown as StradaAEngine;
const base = t04 as unknown as StitchDocument;
const X0 = base.objects.find((o) => o.id === "X")!;
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const heads = (o: DesignObject): [Vec2, Vec2] => { const c = centre(o)!; return [c[0], c[c.length - 1]]; };
const withX = (x: Partial<DesignObject>, layers?: number): StitchDocument => ({
  ...base,
  objects: base.objects.map((o) => (o.id === "X" ? ({ ...o, ...x, stitch: { ...(o.stitch as object), ...(layers ? { layers } : {}) } } as DesignObject) : o)),
});
/** The plan's stitches of the objects whose id starts with `id`, in the order sewn. */
const stitchesOf = (doc: StitchDocument, id: string) => {
  const pl = planWith(eng, doc), out: Vec2[] = [];
  for (let i = 0; i < pl.objects.length; i++) if (doc.objects[pl.objects[i]]?.id.startsWith(id)) out.push([pl.coords[2 * i], pl.coords[2 * i + 1]]);
  return out;
};
const trims = (doc: StitchDocument) => measurePlan(doc.objects, planWith(eng, doc)).trims;

// s3.1
{
  const a = optimizeDesignAWith(eng, base, {});
  const x = a.doc.objects.filter((o) => o.id.startsWith("X"));
  const [h0, h1] = heads(X0);
  const S = a.doc.objects.find((o) => o.id === "X")?.start as Vec2 | undefined;
  check(x.length === 1 && !!S && Math.min(d2(S, h0), d2(S, h1)) < 0.05, `s3.1 t04: the piece whole, its S on a head (${x.map((o) => o.id).join(" ")}, S ${JSON.stringify(S)})`);
  check(trims(a.doc) === 1 && trims(base) === 2, `s3.1 t04: trims ${trims(base)} → ${trims(a.doc)} (2 → 1)`);
}

// s3.2
{
  const doc = withX({}, 3);
  const a = optimizeDesignAWith(eng, doc, {});
  const ids = a.doc.objects.map((o) => o.id), k = ids.indexOf("X");
  const rz = a.doc.objects[k + 1] as DesignObject & { span?: { from: Vec2; to: Vec2; sparse?: boolean } };
  const S = a.doc.objects[k]?.start as Vec2 | undefined, [h0, h1] = heads(X0), far = S && d2(S, h0) < d2(S, h1) ? h1 : h0;
  check(k >= 0 && rz?.id === "X-rz1" && rz.span?.sparse === true && !!S && d2(rz.span.from, S) < 1e-6 && d2(rz.span.to, far) < 1e-6, `s3.2 3 layers: X, then X-rz1 (span.sparse) from its S to the other head (${ids.join(" ")})`);
  const st = stitchesOf(a.doc, "X");
  check(st.length > 0 && d2(st[st.length - 1], far) < 2.5, `s3.2 3 layers: the thread leaves by the other head (last ${JSON.stringify(st[st.length - 1]?.map((v) => +v.toFixed(2)))}, head ${JSON.stringify(far)})`);
}

// s3.3
for (const [name, layers, narrow] of [["2 layers", 2, false], ["3 layers", 3, false], ["4 layers", 4, false], ["narrow, 3 layers", 3, true]] as const) {
  const doc = narrow ? { ...withX({}, layers), objects: withX({}, layers).objects.map((o) => (o.id === "X" ? ({ ...o, stitch: { ...(o.stitch as object), width: 1.2, shrinkPerLayer: 0.6 } } as DesignObject) : o)) } : withX({}, layers);
  const a = optimizeDesignAWith(eng, doc, {});
  const X = a.doc.objects.find((o) => o.id === "X")!, S = X.start as Vec2, [h0, h1] = heads(X0), far = d2(S, h0) < d2(S, h1) ? h1 : h0;
  const st = stitchesOf(a.doc, "X");
  check(st.length > 0 && d2(st[st.length - 1], far) < 2.5, `s3.3 ${name}: the thread leaves the piece by the other head (${a.doc.objects.filter((o) => o.id.startsWith("X")).map((o) => o.id).join(" ")}; last ${d2(st[st.length - 1], far).toFixed(2)} mm from it)`);
}

// s3.4
{
  const [h0] = heads(X0);
  for (const [name, x] of [["the user's S", { start: [34, 28] as Vec2 }], ["locked", { locked: true }]] as const) {
    const a = optimizeDesignAWith(eng, withX(x), {});
    const X = a.doc.objects.filter((o) => o.id.startsWith("X"));
    check(X.length === 1 && JSON.stringify(X[0].start ?? null) === JSON.stringify((x as { start?: Vec2 }).start ?? null), `s3.4 ${name}: the piece as drawn (${X.map((o) => `${o.id} S ${JSON.stringify(o.start ?? null)}`).join(" ")})`);
  }
  void h0;
}

// s3.5
{
  const [h0, h1] = heads(X0);
  const C: DesignObject = { ...X0, id: "C", name: "C", stitch: { ...(X0.stitch as object), type: "satin" } as DesignObject["stitch"], paths: [{ closed: false, nodes: [{ p: [20, 21.5] }, { p: [29.5, 21.5] }] }, { closed: false, nodes: [{ p: [20, 24.5] }, { p: [29.5, 24.5] }] }] };
  const doc: StitchDocument = { ...base, objects: [X0, C] };
  const a = optimizeDesignAWith(eng, doc, {});
  const X = a.doc.objects.find((o) => o.id === "X")!, S = X.start as Vec2;
  // the column ends 2.7 mm from the first head (h0), within «Cucito attraverso» (3 mm): sewn last, the piece is entered from h1 and ends at h0, else the column
  // first and the piece from h0; either way no trim between them
  const order = a.doc.objects.map((o) => o.id).join(" "), xFirst = order.indexOf("X") < order.indexOf("C");
  check(!!S && d2(S, xFirst ? h1 : h0) < 0.05, `s3.5 the head chosen by the route (${order}; S ${JSON.stringify(S)})`);
  check(trims(a.doc) === 1, `s3.5 no trim between the piece and the column (trims ${trims(a.doc)}, as drawn ${trims(doc)})`);
}

// s3.6
for (const layers of [2, 3]) {
  const doc = withX({}, layers), a = optimizeDesignAWith(eng, doc, {});
  const mb = measurePlan(doc.objects, planWith(eng, doc)), ma = measurePlan(a.doc.objects, planWith(eng, a.doc));
  const overNo = (m: typeof ma) => m.pieces.filter((x) => x.length > 1 + 1e-9).length;
  // in sight at most 1 mm more: the way into the sparse copy (the engine starts it on a rail, ~1 mm from the piece's end)
  check(overNo(ma) === 0 && ma.sight <= mb.sight + 1, `s3.6 ${layers} layers: nothing over the sewing beyond the limit (${overNo(ma)}), in sight ${mb.sight.toFixed(2)} → ${ma.sight.toFixed(2)} mm`);
}

done("strati3d");
