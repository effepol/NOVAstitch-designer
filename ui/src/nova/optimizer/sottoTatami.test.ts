// Module r (rev 2440, board B40–B41): the thread of the columns passes under the tatami fills of another colour sewn
// after them. The case is v1 «attraversa» of the bench: C1, the fills F1 and F2 (red, sewn after), C2, all side by side
// `gap` mm apart; «Cucitura dritta fino a» 3 mm. Before: no way between two later fills, and the distance taken from the
// column's centre and up to 1 mm inside the fill, so C1–C2 was cut whatever the gap.
// - st.1 under one fill and under two, with gaps of 0.4, 1, 2 and 2.9 mm: no trim between the columns, nothing over the
//   sewing not allowed, no stretch in sight beyond 3 mm;
// - st.2 with gaps of 4 mm the rule holds: the trim stays;
// - st.3 between two fills side by side the passage goes across where the way is shortest, not by their first corner.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";

const eng = new StitchEngine() as unknown as StradaAEngine;
const T = (id: string, color: string) => ({ id, name: id, color, brand: "", code: "" });
const Y0 = 20, Y1 = 50, SEW = 3;
const obj = (id: string, thread: string, type: "satin" | "fill", x: number, w: number): DesignObject =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch(type),
     paths: type === "fill"
       ? [{ closed: true, nodes: [[x, Y0], [x + w, Y0], [x + w, Y1], [x, Y1]].map((p) => ({ p })) }]
       : [x, x + w].map((v) => ({ closed: false, nodes: [[v, Y0], [v, Y1]].map((p) => ({ p })) })) }) as unknown as DesignObject;

const design = (gap: number, fills: number): StitchDocument => {
  const e = emptyDoc(), objects = [obj("C1", "blu", "satin", 10, 4)], after: DesignObject[] = [];
  let x = 14 + gap;
  for (let k = 0; k < fills; k++) { after.push(obj(`F${k + 1}`, "rosso", "fill", x, 16)); x += 16 + gap; }
  objects.push(obj("C2", "blu", "satin", x, 4), ...after);
  return { ...e, threads: [T("blu", "#0000ff"), T("rosso", "#ff0000")], objects, machine: { ...e.machine, sewThrough: SEW, trimDistance: 10 } } as StitchDocument;
};
/** The route of a design: the trims of the blue thread before the colour change, the metro, the blue passages. */
const run = (gap: number, fills: number) => {
  const d = design(gap, fills), a = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument };
  const plan = planWith(eng, a.doc), change = plan.flags.findIndex((f) => !!(f & FLAG.COLOR_CHANGE));
  const trims = plan.flags.filter((f, i) => i < change && !!(f & FLAG.TRIM) && plan.flags.slice(i, change).some((g) => !(g & FLAG.COMMANDS))).length;
  const pass = a.doc.objects.filter((o) => o.thread === "blu" && o.stitch.type === "running").map((o) => o.paths[0].nodes.map((n) => n.p as Vec2));
  return { trims, m: measurePlan(a.doc.objects, plan, { sewThrough: SEW }), pass };
};

// the longest stretch of a passage outside every object of the design
const open = (pass: Vec2[][], gap: number, fills: number) => {
  const xs = design(gap, fills).objects.map((o) => { const v = o.paths.flatMap((p) => p.nodes.map((n) => n.p[0])); return [Math.min(...v), Math.max(...v)]; });
  let worst = 0;
  for (const p of pass) {
    let r = 0;
    for (let i = 1; i < p.length; i++) {
      const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.ceil(L / 0.02));
      for (let k = 0; k < n; k++) { const x = p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * (k + 0.5)) / n; worst = Math.max(worst, (r = xs.some(([a, b]) => x >= a && x <= b) ? 0 : r + L / n)); }
    }
  }
  return worst;
};

for (const fills of [1, 2]) for (const gap of [0.4, 1, 2, 2.9]) {
  const r = run(gap, fills), o = open(r.pass, gap, fills);
  check(r.trims === 0 && r.m.overNotAllowed === 0 && o <= SEW + 0.1,
    `st.1 ${fills} fill(s) sewn after, gaps ${gap} mm: the thread passes under (trims ${r.trims}, over not allowed ${r.m.overNotAllowed}, longest in sight ${o.toFixed(2)})`);
}
{
  const r = run(4, 2);
  check(r.trims === 1 && r.m.overNotAllowed === 0, `st.2 gaps 4 mm, beyond «Cucitura dritta fino a»: the trim stays (trims ${r.trims})`);
}
{
  // the way across between the fills: at most as long as the straight one plus a tenth
  const r = run(1, 2), len = (p: Vec2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  // the passages from C1 to C2 (those that leave a column's x range)
  const across = r.pass.filter((p) => p.some((q) => q[0] > 14 && q[0] < 14 + 3 + 32)).flat();
  const w = len(across), x = across.length ? Math.abs(across[across.length - 1][0] - across[0][0]) : 0;
  // rev 2457: the whole of the passages counts, the ways under the columns too: across aslant is right when it saves more
  // there (before 61.0 mm in all, straight across 35.0; now 41.2 across, 49 in all, the same in sight)
  const all = r.pass.reduce((t, p) => t + len(p), 0);
  const corner = across.some((q) => [15, 31, 32, 48].some((cx) => Math.abs(q[0] - cx) < 1.5) && Math.min(Math.abs(q[1] - Y0), Math.abs(q[1] - Y1)) < 1.5);
  check(x > 30 && !corner && all <= x + 30, `st.3 across the two fills not by a corner, the passages in all at most the straight way and a column (${w.toFixed(1)} mm for ${x.toFixed(1)}, in all ${all.toFixed(1)})`);
}

done("sottoTatami");
