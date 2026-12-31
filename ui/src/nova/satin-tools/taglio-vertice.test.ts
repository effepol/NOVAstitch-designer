// Module m, B201 (the human decision-maker, 31/12): the «+» offers a cut that solves. The decision-maker's K, one cut
// (between arm and leg): the red piece (stem and leg) gets a cut whose end on the notch between stem and leg is
// exactly the notch's vertex, the line wholly inside the shape, and with it the red is gone. A red piece no single cut
// solves gets none (the shortest was offered, which solved nothing).
//   tv.1 the K: the offered cut ends on the notch's vertex and solves;
//   tv.2 an H with no cut: no cut offered (two are needed).

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, Vec2 } from "../../types";
import { planSplit, type Line } from "./split";
import { shape } from "./fixtures";
import "./texts";

const made = (outer: Vec2[]) => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ ...shape("forma", [outer]), thread: "T1" } as DesignObject] });
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

void (async () => {
  // --- tv.1 the K (the decision-maker's, from the photo of 31/12, mm, y down) ----------------------------------------
  const K: Vec2[] = [[0, 1.7], [12.8, 0], [12.9, 23], [23.3, 1.1], [40.1, 7.4], [15.6, 30.4], [37.3, 60.3], [27.3, 59.5], [10.2, 35.7], [11.8, 56.2], [0.4, 55.9]];
  const k = made(K);
  const cuts: Line[] = [[[12.9, 23], [15.6, 30.4]]];
  const p = planSplit(k, { id: "forma", cuts, directions: [] })!;
  const offer = p.blocked[0]?.cut;
  check(p.blocked.length === 1 && !!offer && offer.some((q) => near(q, [10.2, 35.7])), `tv.1 the K, one cut: the red piece's offer ends on the notch's vertex (10.2, 35.7) (${JSON.stringify(offer)})`);
  const q = offer ? planSplit(k, { id: "forma", cuts: [...cuts, offer], directions: [] }) : null;
  check(!!q && q.blocked.length === 0, `tv.1 the K: with the offer, no red (${q?.blocked.length})`);

  // --- tv.2 an H with no cut -----------------------------------------------------------------------------------------
  const H: Vec2[] = [[20, 15], [30, 15], [30, 45], [70, 45], [70, 15], [80, 15], [80, 85], [70, 85], [70, 55], [30, 55], [30, 85], [20, 85]];
  const h = planSplit(made(H), { id: "forma", cuts: [], directions: [] })!;
  check(h.blocked.length === 1 && h.blocked[0].cut === null, `tv.2 the H, no cut: one red piece and no cut offered (${JSON.stringify(h.blocked.map((b) => b.cut))})`);
  done("Il «+» propone un taglio che risolve, sul vertice dell'incavo (B201)");
})();
