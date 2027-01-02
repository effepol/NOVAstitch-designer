// Module r: the ends of a ring's visits on its seam (rev 1990). The engine reads a point on the seam as s = 0 for a
// visit's start and s = total for its end (core/tests/satin_stretches.rs):
// r.1990.1 a visit going forward gets the seam exactly (the seam's row sewn: the frame's corner of b's patch)
// r.1990.2 a visit going backward gets its end a hair inside its own arc (0.005 mm, under the engine's END 0.01: rev 2052),
//          the side it lies on
// r.1990.4 a ring sewn in two visits from the same place X to the seam, one each way (bicolore-10, borders 2-9:
//          both visits had the same span, read by the engine as the same short arc, 1015/1156 points not sewn)
// r.1990.3 a whole ring the route sews backward is sewn forward (same place at both ends): its seam ends get the seam
//          exactly, the seam's row is sewn (monocolore-10, the corner of the border)
// r.2052.1 a ring in two visits that both go backward, one ending at s = 0 and one starting at s = total (serie mono 03,
//          «bordo 2», the corner (10; 36)): with the engine, every stitch of the ring sewn whole has a needle within
//          0.05 mm in the two visits; with the old hair (1e-4 of the ring, over END) the corner was not sewn
// r.2052.2 a ring in two visits X → seam, one each way (bicolore-10): the forward one exactly on the seam, the backward
//          one under END: by the seam the visits sew what the whole ring sews, each stitch as many times

import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { asStretches, centre, rowSnap, translate, type EngineCentre, type Visit } from "./postman";
import { FLAG } from "../../types";
import { optimizerEngine } from "./optimizerEngine";
import { planWith } from "./stradaAEngine";

// a square ring 10 × 10 from (0, 0) along x first: total 40, a row every 0.5
const pts: Vec2[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
const ring: EngineCentre = { ring: true, total: 40, points: pts, s: [0, 10, 20, 30, 40], rows: Array.from({ length: 81 }, (_, i) => i * 0.5) } as EngineCentre;
const snap = rowSnap(() => ring);
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
const seam: Vec2 = [0, 0];
const after: Vec2 = [1, 0]; // inside the arc just after s = 0
const before: Vec2 = [0, 1]; // inside the arc just before s = total
const hair = 0.005;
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

// r.2052.1: a square ring like r.1990.4's but 60 mm a side (centre 240 mm, as the patch frame: 236 mm; the old hair,
// 1e-4 of the ring, is over END from 100 mm), with the engine's own centre; X on the left side; visit 1 from X back to the
// seam (s going down, ends at s = 0), visit 2 from the seam (s = total) back to X (s going down)
{
  const eng = optimizerEngine();
  const sq = (a: number, b: number) => [[a, a], [b, a], [b, b], [a, b], [a, a]].map((p) => ({ p: p as Vec2 }));
  const Q: DesignObject = { ...satin("Q", 0, 0, 1, 0, 2), thread: "k1", paths: [{ closed: false, nodes: sq(-1, 61) }, { closed: false, nodes: sq(1, 59) }] };
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [Q] };
  const raw = eng.satinCentre!(JSON.stringify(doc), "Q");
  const ec = (typeof raw === "string" ? JSON.parse(raw) : raw) as EngineCentre;
  const at = (s: number): Vec2 => {
    for (let i = 1; i < ec.points.length; i++)
      if (s <= ec.s[i] || i === ec.points.length - 1) {
        const f = ec.s[i] > ec.s[i - 1] ? (s - ec.s[i - 1]) / (ec.s[i] - ec.s[i - 1]) : 0;
        return [ec.points[i - 1][0] + f * (ec.points[i][0] - ec.points[i - 1][0]), ec.points[i - 1][1] + f * (ec.points[i][1] - ec.points[i - 1][1])];
      }
    return ec.points[ec.points.length - 1];
  };
  const X = at(0.85 * ec.total);
  const seam0 = ec.points[0];
  const sn = rowSnap(() => ec);
  const a1 = sn("Q", seam0, false, undefined, { inner: at(1), isTo: true }); // visit 1's end, coming backward to s = 0
  const b2 = sn("Q", seam0, false, undefined, { inner: at(ec.total - 1), isTo: false }); // visit 2's start, backward from s = total
  const top = (p: ReturnType<typeof planWith>) => [...p.flags].flatMap((f, i) => (f & (FLAG.COMMANDS | FLAG.TIE | FLAG.UNDERLAY | FLAG.TRAVEL) ? [] : [[p.coords[2 * i], p.coords[2 * i + 1]] as Vec2]));
  const visits = (spans: [Vec2, Vec2][]) => top(planWith(eng, { ...doc, objects: spans.map(([from, to], i) => ({ ...Q, id: `Q-v${i + 1}`, visitOf: "Q", span: { from, to, underlay: "own" as const } }) as DesignObject) }));
  const whole = top(planWith(eng, doc));
  const sewn = (spans: [Vec2, Vec2][]) => {
    const parts = visits(spans);
    return whole.filter((p) => !parts.some((q) => Math.abs(p[0] - q[0]) < 0.05 && Math.abs(p[1] - q[1]) < 0.05));
  };
  const miss = sewn([[X, a1], [b2, X]]);
  check(miss.length === 0, `r.2052.1 two backward visits meeting at the seam: every stitch of the ring sewn (${miss.length} missing: ${miss.slice(0, 4).map((p) => p.map((v) => v.toFixed(2)).join(";")).join(" ")})`);
  const old = 1e-4 * ec.total;
  const missOld = sewn([[X, at(old)], [at(ec.total - old), X]]);
  check(missOld.some((p) => Math.hypot(p[0] - seam0[0], p[1] - seam0[1]) < 1.5), `r.2052.1 with the old hair (1e-4 of the ring, ${old.toFixed(3)} mm, over END 0.01) the corner by the seam was not sewn (${missOld.length} missing)`);
  // r.2052.2: X → seam the long way (backward, its end just after s = 0) and X → seam the short
  // way (forward, exactly s = total); within 2 mm of the seam (the rails: 1 mm from the centre) the stitches of the whole ring, each as many times
  const fw = sn("Q", seam0, false, undefined, { inner: at(ec.total - 1), isTo: true });
  const bw = sn("Q", seam0, false, undefined, { inner: at(1), isTo: true });
  const key = (p: Vec2) => `${p[0].toFixed(2)};${p[1].toFixed(2)}`;
  const byS = (l: Vec2[]) => {
    const m = new Map<string, number>();
    for (const p of l) if (Math.hypot(p[0] - seam0[0], p[1] - seam0[1]) < 2) m.set(key(p), (m.get(key(p)) ?? 0) + 1);
    return m;
  };
  const w = byS(whole);
  const v = byS(visits([[X, bw], [X, fw]]));
  const diff = [...new Set([...w.keys(), ...v.keys()])].filter((k) => (w.get(k) ?? 0) !== (v.get(k) ?? 0));
  check(Math.hypot(fw[0] - seam0[0], fw[1] - seam0[1]) < 1e-9 && Math.hypot(bw[0] - seam0[0], bw[1] - seam0[1]) < 0.01, `r.2052.2 the forward end exactly on the seam, the backward one under END (${Math.hypot(bw[0] - seam0[0], bw[1] - seam0[1]).toFixed(3)} mm)`);
  check(w.size > 0 && diff.length === 0, `r.2052.2 by the seam the visits sew what the whole ring sews (${diff.map((k) => `${k} ${w.get(k) ?? 0}/${v.get(k) ?? 0}`).join(", ") || "same"})`);
}

