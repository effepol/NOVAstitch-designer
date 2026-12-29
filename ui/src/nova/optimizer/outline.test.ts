// Rev 2323 (the human decision-maker): the drawn outline with its curves, one definition sampled as the engine samples it, for
// every shape type and for everything that measures. Circles, arcs and curves, not only the Stemma.
import { check, done } from "../core/testkit";
import type { DesignObject, PathNode, StitchDocument, SubPath, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { optimizerEngine } from "./optimizerEngine";
import { planWith } from "./stradaAEngine";
import { FLAT, fillRings, flattenSubPath } from "./outline";
import { centre, drawnRing, rails } from "./postman";
import { linePoints } from "./stradaA";
import { measurePlan } from "./planMeasure";

void satin; // loads the engine (fontkit), as the other engine tests
const eng = optimizerEngine();
const K = 0.5522847498; // a quarter circle as one cubic
const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inRing = (q: Vec2, r: Vec2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > q[1] !== r[j][1] > q[1] && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const segD = (q: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0; return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); };
const ringD = (q: Vec2, r: Vec2[]) => Math.min(...r.map((a, i) => segD(q, a, r[(i + 1) % r.length])));
const area = (r: Vec2[]) => Math.abs(r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2);

/** A circle of radius r around c, 4 nodes with handles (as drawn in the app). */
const circle = (c: Vec2, r: number): SubPath => ({
  closed: true,
  nodes: [0, 1, 2, 3].map((k): PathNode => {
    const a = (k * Math.PI) / 2, ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
    return { p: [c[0] + r * ux, c[1] + r * uy], i: [c[0] + r * ux - r * K * tx, c[1] + r * uy - r * K * ty], o: [c[0] + r * ux + r * K * tx, c[1] + r * uy + r * K * ty] };
  }),
});
/** An arc of radius r around c from angle a0 to a1 (radians), one cubic a quarter at most. */
const arc = (c: Vec2, r: number, a0: number, a1: number): SubPath => {
  const n = Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9), da = (a1 - a0) / n, h = (4 / 3) * Math.tan(da / 4) * r;
  const nodes: PathNode[] = [];
  for (let k = 0; k <= n; k++) {
    const a = a0 + k * da, ux = Math.cos(a), uy = Math.sin(a), tx = -uy, ty = ux;
    const p: Vec2 = [c[0] + r * ux, c[1] + r * uy];
    nodes.push({ p, ...(k > 0 ? { i: [p[0] - h * tx, p[1] - h * ty] as Vec2 } : {}), ...(k < n ? { o: [p[0] + h * tx, p[1] + h * ty] as Vec2 } : {}) });
  }
  return { closed: false, nodes };
};
const obj = (id: string, thread: string, paths: SubPath[], type: "fill" | "satin" | "running"): DesignObject =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths, stitch: defaultStitch(type) }) as DesignObject;
const nodesOf = (sp: SubPath) => sp.nodes.map((n) => n.p as Vec2);

// ol.1 the engine's flattening, point for point: kurbo 0.13.1 on a quarter circle of 5 mm at 0.05 mm (run in Rust)
{
  const q = flattenSubPath({ closed: false, nodes: [{ p: [5, 0], o: [5, 5 * K] }, { p: [0, 5], i: [5 * K, 5] }] }, 0.05);
  const rust: Vec2[] = [[4.822718632498404, 1.3242954054729241], [4.333204713012617, 2.4966071392564944], [3.535533905874999, 3.535533905875], [2.4966071392564912, 4.333204713012618], [1.324295405472923, 4.822718632498404], [0, 5]];
  check(q.length === rust.length + 1 && rust.every((p, i) => d(p, q[i + 1]) < 1e-12), `ol.1 kurbo's points on a quarter circle (${q.length} points)`);
}

// ol.2 a circle fill: its rings within 0.05 mm of the circle, its area the circle's; the nodes alone (a square) lose 36 %
for (const r of [1, 5, 20]) {
  const sp = circle([0, 0], r), rings = fillRings([sp]), ring = rings[0];
  // the farthest the outline strays from the circle: its points and the middles of its sides
  const off = Math.max(...ring.map((p, i) => { const q = ring[(i + 1) % ring.length], m: Vec2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return Math.max(Math.abs(Math.hypot(p[0], p[1]) - r), Math.abs(Math.hypot(m[0], m[1]) - r)); }));
  const a = area(ring), true_ = Math.PI * r * r, sq = area(nodesOf(sp));
  check(rings.length === 1 && off <= 0.05 + 0.0003 * r && Math.abs(a - true_) <= 2 * Math.PI * r * 0.05 && sq / true_ < 0.65,
    `ol.2 circle r=${r}: ${ring.length} points, at most ${off.toFixed(4)} mm off the circle, area ${a.toFixed(2)} of ${true_.toFixed(2)} (nodes: ${sq.toFixed(2)})`);
}

// ol.3 an arc as a running line (linePoints, 0.02 mm), and a closed arc ring: within 0.02 mm of the arc, its nodes kept
{
  const sp = arc([0, 0], 10, 0, (3 * Math.PI) / 2), P = linePoints(sp as Parameters<typeof linePoints>[0]);
  const off = Math.max(...P.map((p) => Math.abs(Math.hypot(p[0], p[1]) - 10)));
  const nodesKept = nodesOf(sp).every((n) => P.some((p) => d(p, n) < 1e-9));
  check(P.length > 3 * sp.nodes.length && off <= 0.02 + 0.003 && nodesKept, `ol.3 arc 270° r=10: ${P.length} points from ${sp.nodes.length} nodes, at most ${off.toFixed(4)} mm off, nodes kept`);
  const ring = circle([3, 3], 4), L = linePoints(ring as Parameters<typeof linePoints>[0]);
  check(d(L[0], L[L.length - 1]) > 1e-9 && L.length === flattenSubPath(ring, FLAT.running).length - 1, `ol.3 a closed line: the first point not repeated (${L.length} points)`);
}

