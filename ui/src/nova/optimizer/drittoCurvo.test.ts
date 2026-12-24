// Module r: a running line with handles in strada A (contract rev 2164–2165, point 2: «enters as the other running
// lines»).
// - dc.1 its points (linePoints) are the engine's line: every stitch the engine sews on it (its ties apart: they cut the curve's chord) lies within 0.03 mm of them,
//   open and closed; a line of straight sides gives its nodes, as before;
// - dc.2 case x13 (rev 2163): a tatami fill, then a running line with a curved node, one colour: the line enters the
//   route (before, it stayed fixed, 2 trims), no trim between the fill and it, its nodes and handles kept (turned,
//   when sewn backward: the handles swapped);
// - dc.3 a closed curved line after the fill: it enters too, opened at one of its nodes (where the design can open it).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { linePoints } from "./stradaA";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
type N = { p: number[]; i?: number[]; o?: number[] };
const obj = (id: string, stitch: DesignObject["stitch"], closed: boolean, nodes: N[]): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch, paths: [{ closed, nodes }] }) as DesignObject;
const run = defaultStitch("running") as DesignObject["stitch"];
const FILL = obj("F", defaultStitch("fill") as DesignObject["stitch"], true, [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]].map((p) => ({ p })));
// x13: the line, its fourth node curved
const X13: N[] = [{ p: [32.2, 23] }, { p: [33.5, 25.2] }, { p: [34.6, 27.4] }, { p: [35.6, 29.6], i: [34.8, 28.8], o: [36.4, 30.4] }, { p: [36.6, 31.8] }, { p: [37.6, 34] }, { p: [38.6, 36.2] }];
// a closed line of four curved nodes (a circle of radius 3 about (36, 30): 2.3 mm from the fill, within «Cucitura dritta»)
const kq = 0.5523 * 3;
const RING: N[] = [
  { p: [39, 30], i: [39, 30 - kq], o: [39, 30 + kq] }, { p: [36, 33], i: [36 + kq, 33], o: [36 - kq, 33] },
  { p: [33, 30], i: [33, 30 + kq], o: [33, 30 - kq] }, { p: [36, 27], i: [36 - kq, 27], o: [36 + kq, 27] },
];

const segD = (q: Vec2, a: Vec2, b: Vec2) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy);
};
const toLine = (q: Vec2, L: Vec2[]) => Math.min(...L.slice(1).map((p, i) => segD(q, L[i], p)));
const trimsOf = (d: StitchDocument) => { const p = planWith(eng, d); const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };

// dc.1
{
  const out = ([["open", false, X13], ["closed", true, RING]] as [string, boolean, N[]][]).map(([name, closed, nodes]) => {
    const x = obj("X", run, closed, nodes), L = linePoints(x.paths[0]);
    const line = closed ? [...L, L[0]] : L;
    const p = planWith(eng, { ...emptyDoc(), threads: [K], objects: [x] });
    let worst = 0;
    for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & FLAG.COMMANDS) && !(p.flags[i] & FLAG.TIE)) worst = Math.max(worst, toLine([p.coords[2 * i], p.coords[2 * i + 1]], line));
    return { name, worst };
  });
  const straight = [[0, 0], [5, 0], [5, 5]];
  const same = JSON.stringify(linePoints({ closed: false, nodes: straight.map((p) => ({ p })) })) === JSON.stringify(straight)
    && JSON.stringify(linePoints({ closed: true, nodes: straight.map((p) => ({ p })) })) === JSON.stringify(straight);
  check(out.every((x) => x.worst <= 0.03) && same,
    `dc.1 a curved line's points are the engine's line (${out.map((x) => `${x.name} ${x.worst.toFixed(3)} mm`).join(", ")}); straight sides: its nodes (${same})`);
}

// dc.2: case x13
{
  const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [FILL, obj("X", run, false, X13)] };
  const out = optimizeDesignAWith(eng, d0, P).doc;
  const x = out.objects.find((o) => o.id === "X");
  const before = trimsOf(d0), after = trimsOf(out);
  const nodes = x?.paths[0].nodes as N[] | undefined;
  const back = [...X13].reverse().map((n) => ({ p: n.p, ...(n.o ? { i: n.o } : {}), ...(n.i ? { o: n.i } : {}) }));
  const kept = !!nodes && (JSON.stringify(nodes) === JSON.stringify(X13) || JSON.stringify(nodes) === JSON.stringify(back));
  check(before === 1 && after === 0 && kept,
    `dc.2 x13: the curved line enters the route, no trim between the fill and it, its nodes and handles kept (${out.objects.map((o) => o.id).join(" ")}; trims between objects ${before} → ${after}; nodes kept ${kept})`);
}

// dc.3: a closed curved line
{
  const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [FILL, obj("X", run, true, RING)] };
  const out = optimizeDesignAWith(eng, d0, P).doc;
  const x = out.objects.find((o) => o.id === "X") as (DesignObject & { start?: Vec2 }) | undefined;
  const before = trimsOf(d0), after = trimsOf(out);
  const atNode = !!x?.start && RING.some((n) => Math.hypot(n.p[0] - x.start![0], n.p[1] - x.start![1]) < 1e-9);
  check(before === 1 && after === 0 && atNode,
    `dc.3 a closed curved line enters too, opened at one of its nodes (${out.objects.map((o) => o.id).join(" ")}; trims between objects ${before} → ${after}; start ${x?.start?.map((v) => v.toFixed(2)).join(";")})`);
}

done("drittoCurvo");
