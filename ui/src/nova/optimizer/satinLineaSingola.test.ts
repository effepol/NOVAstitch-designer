// Module r: a satin of one line in strada A (contract rev 2164–2165, Signor Poletti, case 19).
// - sl.1 its rails are the engine's (satin.rs satin_geometry: the line offset by half the width each side, mitred):
//   the engine's needle points of the satin lie on them (median and 90th percentile within 0.01 mm), as drawn,
//   turned (reverse), with its rails swapped and as a closed line;
// - sl.2 case 19: a tatami fill and, after it, a satin of one line that crosses it, one colour: the satin enters the
//   route (before, it stayed fixed: 2 trims), the fill ends on the satin's side and the satin starts with no trim, so
//   only the colour's last trim is left;
// - sl.3 the satin is sewn whole: every point of its centre line, every 0.5 mm, has a stitch of the satin over it.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { rails } from "./postman";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
const obj = (id: string, stitch: DesignObject["stitch"], closed: boolean, pts: number[][]): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch,
     paths: [{ closed, nodes: pts.map((p) => ({ p })) }] }) as DesignObject;
const satinOf = (extra: object = {}) => ({ ...defaultStitch("satin"), width: 3.4, ...extra }) as DesignObject["stitch"];
// case 19 (the Signor Poletti's testmio.nsd, rebuilt): the fill 16.7–30.7 × 21.5–37.4, corners of 2 mm
const FILL = obj("F", defaultStitch("fill") as DesignObject["stitch"], true, [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]]);
const LINE = [[15.36, 26.3], [18, 27.4], [21, 28.1], [24, 28.8], [27, 29.6], [30, 30.5], [32.6, 31.4]];
const doc = (x: DesignObject): StitchDocument => ({ ...emptyDoc(), threads: [K], objects: [FILL, x] });

const segD = (q: Vec2, a: Vec2, b: Vec2) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy);
};
const toLine = (q: Vec2, L: Vec2[]) => Math.min(...L.slice(1).map((p, i) => segD(q, L[i], p)));
const pointsOf = (d: StitchDocument, keep: (k: number) => boolean): Vec2[] => {
  const p = planWith(eng, d), out: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & FLAG.COMMANDS) && keep(p.objects[i])) out.push([p.coords[2 * i], p.coords[2 * i + 1]]);
  return out;
};

// sl.1: the rails against the engine's needle points
{
  const ringPts = Array.from({ length: 16 }, (_, k) => [40 + 8 * Math.cos((k * Math.PI) / 8), 30 + 8 * Math.sin((k * Math.PI) / 8)]);
  const cases: [string, DesignObject][] = [
    ["as drawn", obj("X", satinOf(), false, LINE)],
    ["reverse", obj("X", satinOf({ reverse: true }), false, LINE)],
    ["swapRails", obj("X", satinOf({ swapRails: true }), false, LINE)],
    ["closed", obj("X", satinOf(), true, ringPts)],
  ];
  const out = cases.map(([name, x]) => {
    const r = rails(x);
    if (!r) return { name, med: Infinity, p90: Infinity };
    const d = pointsOf({ ...emptyDoc(), threads: [K], objects: [x] }, () => true).map((q) => Math.min(toLine(q, r[0]), toLine(q, r[1]))).sort((a, b) => a - b);
    return { name, med: d[d.length >> 1], p90: d[Math.floor(d.length * 0.9)] };
  });
  check(out.every((x) => x.med <= 0.01 && x.p90 <= 0.01),
    `sl.1 a satin of one line: its rails are the engine's (${out.map((x) => `${x.name} ${x.med.toFixed(3)}/${x.p90.toFixed(3)}`).join(", ")})`);
}

// sl.2, sl.3: case 19
{
  const X = obj("X", satinOf(), false, LINE);
  const d0 = doc(X);
  const trimsOf = (d: StitchDocument) => { const p = planWith(eng, d); const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };
  const out = optimizeDesignAWith(eng, d0, P).doc;
  const before = trimsOf(d0), after = trimsOf(out);
  const ids = out.objects.map((o) => o.id);
  const xs = out.objects.filter((o) => /^X(-v\d+)?$/.test(o.id)).map((o) => o.id);
  check(before === 1 && after === 0 && xs.length >= 1,
    `sl.2 case 19: the satin of one line enters the route, no trim between the fill and it (${ids.join(" ")}; trims between objects ${before} → ${after})`);
  const xIdx = new Set(out.objects.map((o, i) => (/^X(-v\d+)?$/.test(o.id) ? i : -1)).filter((i) => i >= 0));
  const p = planWith(eng, out);
  const seg: [Vec2, Vec2][] = [];
  for (let i = 1; i < p.flags.length; i++) if (xIdx.has(p.objects[i]) && p.objects[i - 1] === p.objects[i] && !(p.flags[i] & FLAG.COMMANDS)) seg.push([[p.coords[2 * i - 2], p.coords[2 * i - 1]], [p.coords[2 * i], p.coords[2 * i + 1]]]);
  const L = LINE as Vec2[];
  const samples: Vec2[] = [];
  for (let i = 1; i < L.length; i++) { const n = Math.ceil(Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) / 0.5); for (let k = 0; k <= n; k++) samples.push([L[i - 1][0] + ((L[i][0] - L[i - 1][0]) * k) / n, L[i - 1][1] + ((L[i][1] - L[i - 1][1]) * k) / n]); }
  const bare = samples.filter((q) => !seg.some(([a, b]) => segD(q, a, b) <= 0.3));
  const inF = (q: Vec2) => { const R = FILL.paths[0].nodes.map((n) => n.p as Vec2); let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > q[1] !== R[j][1] > q[1] && q[0] < R[i][0] + ((q[1] - R[i][1]) * (R[j][0] - R[i][0])) / (R[j][1] - R[i][1])) c = !c; return c; };
  const fIdx = out.objects.findIndex((o) => o.id === "F");
  let buried = 0;
  for (let i = 0; i < p.flags.length; i++) if (xIdx.has(p.objects[i]) && p.objects[i] < fIdx && !(p.flags[i] & FLAG.COMMANDS) && inF([p.coords[2 * i], p.coords[2 * i + 1]])) buried++;
  check(buried === 0, `sl.4 the satin on the fill, as drawn: its stitches inside the fill sewn before the fill ${buried}`);
  check(bare.length === 0, `sl.3 the satin sewn whole: every 0.5 mm of its line has a stitch of it over it (${samples.length - bare.length} of ${samples.length})`);
}

done("satinLineaSingola");