// board B177: an object with no `ties` is locked at both ends (the engine's default). The route that trims after the
// first column locks its end; its start, where the thread begins, stays locked: read as «not locked», a lettering began
// with no lock at all and could come undone
{
  const A = { ...satin("A", 0, 0, 1, 10, 2), thread: "k1", trimAfter: true }, B = { ...satin("B", 20, 0, 1, 10, 2), thread: "k1" };
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A, B] };
  const a = centre(A)!, b = centre(B)!, walk = (l: Vec2[]) => l.slice(1).map((q, i) => ({ kind: "satin" as const, line: [l[i], q] }));
  const t = translate(doc, { S: a[0], E: b[b.length - 1], route: [...walk(a), { kind: "covered", line: [a[a.length - 1], b[0]] }, ...walk(b)] });
  const objects = asStretches(doc, t) as DesignObject[], plan = planWith(optimizerEngine(), { ...doc, objects });
  const F = [...plan.flags], first = F.filter((f) => !(f & 1)).slice(0, 6);
  check(A.ties === undefined && first.some((f) => f & FLAG.TIE), `B177 the first column, trimmed after, still begins with its lock (ties ${objects[0].ties})`);
  // the font's own «no lock» on a column that was in the middle of its order and that the route sews first, or last
  const none = { ...doc, objects: [{ ...A, trimAfter: false, ties: "none" as const }, { ...B, ties: "none" as const }] };
  const G = [...planWith(optimizerEngine(), { ...none, objects: asStretches(none, t) as DesignObject[] }).flags].filter((f) => !(f & 1) && !(f & (2 | 8 | 16)));
  check(G.slice(0, 6).some((f) => f & FLAG.TIE) && G.slice(-6).some((f) => f & FLAG.TIE), "B177 the way begins and ends with a lock, whatever the font says for its first and last column");
}

done("r ring seam ends (rev 1990, 2052)");
