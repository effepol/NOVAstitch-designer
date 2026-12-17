// Module r: expected results written BEFORE the code (night rev 2290), the layered 3D complete as in contract
// rev 2166–2167: «Il pezzo si cuce sempre intero, da una testata all'altra, in uno dei due versi; copre ciò che è cucito
// prima. Entrata e uscita dove servono lungo la colonna: dall'entrata un passaggio nascosto sotto la colonna (verrà
// coperta) fino a una testata; poi tutta la colonna fino all'altra testata; da lì un satin rado sulla colonna già
// cucita fino all'uscita. Niente tratti dentro gli strati.» Today the route enters and leaves a piece only at its heads
// (the sparse satin back only to the head it was entered from, odd layers): the entry and the exit along the column
// are what is missing.
// Judged on what Ottimizza delivers (the forced design if applied, the design as drawn if «lasciato com'è»).
//
// The human decision-maker's file 3d-a-strati (attesi-3d.json: «Satin 2» a 3D piece of 2 layers, «Satin 3» a satin;
// the gap between them is 1.4 mm at Satin 3's first head, 2.5 mm in the middle, more than 4 mm at the 3D heads), as
// drawn and reversed (rev 2257):
// - t3.1 1 trim (the final one; today 2);
// - t3.2 the 3D piece whole, once: one object of its own, no visit «-vN», its needle points from one head to the
//   other (first and last within 1.5 mm of the opposite head rows, the rows between the rails' ends);
// - t3.3 no straight stitch in sight in one go beyond 3 mm, nothing over the sewing beyond the limit, no travel with
//   the thread cut;
// - t3.4 the two orders: the same trims, in sight within 20% of each other (rev 2257).
// Two cases made here, a straight 3D piece of 40 mm (rails y 50 and 53, x 30 to 70) and a satin column 3 mm wide at
// x 48 to 51:
// - t3.5 entry along the column: the column drawn before the piece, from y 40 down to y 51.5 (its end under the
//   middle of the piece): 1 trim; the column before the piece; the piece whole; between them nothing in sight beyond
//   1 mm (the way in is hidden under the piece);
// - t3.6 exit along the column: the column drawn after the piece and crossing it (y 40 to 63, on top of it): 1 trim;
//   the piece before the column; the piece whole, then a sparse copy «-rz» from the head it ends at back to the column
//   (span.sparse, its end within 3 mm of x 48–51); nothing in sight beyond 3 mm in one go; nothing over the sewing
//   beyond the limit.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import file3d from "./attesi-3d.json";

const eng = new StitchEngine() as unknown as StradaAEngine;
const base = file3d as unknown as StitchDocument;
const P3 = base.objects[0] as DesignObject, SAT = base.objects[1] as DesignObject;
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const answer = (doc: StitchDocument) => stradaAAnswer(eng, { doc, params: { rounds: 150, tries: 400 } as never });
const delivered = (doc: StitchDocument) => { const r = answer(doc); return r.report.verdict.keep === "after" ? r.doc : doc; };
const measure = (doc: StitchDocument) => measurePlan(doc.objects, planWith(eng, doc));
/** The needle points of the objects whose id is exactly `id`, in the order sewn. */
const pointsOf = (doc: StitchDocument, id: string): Vec2[] => {
  const p = planWith(eng, doc), out: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (doc.objects[p.objects[i]]?.id === id && !(p.flags[i] & FLAG.COMMANDS)) out.push([p.coords[2 * i], p.coords[2 * i + 1]]);
  return out;
};
const overNo = (m: ReturnType<typeof measure>) => m.pieces.filter((x) => x.length > 1 + 1e-9).length;
/** The piece whole: one object with its id, no visit of it, first and last needle point at opposite heads. */
const whole = (doc: StitchDocument, piece: DesignObject) => {
  const ids = doc.objects.map((o) => o.id), pts = pointsOf(doc, piece.id);
  const one = ids.filter((x) => x === piece.id).length === 1 && !ids.some((x) => x.startsWith(`${piece.id}-v`));
  // a head: the row between the two rails' ends (the satin ends on it, anywhere between the rails)
  const r0 = piece.paths[0].nodes.map((n) => n.p as Vec2), r1 = piece.paths[1].nodes.map((n) => n.p as Vec2);
  const rowA: [Vec2, Vec2] = [r0[0], r1[0]], rowB: [Vec2, Vec2] = [r0[r0.length - 1], r1[r1.length - 1]];
  const toRow = (p: Vec2, [a, b]: [Vec2, Vec2]) => {
    const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)));
    return d2(p, [a[0] + t * vx, a[1] + t * vy]);
  };
  const f = pts[0], l = pts[pts.length - 1];
  const ends = pts.length > 1 && Math.min(Math.max(toRow(f, rowA), toRow(l, rowB)), Math.max(toRow(f, rowB), toRow(l, rowA))) < 1.5;
  return { ok: one && ends, why: `${ids.join(" ")}; first ${JSON.stringify(pts[0]?.map((v) => +v.toFixed(1)))} last ${JSON.stringify(pts[pts.length - 1]?.map((v) => +v.toFixed(1)))}` };
};

