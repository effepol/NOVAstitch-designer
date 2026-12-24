// Module r: the order rule of contract rev 2186 (Signor Poletti). A stretch of a column (a visit) that lies on a fill
// of its thread drawn before the column is sewn after that fill: the judge holds it as an order bound (a route that
// breaks it is not taken), and the net «mai peggio» counts a buried column as a red (planMeasure buried()).
// - or.1 case 19 with a satin of two rails: the fill, then the satin whole, no trim between them (one trim, the
//   colour's last), no satin stitch inside the fill sewn before it (sl.4);
// - or.2 buried(): the satin sewn before the fill is red, as drawn it is not; by hand, one point is not red, two are,
//   points within 0.2 mm of the fill's edge are not buried;
// - or.3 the passages hidden under the fill stay before it: every needle point of a passage (a running object strada A
//   adds) inside the fill is sewn before the fill's first point; case 19, and lines either side of the fill.

import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { buried } from "./planMeasure";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
const mk = (id: string, stitch: DesignObject["stitch"], paths: { closed: boolean; pts: number[][] }[]): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch,
     paths: paths.map((q) => ({ closed: q.closed, nodes: q.pts.map((p) => ({ p })) })) }) as DesignObject;
// case 19 (testmio.nsd rebuilt): the fill 16.7–30.7 × 21.5–37.4, corners of 2 mm; the satin's two rails are the
// engine's rails of the single line of 3.4 mm (satinLineaSingola), so the two cases sew alike
const FILL = mk("F", defaultStitch("fill") as DesignObject["stitch"], [{ closed: true, pts: [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]] }]);
const RAILS: number[][][] = [[[16.013846153846153,24.73076923076923],[18.52364834135494,25.776520142231224],[21.386290346530913,26.444469943438953],[24.412259844736248,27.150529493020198],[27.463369228159724,27.964158661933126],[30.522517753406017,28.881903219507013],[33.15608795860138,29.793523675151558]],[[14.706153846153846,27.86923076923077],[17.47635165864506,29.023479857768773],[20.613709653469087,29.75553005656105],[23.587740155263752,30.449470506979804],[26.536630771840276,31.235841338066876],[29.477482246593983,32.11809678049299],[32.04391204139862,33.006476324848435]]];
const X = mk("X", { ...defaultStitch("satin"), width: 3.4 } as DesignObject["stitch"], RAILS.map((pts) => ({ closed: false, pts })));
const D0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [FILL, X] };
const FR = FILL.paths[0].nodes.map((n) => n.p as Vec2);
const inF = (q: Vec2) => { let c = false; for (let i = 0, j = FR.length - 1; i < FR.length; j = i++) if (FR[i][1] > q[1] !== FR[j][1] > q[1] && q[0] < FR[i][0] + ((q[1] - FR[i][1]) * (FR[j][0] - FR[i][0])) / (FR[j][1] - FR[i][1])) c = !c; return c; };
const trimsOf = (p: PlanData) => { const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };

const out = optimizeDesignAWith(eng, D0, P).doc;
const pa = planWith(eng, out);
const ids = out.objects.map((o) => o.id);

// or.1
{
  const fIdx = out.objects.findIndex((o) => o.id === "F");
  const xIdx = new Set(out.objects.map((o, i) => (/^X(-v\d+)?$/.test(o.id) ? i : -1)).filter((i) => i >= 0));
  let under = 0;
  for (let i = 0; i < pa.flags.length; i++) if (xIdx.has(pa.objects[i]) && pa.objects[i] < fIdx && !(pa.flags[i] & FLAG.COMMANDS) && inF([pa.coords[2 * i], pa.coords[2 * i + 1]])) under++;
  const b0 = trimsOf(planWith(eng, D0)), b1 = trimsOf(pa);
  check(ids[0] === "F" && xIdx.size >= 1 && b1 === 0 && under === 0,
    `or.1 case 19, satin of two rails: the fill, then the satin, no trim between them, sl.4 ${under} (${ids.join(" ")}; trims between objects ${b0} → ${b1})`);
}

// or.2
{
  const swapped: StitchDocument = { ...D0, objects: [X, FILL] };
  const bad = buried(D0.objects, { objects: swapped.objects, plan: planWith(eng, swapped) });
  const good = buried(D0.objects, { objects: D0.objects, plan: planWith(eng, D0) });
  const now = buried(D0.objects, { objects: out.objects, plan: pa });
  // by hand: a plan with the satin's points before the fill's, one inside the fill (yellow, not red), then two (red),
  // then the same two on the fill's edge (within 0.2 mm, not buried)
  const hand = (pts: number[][]): PlanData => {
    const all = [...pts.map((q) => [q[0], q[1], 0]), [20, 25, 1], [25, 30, 1]];
    return { coords: Float32Array.from(all.flatMap((q) => [q[0], q[1]])), flags: new Uint8Array(all.length), objects: Uint32Array.from(all.map((q) => q[2])), threads: [K], stats: {} } as unknown as PlanData;
  };
  const one = buried(D0.objects, { objects: [X, FILL], plan: hand([[10, 30], [20, 30]]) });
  const two = buried(D0.objects, { objects: [X, FILL], plan: hand([[20, 30], [21, 30]]) });
  const edge = buried(D0.objects, { objects: [X, FILL], plan: hand([[16.8, 30], [16.85, 31]]) });
  check(bad.length === 1 && bad[0].red && bad[0].id === "X" && bad[0].fill === "F" && !good.length && !now.length && one.length === 1 && !one[0].red && two.length === 1 && two[0].red && !edge.length,
    `or.2 buried(): the satin sewn before the fill ${bad.map((x) => `${x.id} ${x.points} points${x.red ? " red" : ""}`).join(", ")}; as drawn ${good.length}; strada A ${now.length}; by hand one point ${one.map((x) => `${x.points}${x.red ? " red" : ""}`).join("")}, two ${two.map((x) => `${x.points}${x.red ? " red" : ""}`).join("")}, on the edge ${edge.length}`);
}

// or.3: case 19, and two straight lines either side of the fill (A drawn first, B last): the way from one to the other
// may run hidden under the fill, before it
const passagesLate = (d: StitchDocument, o: StitchDocument) => {
  const p = planWith(eng, o), firstF = Array.from(p.objects).findIndex((k, i) => o.objects[k]?.id === "F" && !(p.flags[i] & FLAG.COMMANDS));
  let hidden = 0, late = 0;
  for (let i = 0; i < p.flags.length; i++) {
    const x = o.objects[p.objects[i]];
    if (!x || x.stitch.type !== "running" || d.objects.some((y) => y.id === x.id) || p.flags[i] & FLAG.COMMANDS || !inF([p.coords[2 * i], p.coords[2 * i + 1]])) continue;
    hidden++;
    if (i > firstF) late++;
  }
  return { hidden, late, ids: o.objects.map((x) => x.id).join(" ") };
};
{
  const run = defaultStitch("running") as DesignObject["stitch"];
  const AB: StitchDocument = { ...D0, objects: [mk("A", run, [{ closed: false, pts: [[10, 24], [10, 35]] }]), FILL, X, mk("B", run, [{ closed: false, pts: [[37, 35], [37, 24]] }])] };
  const r19 = passagesLate(D0, out), rAB = passagesLate(AB, optimizeDesignAWith(eng, AB, P).doc);
  check(r19.late === 0 && rAB.late === 0,
    `or.3 the passages hidden under the fill stay before it: case 19 ${r19.hidden} points inside, ${r19.late} after its first stitch; with A and B (${rAB.ids}) ${rAB.hidden} inside, ${rAB.late} after`);
}

done("ordineRiempimento");
