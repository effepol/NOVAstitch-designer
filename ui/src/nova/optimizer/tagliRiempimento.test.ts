// Module r (board B49, B51; rev 2453, human decision-maker): the price of a trim to a fill. The way from the fill's border to its middle (`inner`) is
// thread only for a move that goes on under the fill; next to a trim nothing is sewn there. Before, it was priced in the
// trim too, twice between two fills: the trim over a fill still to sew cost less than the one to the fill next to it.
// - tr.1 the price: a trim costs its own length, with or without `inner`; a covered move and one in sight keep it; a
//   trim against the order rule still costs a trim more;
// - tr.2 the case v1-02 of the bench (C1, F1, F2, C2, C3 side by side, one colour, all farther than 3 mm apart), in the
//   design's order and in the opposite one: the pieces sewn one after the other as they lie, no jump over a fill, the
//   route's travel with the thread cut 29 mm at most (55 and 59.5 before), trims as in the design.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { priceMove } from "./stradaA";

const none = new Set<string>(), OVER = 1, cost = (m: Parameters<typeof priceMove>[0], late: ReadonlySet<string> = none) => priceMove(m, late, OVER).cost;
const cut = { key: "a", w: 6, cov: null, trim: true }, under = { key: "b", w: 2, cov: [[0]] }, sight = { key: "c", w: 2, cov: null };
check(cost({ ...cut, inner: 64 }) === cost(cut), `tr.1 a trim to a fill costs its own length (${cost({ ...cut, inner: 64 })}, without the way inside ${cost(cut)})`);
check(cost({ ...under, inner: 30 }) === cost(under) + 30 && cost({ ...sight, inner: 30 }) === cost(sight) + 30, "tr.1 a move that goes on under the fill still pays the way inside");
check(cost(cut, new Set(["o:a"])) - cost(cut) > 1e4, "tr.1 a trim against the order rule still costs a trim more");

const eng = new StitchEngine() as unknown as StradaAEngine, Y0 = 20, Y1 = 80;
const obj = (id: string, type: "satin" | "fill", x: number, w: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch(type),
     paths: type === "fill"
       ? [{ closed: true, nodes: [[x, Y0], [x + w, Y0], [x + w, Y1], [x, Y1]].map((p) => ({ p })) }]
       : [x, x + w].map((v) => ({ closed: false, nodes: [[v, Y0], [v, Y1]].map((p) => ({ p })) })) }) as unknown as DesignObject;
type Side = { trims: number; pieces: number; cutTravel: number };
for (const back of [false, true]) {
  const e = emptyDoc(), R = [obj("C1", "satin", 8, 3), obj("F1", "fill", 15, 25), obj("F2", "fill", 46, 25), obj("C2", "satin", 76, 3), obj("C3", "satin", 84, 3)];
  const d = { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: back ? R.reverse() : R, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
  const a = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { before: Side; after: Side } };
  const { before, after } = a.report, name = back ? "the opposite order" : "the design's order";
  const order = a.doc.objects.filter((o) => !/-rp\d+$/.test(o.id)).map((o) => o.id.replace(/-v\d+$/, "")).filter((id, i, l) => id !== l[i - 1]).join(" ");
  check(order === "C1 F1 F2 C2 C3" || order === "C3 C2 F2 F1 C1", `tr.2 ${name}: sewn as they lie (${order})`);
  // the way of the route itself (the design's own order is already short here, and the net keeps it)
  check(after.cutTravel <= 29.1 && after.trims === before.trims && after.pieces === 0,
    `tr.2 ${name}: cut travel ${before.cutTravel.toFixed(1)} → ${after.cutTravel.toFixed(1)} mm, trims ${before.trims} → ${after.trims}`);
}

done("tagliRiempimento");
