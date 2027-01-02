// Module m, B205 (the human decision-maker, 31/12): the parts of «Dividi e dirigi» cover the whole shape, no hole.
// A Y cut with two cuts from one vertex (the most natural way) left the triangle between the branches bare, about
// 8 × 12 mm, and nothing was said: the trunk's column stopped at the mouth of the trunk, the end made of the two cuts
// taken as flat. Now the column goes on to the vertex, to a point; a zone no column can cover is said and marked.
//   cy.1 the Y, two cuts from one vertex, cuts as a T, cuts far apart: nothing bare;
//   cy.2 the X with its middle cut as a T, the V cut from its notch, the A cut from its counter's tip: nothing bare;
//   cy.3 a zone left bare is said (the warning) and is in the plan, marked;
//   cy.5 B213 (the human decision-maker, «è il modo corretto»): the Y's trunk ends at the mouth, straight; the triangle
//        is a piece of its own, to the point; a shape with no hole (the «k» of asFill.test) is sewn as before;
//   cy.6 B219 (the human decision-maker, 31/12, the photos approved): two cuts meeting at a point on top of a trunk are
//        a triangle of its own even where nothing is bare and they turn less than 30° from the trunk's flanks: the T
//        and a bent Y, their trunks end at the mouth, straight, rows across;
//   cy.4 B208 (the human decision-maker): a zone of 1.5 mm² or more is said, below not; each zone on its own, not the sum.

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { applySplit, bareToSay, planSplit, splitWarnings, type Line, type SplitPlan } from "./split";
import { bareZones } from "./copertura";
import { shape } from "./fixtures";
import "./texts";

const made = (rings: Vec2[][]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ ...shape("forma", rings), thread: "T1" } as DesignObject] });
const bare = (rings: Vec2[][], cuts: Line[]) => {
  const d = applySplit(made(rings), { id: "forma", cuts, directions: [] } as never);
  const g = d.nova?.splitGroups?.[0];
  const z = bareZones(rings, d.objects.filter((o) => o.group === g?.id));
  return { g: !!g, mm2: z.reduce((a, b) => a + b.area, 0), big: z.filter((x) => x.area >= 1).length };
};

