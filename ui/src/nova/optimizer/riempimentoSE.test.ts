// Module r, PR 5: a fill with the user's S/E in strada A (contract rev 2164–2165, point 4: «S ed E ignorati, De-ottimizza
// li rimette»), and the fill's E on its outline where a move leaves it (Architect 15/12).
// - se.1 case x12: a tatami fill, then a fill with the user's S (and E) far from it, one colour: the second enters the
//   route (before: «lasciato com'è»), no trim between them, the user's S and E not kept;
// - se.2 «De-ottimizza» brings the user's S and E back, as they were;
// - se.3 a fill left by a move ends on its outline where the move crosses it, and the move starts there: no stitch
//   back to a point inside it (before: E 0.3 mm inside, a stitch back to it and the move out again over the fill).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { deoptimizeDesign } from "./deoptimize";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
type SE = DesignObject & { start?: Vec2; end?: Vec2 };
const fill = (id: string, pts: number[][], extra: object = {}): SE =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("fill"),
     paths: [{ closed: true, nodes: pts.map((p) => ({ p })) }], ...extra }) as SE;
// case x12 (banco): the fill of case 19, and a square fill to its right with the user's S on its far corner
const F1 = fill("F", [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]]);
const SQ = [[33, 24], [40, 24], [40, 31], [33, 31]];
const USER = { start: [40, 31] as Vec2, end: [40, 24] as Vec2 };
const trimsOf = (d: StitchDocument) => { const p = planWith(eng, d); const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };
const segD = (q: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0; return Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dy); };
const toOutline = (q: Vec2, o: DesignObject) => { const R = o.paths[0].nodes.map((n) => n.p as Vec2); return Math.min(...R.map((a, i) => segD(q, a, R[(i + 1) % R.length]))); };
const same = (a?: Vec2, b?: Vec2) => (!a && !b) || (!!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9);

const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [F1, fill("X", SQ, USER)] };
const ans = stradaAAnswer(eng, { doc: d0, params: P }) as unknown as { doc: StitchDocument };
const out = ans.doc;

// se.1
{
  const x = out.objects.find((o) => o.id === "X") as SE | undefined;
  check(trimsOf(d0) === 1 && trimsOf(out) === 0 && !!x && !same(x.start, USER.start) && !same(x.end, USER.end),
    `se.1 x12: the fill with the user's S and E enters the route, no trim between the fills, its S and E not the user's (${out.objects.map((o) => o.id).join(" ")}; trims between objects ${trimsOf(d0)} → ${trimsOf(out)}; S ${x?.start?.map((v) => v.toFixed(2)).join(";") ?? "-"}, E ${x?.end?.map((v) => v.toFixed(2)).join(";") ?? "-"})`);
}

// se.2
{
  const back = deoptimizeDesign(out);
  const x = back.objects.find((o) => o.id === "X") as SE | undefined;
  check(!!x && same(x.start, USER.start) && same(x.end, USER.end) && JSON.stringify(back.objects) === JSON.stringify(d0.objects),
    `se.2 «De-ottimizza»: the user's S and E back, the design as it was (S ${x?.start?.join(";")}, E ${x?.end?.join(";")})`);
}

// se.3 (rev 2457: the straight way to the next fill, within «Cucitura dritta fino a», is the engine's own stitch, no passage)
{
  const f = out.objects.find((o) => o.id === "F") as SE | undefined;
  const k = out.objects.findIndex((o) => o.id === "F"), nx = out.objects[k + 1] as SE | undefined;
  const E = f?.end, on = E ? toOutline(E, F1) : Infinity;
  const p = planWith(eng, out);
  let last = -1;
  for (let i = 0; i < p.flags.length; i++) if (p.objects[i] === k && !(p.flags[i] & FLAG.COMMANDS)) last = i;
  const back = last >= 0 && !!(p.flags[last] & FLAG.TRAVEL);
  const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  const one = !!nx?.start && last >= 0 && p.objects[last + 1] === k + 1 && !(p.flags[last + 1] & FLAG.COMMANDS) && Math.hypot(at(last + 1)[0] - nx.start[0], at(last + 1)[1] - nx.start[1]) < 0.01;
  check(!!E && on < 1e-6 && nx?.id === "X" && one && !back,
    `se.3 the fill left by a move ends on its outline (${on.toExponential(1)} mm), one stitch from there to the S of the next, no stitch back inside (E ${E?.map((v) => v.toFixed(3)).join(";")}; last stitch of the fill ${back ? "travel back" : "on the row"})`);
}

done("riempimentoSE");