// t3.1–t3.4
const sights: number[] = [], trimsBy: number[] = [];
for (const [name, ord] of [["com'è", [0, 1]], ["inverso", [1, 0]]] as const) {
  const doc: StitchDocument = { ...base, objects: ord.map((k) => base.objects[k] as DesignObject) };
  const out = delivered(doc), m = measure(out), mb = measure(doc);
  check(m.trims === 1, `t3.1 ${name}: 1 trim (${mb.trims} → ${m.trims})`);
  const w = whole(out, P3);
  check(w.ok, `t3.2 ${name}: the 3D piece whole, head to head (${w.why})`);
  check(m.longestSight <= 3 + 1e-6 && overNo(m) === 0 && m.afterTrim < 1e-6, `t3.3 ${name}: in sight in one go ${m.longestSight.toFixed(2)} mm, over not allowed ${overNo(m)}, thread cut ${m.afterTrim.toFixed(1)} mm`);
  sights.push(m.sight); trimsBy.push(m.trims);
}
check(trimsBy[0] === trimsBy[1] && Math.abs(sights[0] - sights[1]) <= 0.2 * Math.max(sights[0], sights[1]) + 1e-6, `t3.4 the two orders: trims ${trimsBy.join(" / ")}, in sight ${sights.map((s) => s.toFixed(1)).join(" / ")} mm`);

// the two cases made here
const rails = (y0: number, y1: number, x0: number, x1: number): DesignObject["paths"] => [
  { closed: false, nodes: [{ p: [x0, y0] }, { p: [x1, y0] }] },
  { closed: false, nodes: [{ p: [x0, y1] }, { p: [x1, y1] }] },
];
const colRails = (ya: number, yb: number): DesignObject["paths"] => [
  { closed: false, nodes: [{ p: [48, ya] }, { p: [48, yb] }] },
  { closed: false, nodes: [{ p: [51, ya] }, { p: [51, yb] }] },
];
const X: DesignObject = { ...P3, id: "X", name: "X", paths: rails(50, 53, 30, 70) };

// t3.5
{
  const C: DesignObject = { ...SAT, id: "C", name: "C", paths: colRails(40, 51.5) };
  const doc: StitchDocument = { ...base, objects: [C, X] };
  const out = delivered(doc), m = measure(out), ids = out.objects.map((o) => o.id);
  check(m.trims === 1, `t3.5 entry along the piece: 1 trim (${measure(doc).trims} → ${m.trims})`);
  check(ids.indexOf("C") >= 0 && ids.indexOf("C") < ids.indexOf("X"), `t3.5 the column before the piece (${ids.join(" ")})`);
  const w = whole(out, X);
  check(w.ok, `t3.5 the piece whole (${w.why})`);
  check(m.longestSight <= 1 + 1e-6 && overNo(m) === 0, `t3.5 the way in hidden: in sight in one go ${m.longestSight.toFixed(2)} mm, over not allowed ${overNo(m)}`);
}

// t3.6
{
  const C: DesignObject = { ...SAT, id: "C", name: "C", paths: colRails(40, 63) };
  const doc: StitchDocument = { ...base, objects: [X, C] };
  const out = delivered(doc), m = measure(out), ids = out.objects.map((o) => o.id);
  check(m.trims === 1, `t3.6 exit along the piece: 1 trim (${measure(doc).trims} → ${m.trims})`);
  check(ids.indexOf("X") >= 0 && ids.indexOf("X") < ids.indexOf("C"), `t3.6 the piece before the column (${ids.join(" ")})`);
  const w = whole(out, X);
  check(w.ok, `t3.6 the piece whole (${w.why})`);
  const rz = out.objects.find((o) => o.id.startsWith("X-rz")) as (DesignObject & { span?: { from: Vec2; to: Vec2; sparse?: boolean } }) | undefined;
  check(!!rz && rz.span?.sparse === true && rz.span.to[0] > 45 && rz.span.to[0] < 54, `t3.6 the sparse satin back to the column (${rz ? `${rz.id} ${JSON.stringify(rz.span)}` : "no -rz"})`);
  check(m.longestSight <= 3 + 1e-6 && overNo(m) === 0, `t3.6 in sight in one go ${m.longestSight.toFixed(2)} mm, over not allowed ${overNo(m)}`);
}

done("attesi3d");
