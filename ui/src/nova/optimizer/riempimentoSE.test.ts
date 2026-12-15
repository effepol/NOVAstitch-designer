// Module r, PR 5: a fill with the user's S/E in strada A (contract rev 2164–2165, point 4: «S ed E ignorati, De-ottimizza
// li rimette»).
// - se.1 case x12: a tatami fill, then a fill with the user's S (and E) far from it, one colour: the second enters the
//   route (before: «lasciato com'è»), no trim between them, the user's S and E not kept;
// - se.2 «De-ottimizza» brings the user's S and E back, as they were.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { planWith, stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { deoptimizeDesign } from "./deoptimize";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = { rounds: 150, tries: 400 };
type SE = DesignObject & { start?: Vec2; end?: Vec2 };
const fill = (id: string, pts: number[][], extra: object = {}): SE =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("fill"),
     paths: [{ closed: true, nodes: pts.map((p) => ({ p })) }], ...extra }) as SE;
// case x12 (banco): the fill of case 19, and a square fill to its right with the user's S on its far corner
const F1 = fill("F", [[28.7, 21.5], [29.4654, 21.6522], [30.1142, 22.0858], [30.5478, 22.7346], [30.7, 23.5], [30.7, 35.4], [30.5478, 36.1654], [30.1142, 36.8142], [29.4654, 37.2478], [28.7, 37.4], [18.7, 37.4], [17.9346, 37.2478], [17.2858, 36.8142], [16.8522, 36.1654], [16.7, 35.4], [16.7, 23.5], [16.8522, 22.7346], [17.2858, 22.0858], [17.9346, 21.6522], [18.7, 21.5]]);
const SQ = [[33, 24], [40, 24], [40, 31], [33, 31]];
const USER = { start: [40, 31] as Vec2, end: [40, 24] as Vec2 };
const trimsOf = (d: StitchDocument) => { const p = planWith(eng, d); const end = p.flags.findIndex((f) => !!(f & FLAG.END)); return p.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length; };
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

done("riempimentoSE");