void (async () => {
  // --- cy.1 the Y ------------------------------------------------------------------------------------------------
  const Y: Vec2[][] = [[[46, 85], [54, 85], [54, 55], [80, 20], [74, 16], [50, 42], [26, 16], [20, 20], [46, 55]]];
  for (const [label, cuts] of [
    ["two cuts from one vertex", [[[50, 42], [46, 55]], [[50, 42], [54, 55]]]],
    ["cuts as a T", [[[46, 55], [54, 55]], [[50, 42], [50, 55]]]],
    ["cuts far apart", [[[46, 62], [54, 62]], [[50, 42], [50, 62]]]],
  ] as [string, Line[]][]) {
    const r = bare(Y, cuts);
    check(r.g && r.big === 0 && r.mm2 < 1, `cy.1 the Y, ${label}: nothing bare (${r.mm2.toFixed(1)} mm², before 41.5–77.3)`);
  }
  // --- cy.2 X, V, A -----------------------------------------------------------------------------------------------
  const X: Vec2[][] = [[[10, 10], [22, 10], [40, 38], [58, 10], [70, 10], [47, 47.5], [70, 85], [58, 85], [40, 57], [22, 85], [10, 85], [33, 47.5]]];
  const V: Vec2[][] = [[[10, 10], [22, 10], [40, 65], [58, 10], [70, 10], [46, 85], [34, 85]]];
  const K: Vec2[][] = [[[0, 0], [6, 0], [6, 24], [16, 14], [23, 14], [11.5, 25.5], [24, 42], [17, 42], [7.5, 29.5], [6, 31], [6, 42], [0, 42]]];
  const A: Vec2[][] = [[[10, 85], [34, 10], [46, 10], [70, 85], [58, 85], [52, 66], [28, 66], [22, 85]], [[31, 56], [49, 56], [40, 27]]];
  for (const [label, rings, cuts] of [
    ["the X, its middle cut as a T", X, [[[33, 47.5], [47, 47.5]], [[40, 38], [40, 47.5]], [[40, 57], [40, 47.5]]]],
    ["the V, two cuts from its notch", V, [[[40, 65], [37, 85]], [[40, 65], [43, 85]]]],
    ["the k, the triangle between stem, arm and leg (B214)", K, [[[6, 24], [6, 31]], [[6, 24], [11.5, 25.5]]]],
    ["the A, two cuts from its counter's tip", A, [[[40, 27], [37, 10]], [[40, 27], [43, 10]], [[28, 66], [31, 56]], [[52, 66], [49, 56]]]],
  ] as [string, Vec2[][], Line[]][]) {
    const r = bare(rings, cuts);
    check(r.g && r.big === 0 && r.mm2 < 1, `cy.2 ${label}: nothing bare (${r.mm2.toFixed(1)} mm²)`);
  }
  // --- cy.3 a zone left bare is said and marked -------------------------------------------------------------------
  const p = planSplit(made(Y), { id: "forma", cuts: [[[50, 42], [46, 55]], [[50, 42], [54, 55]]], directions: [] })!;
  check(!p.bare, "cy.3 the Y as cut: no bare zone in the plan");
  const zones = bareZones(Y, []);
  check(zones.length === 1 && Math.abs(zones[0].area - 1022) < 10, `cy.3 the measure: the Y with nothing on it is bare all over, 1022 mm² (${zones[0]?.area.toFixed(0)} mm²)`);
  const said = splitWarnings({ ...p, bare: zones } as SplitPlan, "studio");
  check(said.includes("m.split.bare"), `cy.3 a bare zone in the plan is said (${said.join(" ")})`);
  // --- cy.4 the threshold, 1.5 mm², zone by zone -----------------------------------------------------------------
  const z = (area: number) => ({ area, at: [0, 0] as Vec2, box: [0, 0, 1, 1] as [number, number, number, number] });
  check(bareToSay([z(1.5), z(1.6)]).length === 2 && bareToSay([z(1.49)]).length === 0, "cy.4 1.5 mm² or more is said, 1.49 is not");
  check(bareToSay([z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1), z(0.1)]).length === 0, "cy.4 twenty crumbs of 0.1 mm² (2 mm² in all) are not said: each zone on its own");
  const W: Vec2[][] = [[[5, 10], [15, 10], [25, 60], [35, 25], [45, 25], [55, 60], [65, 10], [75, 10], [60, 85], [50, 85], [40, 45], [30, 85], [20, 85]]];
  const pw = planSplit(made(W), { id: "forma", cuts: [[[40, 45], [35, 25]], [[40, 45], [45, 25]], [[25, 60], [20, 85]], [[25, 60], [30, 85]], [[55, 60], [50, 85]], [[55, 60], [60, 85]]], directions: [] })!;
  check(!pw.bare && !splitWarnings(pw, "studio").includes("m.split.bare"), "cy.4 the W cut from its vertices: its crumbs (under 0.1 mm² each) are not said");
  // --- cy.5 the triangle is a piece of its own --------------------------------------------------------------------
  const yd = applySplit(made(Y), { id: "forma", cuts: [[[50, 42], [46, 55]], [[50, 42], [54, 55]]], directions: [] } as never);
  const yg = yd.nova!.splitGroups![0];
  const ys = yd.objects.filter((o) => o.group === yg.id && o.stitch.type === "satin");
  const ends = (o: DesignObject) => [o.paths[0].nodes, o.paths[1].nodes].flatMap((n) => [n[0].p, n[n.length - 1].p]);
  const trunk = ys.find((o) => ends(o).some((q) => q[1] > 84));
  check(!!trunk && ends(trunk).filter((q) => q[1] < 60).every((q) => Math.abs(q[1] - 55) < 0.6), `cy.5 the trunk ends at the mouth, straight (${trunk ? JSON.stringify(ends(trunk).filter((q) => q[1] < 60).map((q) => q.map((v) => +v.toFixed(1)))) : "none"})`);
  const tri = ys.find((o) => ends(o).some((q) => Math.hypot(q[0] - 50, q[1] - 42) < 0.6) && ends(o).some((q) => Math.abs(q[1] - 55) < 0.6) && !ends(o).some((q) => q[1] > 84 || q[1] < 30));
  check(!!tri, "cy.5 the triangle between the mouth and the point is a column of its own");
  check(ys.length === 4, `cy.5 the Y: two arms, the trunk, the triangle (${ys.length} satins)`);
  // --- cy.6 the trunk stops at the mouth, also where the cuts turn little -------------------------------------------
  const nearLine = (q: Vec2, a: Vec2, b: Vec2) => {
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1])));
    return Math.hypot(q[0] - a[0] - e[0] * t, q[1] - a[1] - e[1] * t) < 0.6;
  };
  for (const [label, rings, cuts, foot, mouth] of [
    ["the T", [[[10, 10], [70, 10], [70, 20], [45, 20], [45, 80], [35, 80], [35, 20], [10, 20]]], [[[35, 20], [40, 10]], [[45, 20], [40, 10]]], 79, [[35, 20], [45, 20]]],
    ["the bent Y", [[[45.58885969355321, 85.86642435001225], [54.89517945023551, 85.10581104408793], [54.255923600103166, 54.329771922899305], [79.78179761615984, 20.923845569882037], [74.05106071507025, 15.841308051727967], [49.891702885199045, 41.058224328210706], [26.312095866337508, 15.050149761664418], [19.986314172573323, 20.431225437336426], [46.60854808223438, 55.092372010946995]]], [[[49.891702885199045, 41.058224328210706], [46.60854808223438, 55.092372010946995]], [[49.891702885199045, 41.058224328210706], [54.255923600103166, 54.329771922899305]]], 84, [[46.60854808223438, 55.092372010946995], [54.255923600103166, 54.329771922899305]]],
  ] as [string, Vec2[][], Line[], number, [Vec2, Vec2]][]) {
    const td = applySplit(made(rings), { id: "forma", cuts, directions: [] } as never);
    const tg = td.nova!.splitGroups![0];
    const tz = bareZones(rings, td.objects.filter((o) => o.group === tg.id));
    check(tz.filter((x) => x.area >= 1).length === 0, `cy.6 ${label}: nothing bare (${tz.reduce((a, b) => a + b.area, 0).toFixed(1)} mm²)`);
    const sat = td.objects.filter((o) => o.group === tg.id && o.stitch.type === "satin");
    const tr = sat.find((o) => ends(o).some((q) => q[1] > foot));
    const top = tr ? ends(tr).filter((q) => q[1] < foot - 10) : [];
    const wide = Math.hypot(mouth[1][0] - mouth[0][0], mouth[1][1] - mouth[0][1]);
    check(top.length === 2 && top.every((q) => nearLine(q, mouth[0], mouth[1])) && Math.hypot(top[0][0] - top[1][0], top[0][1] - top[1][1]) > 0.8 * wide, `cy.6 ${label}: the trunk ends at the mouth, straight (${JSON.stringify(top.map((q) => q.map((v) => +v.toFixed(1))))})`);
  }
  done("Le parti coprono tutta la forma: niente buchi in silenzio (B205)");
})();
