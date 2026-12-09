// Module r: the ends of a ring's visits on its seam (rev 1990). The engine reads a point on the seam as s = 0 for a
// visit's start and s = total for its end (core/tests/satin_stretches.rs):
// r.1990.1 a visit going forward gets the seam exactly (the seam's row sewn: the frame's corner of b's patch)
// r.1990.2 a visit going backward gets its end a hair inside its own arc (1e-4 of the ring), the side it lies on
// r.1990.4 a ring sewn in two visits from the same place X to the seam, one each way (bicolore-10, borders 2-9:
//          both visits had the same span, read by the engine as the same short arc, 1015/1156 points not sewn)
// r.1990.3 a whole ring the route sews backward is sewn forward (same place at both ends): its seam ends get the seam
//          exactly, the seam's row is sewn (monocolore-10, the corner of the border)

import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { asStretches, centre, rowSnap, translate, type EngineCentre, type Visit } from "./postman";

// a square ring 10 × 10 from (0, 0) along x first: total 40, a row every 0.5
const pts: Vec2[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
const ring: EngineCentre = { ring: true, total: 40, points: pts, s: [0, 10, 20, 30, 40], rows: Array.from({ length: 81 }, (_, i) => i * 0.5) } as EngineCentre;
const snap = rowSnap(() => ring);
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
const seam: Vec2 = [0, 0];
const after: Vec2 = [1, 0]; // inside the arc just after s = 0
const before: Vec2 = [0, 1]; // inside the arc just before s = total
const hair = 1e-4 * 40;
// r.1990.1
check(near(snap("r", seam, false, undefined, { inner: after, isTo: false }), [0, 0]), "r.1990.1 a start on the seam going forward: exactly the seam (s = 0)");
check(near(snap("r", seam, false, undefined, { inner: before, isTo: true }), [0, 0]), "r.1990.1 an end on the seam coming forward: exactly the seam (s = total)");
// r.1990.2
check(near(snap("r", seam, false, undefined, { inner: after, isTo: true }), [hair, 0]), "r.1990.2 an end on the seam coming backward: a hair after s = 0");
check(near(snap("r", seam, false, undefined, { inner: before, isTo: false }), [0, hair]), "r.1990.2 a start on the seam going backward: a hair before s = total");

// r.1990.3: a ring (centre radius 6 around (10, 10), its seam at (16, 10)), the route walking it whole backward,
// once from the seam and once from the top
{
  const circle = (r: number) => Array.from({ length: 49 }, (_, i) => [10 + r * Math.cos((i * Math.PI) / 24), 10 + r * Math.sin((i * Math.PI) / 24)] as Vec2);
  const o0 = satin("O", 0, 0, 1, 0, 2);
  const O: DesignObject = { ...o0, thread: "k1", paths: [{ closed: false, nodes: circle(5).map((p) => ({ p })) }, { closed: false, nodes: circle(7).map((p) => ({ p })) }] };
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [O] };
  const c = centre(O)!; // the study's centre: c[0] = c[n] is the seam
  const n = c.length - 1;
  for (const [what, i0] of [["from the seam", 0], ["from the top", 6]] as const) {
    const line = Array.from({ length: n + 1 }, (_, j) => c[(((i0 - j) % n) + n) % n]);
    const t = translate(doc, { S: line[0], E: line[n], route: line.slice(1).map((q, j) => ({ kind: "satin" as const, line: [line[j], q] })) });
    const vs = t.steps.filter((s): s is Visit => s.type === "visit");
    const cov = (t.cover.get(0) ?? []).reduce((a, [x, y]) => a + (y - x), 0);
    check(vs.length === 2 && vs.every((v) => v.to > v.from) && cov > 1 - 1e-3, `r.1990.3 a whole ring walked backward ${what}: sewn forward (${vs.map((v) => `${v.from.toFixed(3)}→${v.to.toFixed(3)}`).join(", ")}; ${cov.toFixed(4)} of 1)`);
  }
}

// r.1990.4: a square ring (centre the square 0..10, seam at (0, 0), along x first); the route comes to X on the left
// side, sews the long way back to the seam (backward), passes under it back to X and sews the short way (forward)
{
  const sq = (a: number, b: number) => [[a, a], [b, a], [b, b], [a, b], [a, a]].map((p) => ({ p: p as Vec2 }));
  const o0 = satin("Q", 0, 0, 1, 0, 2);
  const Q: DesignObject = { ...o0, thread: "k1", paths: [{ closed: false, nodes: sq(-1, 11) }, { closed: false, nodes: sq(1, 9) }] };
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [Q] };
  const c = centre(Q)!;
  const n = c.length - 1;
  const j = Math.round(0.85 * n); // X, on the left side
  const pieces = (l: Vec2[]) => l.slice(1).map((q, i) => ({ kind: "satin" as const, line: [l[i], q] }));
  const long = Array.from({ length: j + 1 }, (_, i) => c[j - i]); // X → seam, s going down
  const short = c.slice(j); // X → seam, s going up
  const t = translate(doc, { S: c[j], E: c[n], route: [...pieces(long), { kind: "covered", line: [c[0], c[j]] }, ...pieces(short)] });
  const s: number[] = [0];
  for (let i = 1; i <= n; i++) s.push(s[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  const eng: EngineCentre = { ring: true, total: s[n], points: c, s, rows: Array.from({ length: Math.floor(s[n] / 0.5) + 1 }, (_, i) => i * 0.5) } as EngineCentre;
  const sp = (asStretches(doc, t, rowSnap(() => eng)) as { span?: { from: Vec2; to: Vec2 } }[]).flatMap((o) => (o.span ? [o.span] : []));
  const dd = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const txt = sp.map((x) => `(${x.from.map((v) => v.toFixed(3))}) → (${x.to.map((v) => v.toFixed(3))})`).join(", ");
  check(sp.length === 2 && dd(sp[0].to, sp[1].to) > 1e-3, `r.1990.4 two visits X → seam, one each way: two different spans (${txt})`);
  check(sp.length === 2 && dd(sp[0].to, c[0]) < 0.01 && dd(sp[0].to, c[1]) < dd(sp[0].to, c[n - 1]) && dd(sp[0].to, c[0]) > 1e-6, "r.1990.4 the backward visit (the long way): its end a hair after s = 0, on its own arc");
  check(sp.length === 2 && dd(sp[1].to, c[0]) < 1e-9, "r.1990.4 the forward visit (the short way): its end exactly on the seam (s = total)");
}

done("r ring seam ends (rev 1990)");
