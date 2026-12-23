// Module r, bi-03 (rev 2417, B23): a hidden passage between two visits stays whole. The rule of #520 (a passage after
// a visit starts at its second node) emptied a two-node hidden passage: the engine went straight from the visit's
// last row along the column's edge, in sight (serie-patch-nova-bicolore-03, bordo-2: 9 mm), not under the visit after.
// r.nasc.1 the route: the passage between the visits is not empty, it runs along the centre under the visit after
// r.nasc.2 the judge walks the same line (hiddenFromExit, one definition): the route's passage is that line after the
//          rail point (where the engine is at the end of the visit)
// r.nasc.3 serie-patch-nova-monocolore-03 (B25): a hidden passage ends where the next visit starts after rowSnap, not
//          on the route's node (0.69 mm over the visit sewn before it, not allowed); a passage of another kind as before

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { asStretches, centre, hiddenFromExit, rowSnap, translate, type EngineCentre } from "./postman";

const A: DesignObject = { ...satin("A", 0, 0, 10, 0, 2), thread: "k1" };
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A] };
// a spur: visit 0 → 5, hidden under the rest 5 → 10, visit 10 → 5 (the rest, sewn over the hidden passage)
const t = translate(doc, {
  S: [0, 0], E: [5, 0],
  route: [
    { kind: "satin", line: [[0, 0], [5, 0]] },
    { kind: "satin", hidden: true, line: [[5, 0], [10, 0]], exit: [5, 1] },
    { kind: "satin", line: [[10, 0], [5, 0]] },
  ],
});
const objs = asStretches(doc, t) as (DesignObject & { span?: unknown })[];
const pas = objs.filter((o) => !o.span && o.stitch.type === "running");
const nodes = pas.flatMap((o) => o.paths[0].nodes.map((n) => n.p as Vec2));
const len = nodes.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - nodes[i][0], q[1] - nodes[i][1]), 0);
check(pas.length === 1 && len > 4.9 && nodes.every((q) => Math.abs(q[1]) < 1e-6), `r.nasc.1 the hidden passage is whole, along the centre (${pas.length} passage(s), ${len.toFixed(2)} mm: ${JSON.stringify(nodes)})`);
const step = t.steps.find((s) => s.type === "passage" && s.why === "hidden") as { line: Vec2[] } | undefined;
const ex = step?.line[0];
const judge = ex ? hiddenFromExit(ex, [[5, 0], [10, 0]]) : [];
check(!!ex && JSON.stringify(judge.slice(1)) === JSON.stringify(nodes), `r.nasc.2 the judge walks the route's line (judge ${JSON.stringify(judge)}, route ${JSON.stringify(nodes)})`);
const other = hiddenFromExit([5, 1], [[5, 1], [10, 0]]);
check(other.length === 2 && other[0][1] === 1, "r.nasc.2 a line already starting on the rail point: no point twice");

{
  // visit 10 → 6, a covered move back to 2, hidden 2 → 6 under the rest, visit 6 → 0. The engine's rows every 0.5 mm:
  // 6 is on a row, so the visit's start goes halfway to the next one (5.75 or 6.25), the hidden passage's end with it
  const c = centre(A)!;
  const s: number[] = [0];
  for (let i = 1; i < c.length; i++) s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  const total = s[s.length - 1];
  const eng = { ring: false, total, points: c, s, rows: Array.from({ length: Math.floor(total / 0.5) + 1 }, (_, i) => i * 0.5) } as unknown as EngineCentre;
  const t2 = translate(doc, {
    S: [10, 0], E: [0, 0],
    route: [
      { kind: "satin", line: [[10, 0], [6, 0]] },
      { kind: "covered", line: [[6, 0], [2, 0]] },
      { kind: "satin", hidden: true, line: [[2, 0], [6, 0]] },
      { kind: "satin", line: [[6, 0], [0, 0]] },
    ],
  });
  const o2 = asStretches(doc, t2, rowSnap(() => eng)) as (DesignObject & { span?: { from: Vec2; to: Vec2 } })[];
  const k = o2.findIndex((o, i) => !o.span && o2[i + 1]?.span && i > 0 && o2[i - 1] && !o2[i - 1].span);
  const hid = o2[k], nxt = o2[k + 1];
  const end = hid?.paths[0].nodes[hid.paths[0].nodes.length - 1].p as Vec2 | undefined;
  check(!!end && !!nxt?.span && Math.abs(nxt.span.from[0] - 6) > 0.1 && end[0] === nxt.span.from[0] && end[1] === nxt.span.from[1], `r.nasc.3 the hidden passage ends on the visit's start after rowSnap (end ${JSON.stringify(end)}, start ${JSON.stringify(nxt?.span?.from)})`);
  const cov = o2[k - 1];
  const cend = cov?.paths[0].nodes[cov.paths[0].nodes.length - 1].p as Vec2 | undefined;
  check(!!cend && cend[0] === 2, `r.nasc.3 the covered move before it: as before, on its node (${JSON.stringify(cend)})`);
}
done("nascostoIntero");