// ol.4 a satin between two concentric arcs (a curved band): the drawn ring follows the band, its nodes alone cut across it
{
  const o = obj("band", "k1", [arc([0, 0], 20, 0, Math.PI), arc([0, 0], 16, 0, Math.PI)], "satin");
  const ring = drawnRing(o)!, mid: Vec2 = [18 * Math.cos(Math.PI / 4), 18 * Math.sin(Math.PI / 4)];
  const nodes = rails(o)!, nodeRing = [...nodes[0], ...[...nodes[1]].reverse()];
  check(inRing(mid, ring) && !inRing(mid, nodeRing), `ol.4 curved band: the point in the middle of the band at 45° inside the drawn outline (${ring.length} points), outside the nodes' (${nodeRing.length})`);
}

// ol.5 a free curve (S-shaped fill, handles not on a circle): the engine's own stitches all on the drawn outline (within
// 0.25 mm) and some of them far outside the nodes' polygon
{
  const sp: SubPath = { closed: true, nodes: [{ p: [0, 0], o: [10, -8] }, { p: [20, 0], i: [24, -6], o: [16, 6] }, { p: [20, 15], i: [30, 12], o: [10, 22] }, { p: [0, 15], i: [6, 24], o: [-8, 10] }] };
  const f = obj("s", "k1", [sp], "fill");
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "R", color: "#c00", brand: "", code: "" }], objects: [f] } as unknown as StitchDocument;
  const plan = planWith(eng, doc), rings = fillRings(f.paths), poly = nodesOf(sp);
  let worst = 0, outsideNodes = 0, n = 0;
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & 31) continue;
    const q: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
    n++;
    if (!inRing(q, rings[0])) worst = Math.max(worst, ringD(q, rings[0]));
    if (!inRing(q, poly) && ringD(q, poly) > 1) outsideNodes++;
  }
  check(n > 100 && worst <= 0.25 && outsideNodes > 20, `ol.5 S-shaped fill: ${n} engine stitches, at most ${worst.toFixed(3)} mm outside the drawn outline; ${outsideNodes} more than 1 mm outside the nodes' polygon`);
}

// ol.6 the metro (planMeasure): the stretch of another thread from (−5, 7.5) to (5, 7.5), a chord through the bulge of a
// circle fill sewn after it, is covered all along; the nodes' square reaches only |x| ≤ 2.5 (before: 5 mm of it, and
// 15.05 mm in all with the fill's own travel along the bulge, in sight)
{
  const fillC = obj("c", "k2", [circle([0, 0], 10)], "fill");
  const a = obj("a", "k1", [{ closed: false, nodes: [{ p: [-14, 7.5] }, { p: [-5, 7.5] }] }], "running");
  const b = obj("b", "k1", [{ closed: false, nodes: [{ p: [5, 7.5] }, { p: [14, 7.5] }] }], "running");
  const doc = { ...emptyDoc(), threads: [{ id: "k1", name: "R", color: "#c00", brand: "", code: "" }, { id: "k2", name: "B", color: "#00c", brand: "", code: "" }], objects: [a, b, fillC] } as unknown as StitchDocument;
  const plan = planWith(eng, doc), m = measurePlan(doc.objects, plan);
  const chord = m.segments.filter((s) => Math.abs(s.a[1] - 7.5) < 1e-6 && Math.abs(s.b[1] - 7.5) < 1e-6);
  const L = chord.reduce((t, s) => t + d(s.a, s.b), 0);
  check(Math.abs(L - 10) < 1e-6 && chord.every((s) => !s.sight) && m.sight === 0, `ol.6 the chord through the circle's bulge, under the fill sewn after: ${L.toFixed(2)} mm, none in sight (in sight in all ${m.sight.toFixed(2)} mm, covered ${m.covered.toFixed(2)} mm)`);
}

// ol.7 a column that comes back near where it began, as the bowl of a «P»: its two rails run the same way, as the engine
// reads them, though their ends are nearer crossed. Its centre line stays in the column (before: across its hole, and the
// passages hidden along it in sight for 8.7 mm)
{
  const line = (q: Vec2[]): SubPath => ({ closed: false, nodes: q.map((p) => ({ p })) });
  const out: Vec2[] = [[1, 0], [12, 0], [12, -12], [0, -12], [0, -2.7]], inn: Vec2[] = [[1, -2.2], [9.8, -2.2], [9.8, -9.8], [2.6, -9.8], [2.6, -2.7]];
  const o = obj("p", "k1", [line(out), line(inn)], "satin"), ring = [...out, ...[...inn].reverse()];
  const off = (c: Vec2[]) => Math.max(...c.map((q) => (inRing(q, ring) ? 0 : ringD(q, ring))));
  const engine = (JSON.parse(eng!.satinCentre!(JSON.stringify({ ...emptyDoc(), threads: [{ id: "k1", name: "R", color: "#c00", brand: "", code: "" }], objects: [o] }), "p")) as { points: Vec2[] }).points;
  check(off(centre(o)!) < 0.3 && off(engine) < 0.3, `ol.7 a bowl's centre line in its column: ours at most ${off(centre(o)!).toFixed(2)} mm out, the engine's ${off(engine).toFixed(2)}`);
  const turned = obj("p", "k1", [line(out), line([...inn].reverse())], "satin");
  check(off(centre(turned)!) < 0.3, "ol.7 the same, its second rail drawn the other way");
}

done("outline");
