// Module m, B189.1 (the human decision-maker, 30/12): a start or an end set on the middle of a column's testata goes by
// itself to a corner of that testata, where a column's rows end; the rule of the exact end stays (the needle is on that
// corner). At the same distance from both corners, the one whose route is better. The group keeps the point as set.
// Before, the «k» with its end on the middle of the leg's foot was sewn with a passage of half the leg's width over the
// leg just sewn (18.1 mm in sight on w's «k», 30/12): the brother's route, better, was thrown away.
//   fa.1 the «k» of the bench, start on the middle of the stem's top, end on the middle of the leg's foot: one trim
//        (the last), nothing in sight, nothing over the sewing beyond 1 mm; the needle starts and ends on a corner of
//        those testate; the group keeps S and E as set;
//   fa.2 an H, start on the middle of the left leg's foot, end on the middle of the right leg's top: the same;
//   fa.3 B190.2 (the human decision-maker, 30/12): an E (or an S) set near one corner, not at the middle: on the nearer
//        corner, or on the other of the same testata when on the nearer thread stays in sight and on the other not. The H
//        with E 2 mm from the top right corner: 12.49 mm in sight before, 0 now. Board m B203 (r's correction of the K,
//        rev 3138): the search now aims at the E the user set, so the nearer corner (top right) is clean too and the
//        needle goes there, as B190.2 says.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { emptyDoc } from "../../store";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import { planWith } from "../optimizer/stradaAEngine";
import { applySplit, cornersOf, type Line } from "./split";
import { groupPlan } from "./group";
import { brotherDoc, groupMeasure } from "./fratello";
import { K_CUTS, K_OUT, shape } from "./fixtures";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const G = (d: StitchDocument) => d.nova!.splitGroups![0];
const objs = (d: StitchDocument) => d.objects.filter((o) => o.group === G(d).id);
const near = (a: Vec2, b: Vec2, tol = 0.05) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
const r = (p: Vec2) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`;

function made(outer: Vec2[], cuts: Line[]): StitchDocument {
  const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ ...shape("forma", [outer]), thread: "T1" } as DesignObject] };
  return applySplit(base, { id: "forma", cuts, directions: [] } as never);
}
/** The middle of the satins' testata nearest `q`, on the shape's outline (not on a cut). */
function middleNear(d: StitchDocument, q: Vec2): Vec2 {
  const cuts = G(d).cuts;
  const onCut = (m: Vec2) => cuts.some(([a, b]) => { const e = [b[0] - a[0], b[1] - a[1]], l2 = e[0] ** 2 + e[1] ** 2; const t = Math.max(0, Math.min(1, ((m[0] - a[0]) * e[0] + (m[1] - a[1]) * e[1]) / l2)); return near(m, [a[0] + e[0] * t, a[1] + e[1] * t], 0.3); });
  let best: [number, Vec2] = [Infinity, q];
  for (const o of objs(d).filter((x) => x.stitch.type === "satin")) {
    const a = o.paths[0].nodes.map((n) => n.p as Vec2), b = o.paths[1].nodes.map((n) => n.p as Vec2);
    for (const [p, s] of [[a[0], b[0]], [a[a.length - 1], b[b.length - 1]]] as [Vec2, Vec2][]) {
      const m: Vec2 = [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2];
      const dd = Math.hypot(m[0] - q[0], m[1] - q[1]);
      if (!onCut(m) && dd < best[0]) best = [dd, m];
    }
  }
  return best[1];
}
function needle(d: StitchDocument): { first: Vec2; last: Vec2 } {
  const p = planWith(eng, { ...d, objects: objs(d) });
  const idx = [...p.flags.keys()].filter((i) => !(p.flags[i] & FLAG.COMMANDS));
  const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  return { first: at(idx[0]), last: at(idx[idx.length - 1]) };
}
/** The group made with S and E on `S`, `E`, its route the brother's: what is wrong with it. */
function sewnTo(d0: StitchDocument, S: Vec2, E: Vec2, ends: "either" | Vec2 = "either"): string[] {
  const p = groupPlan(d0, G(d0), { start: S, end: E });
  if (!p || p.blocked.length) return ["no group"];
  const d = brotherDoc(p.doc, G(p.doc).id, eng) ?? p.doc;
  const bad: string[] = [];
  const m = groupMeasure(d, objs(d), eng);
  if (m.trims !== 1 || m.jumps) bad.push(`${m.trims} trims, ${m.jumps} jumps`);
  if (m.sight > 0.4) bad.push(`${m.sight.toFixed(2)} mm in sight`);
  if (m.pieces) bad.push(`${m.pieces} pieces over the sewing beyond 1 mm (${m.piecesLen.toFixed(2)} mm)`);
  const w = needle(d), pieces = objs(d);
  const cs = cornersOf(pieces, S), ce = cornersOf(pieces, E);
  if (!cs || !cs.some((c) => near(c, w.first))) bad.push(`first stitch ${r(w.first)}, S ${r(S)}, corners ${cs?.map(r).join(" ")}`);
  if (!ce || !(ends === "either" ? ce : [ends]).some((c) => near(c, w.last))) bad.push(`last stitch ${r(w.last)}, E ${r(E)}, corners ${ce?.map(r).join(" ")}`);
  if (!near(G(d).start!, S, 1e-5) || !near(G(d).end!, E, 1e-5)) bad.push("the group's S or E moved");
  return bad;
}
/** The program's own start and end of the group (none set). */
const programEnds = (d: StitchDocument) => groupPlan(d, G(d), { offers: false } as never)!.ends!;

void (async () => {
  // --- fa.1 the «k» of the bench -------------------------------------------------------------------------------------
  const k = made(K_OUT, K_CUTS);
  const ke = programEnds(k);
  const kS = middleNear(k, ke.start), kE = middleNear(k, ke.end);
  const k1 = sewnTo(k, kS, kE);
  check(k1.length === 0, `fa.1 the «k», S ${r(kS)} and E ${r(kE)} on the middle of two testate: one trim, nothing in sight, the needle on their corners (${k1.join("; ")})`);

  // --- fa.2 an H ---------------------------------------------------------------------------------------------------
  const H: Vec2[] = [[20, 15], [30, 15], [30, 45], [70, 45], [70, 15], [80, 15], [80, 85], [70, 85], [70, 55], [30, 55], [30, 85], [20, 85]];
  const h = made(H, [[[30, 45], [30, 55]], [[70, 45], [70, 55]]]);
  const h2 = sewnTo(h, [25, 85], [75, 15]);
  check(h2.length === 0, `fa.2 the H, S on the middle of the left foot, E on the middle of the right top: the same (${h2.join("; ")})`);

  // --- fa.3 an E (an S) near one corner: the other corner of the same testata where the nearer leaves thread in sight ---
  const h3 = sewnTo(h, [25, 85], [78, 15], [80, 15]);
  check(h3.length === 0, `fa.3 the H, E set 2 mm from the top right corner: that corner, nothing in sight (${h3.join("; ")})`);
  const h4 = sewnTo(h, [22, 85], [75, 15]);
  check(h4.length === 0, `fa.3 the H, S set 2 mm from the bottom left corner: one trim, nothing in sight, the needle on a corner of that testata (${h4.join("; ")})`);
  done("Un inizio o una fine a metà del fondo di una colonna va sull'angolo di quel fondo (B189.1)");
})();
