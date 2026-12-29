// Module r: strada A in «Ottimizza disegno», stage 1 (the map, the postman's walk, the visits and passages). Small
// designs: two columns that touch are one walk with no trim; two apart are joined by a trim, made as the thread cut
// after the first visit (no passage stitched across), on the engine's real plan.

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, planOf, satin } from "../font-creator/fontkit";
import { optimizeDesignA, stradaA } from "./stradaA";
import { optimizeDesign } from "./commands";
import { asStretches, centre, rails, rowSnap, translate, type EngineCentre } from "./postman";
import { measurePlan, unsewn } from "./planMeasure";
import { engineCalls, optimizeDesignAWith, planWith } from "./stradaAEngine";
import { optimizerEngine } from "./optimizerEngine";
import type { DesignObject } from "../../types";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const design = (objects: StitchDocument["objects"]): StitchDocument => ({ ...emptyDoc(), threads: [RED], objects: objects.map((o) => ({ ...o, thread: "k1" })) });
const trimsOf = (d: StitchDocument) => Array.from(planOf(d).flags).filter((f) => f & 2).length;

// an L: two columns meeting at a corner, one walk
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2)]);
  const r = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
  check(r.tot.trims === 1 && r.route.route.every((it) => it.kind !== "trim"), `L: no trim inside the walk (model trims ${r.tot.trims})`);
  const out = optimizeDesignA(doc, { rounds: 3, tries: 4 });
  check(out.doc.objects.every((o) => !o.trimAfter), "L: no visit ends with a trim");
}

// two columns 20 mm apart: one trim between them, no stitched passage across
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)]);
  const r = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
  check(r.route.route.filter((it) => it.kind === "trim").length === 1, "apart: one trim in the route");
  const out = optimizeDesignA(doc, { rounds: 3, tries: 4 });
  const objs = out.doc.objects;
  const long = objs.filter((o) => o.stitch.type === "running" && (o.paths[0]?.nodes ?? []).some((n, i, a) => i > 0 && Math.hypot(n.p[0] - a[i - 1].p[0], n.p[1] - a[i - 1].p[1]) > 3));
  check(long.length === 0, `apart: no passage longer than 3 mm stitched (${long.map((o) => o.id).join(", ")})`);
  const k = objs.findIndex((o) => o.trimAfter);
  check(k >= 0 && objs[k].link === undefined && objs[k].ties !== "none" && objs[k].ties !== "start", `apart: the object before the trim ends the thread with a tie (${objs[k]?.id} ties ${objs[k]?.ties})`);
  check(k + 1 < objs.length && (objs[k + 1].ties === "start" || objs[k + 1].ties === "both"), "apart: the object after the trim starts with a tie");
  check(trimsOf(out.doc) >= 1 && trimsOf(out.doc) <= 2, `apart: the engine trims there (trims on the plan ${trimsOf(out.doc)})`);
}

// a corner contact (m's «corner» joint, 08/12) 3.6 mm from border to border: the two passages through it, each under 3 mm,
// are one stretch of 3.8 mm on the cloth (board B246, human decision-maker, rev 2465, 2896): cut, not gone through
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 14, 3, 14, 13, 2)]);
  const at: [number, number] = [11, 1];
  const c = stradaA(doc.objects, { rounds: 3, tries: 4, joints: [{ a: "A", b: "B", at, corner: true }] })!;
  check(c.tot.trims === 2 && !c.corners.length, `corner: two passages in a row over 3 mm together are cut (model trims ${c.tot.trims}, corners ${c.corners.length})`);
  const o = stradaA(doc.objects, { rounds: 3, tries: 4, joints: [{ a: "A", b: "B", at }] })!;
  check(o.corners.length === 0, "corner: an ordinary joint is not listed");
  check(optimizeDesignA(doc, { rounds: 3, tries: 4 }).corners.used.length === 0, "corner: without the engine's plan no corner is used");
}

// the limit counts from border to border (board B270, human decision-maker, rev 2904, 2946): a wide column's end faces a dot,
// their rung points 3.2 mm apart and their centres 4.5, the cloth between them 2.5: sewn, no trim between the two
{
  const doc = design([satin("A", 0, 0, 10.5, 0, 5), satin("B", 15, -0.5, 15, 0.5, 4)]);
  const p = { rounds: 10, tries: 40 }, out = optimizeDesignAWith(optimizerEngine(), doc, p).doc;
  const m = measurePlan(out.objects, planWith(optimizerEngine(), out), { sewThrough: 3 });
  check(m.trims === 1 && !m.longStretches.length, `border to border: 2.5 mm of cloth are sewn (trims ${m.trims}, longest in sight ${m.longestSight.toFixed(2)} mm)`);
}

// «Ottimizza disegno» with strada A on request: the same visits as the port
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)]);
  const out = optimizeDesign(doc, { strada: "A", rounds: 3, tries: 4 });
  const ids = out.doc.objects.map((o) => o.id).join(" ");
  check(out.changed && ids === optimizeDesignA(doc, { rounds: 3, tries: 4 }).doc.objects.map((o) => o.id).join(" "), `command: strada A on request (${ids})`);
  check(optimizeDesign(doc).doc.objects.every((o) => !(o as { visitOf?: string }).visitOf), "command: without the option, the optimizer of today");
}

// every column sewn whole (08/12, the O of HOTEL: a ring sewn in one go from its seam came out as one visit with the
// same point at both ends, and the engine's rows left it out): a ring, the route made to start on its seam, then
// translated, put between the engine's rows and planned; each row of the ring sewn alone is sewn again
{
  const circle = (r: number) => Array.from({ length: 49 }, (_, i) => ({ p: [10 + r * Math.cos((i * Math.PI) / 24), 10 + r * Math.sin((i * Math.PI) / 24)] as [number, number] }));
  const o0 = satin("O", 0, 0, 1, 0, 2);
  const ring: DesignObject = { ...o0, paths: [{ closed: false, nodes: circle(5) }, { closed: false, nodes: circle(7) }] };
  const doc = design([ring]);
  const r = stradaA(doc.objects, { rounds: 3, tries: 4, start: [16, 10] })!;
  const t = translate(doc, r.route);
  const cov = (t.cover.get(0) ?? []).reduce((s, [a, b]) => s + (b - a), 0);
  const ends = (asStretches(doc, t) as { span?: { from: [number, number]; to: [number, number] } }[]).filter((o) => o.span).map((o) => Math.hypot(o.span!.to[0] - o.span!.from[0], o.span!.to[1] - o.span!.from[1]));
  check(cov > 1 - 1e-3 && ends.every((x) => x > 0.1), `ring from its seam: the visits cover the whole ring, each from one place to another (${cov.toFixed(4)} of 1; visits' ends ${ends.map((x) => x.toFixed(2)).join(", ")} mm apart)`);
  const eng = optimizerEngine();
  const json = JSON.stringify(doc);
  const snap = rowSnap((id) => { const c = eng.satinCentre(json, id); return c == null ? null : ((typeof c === "string" ? JSON.parse(c) : c) as EngineCentre); });
  const after = { ...doc, objects: asStretches(doc, t, snap) as DesignObject[] };
  const miss = unsewn({ objects: doc.objects, plan: planOf(doc) }, { objects: after.objects, plan: planOf(after) });
  check(miss.length === 0, `ring from its seam: sewn whole on the engine's plan (${miss.map((m) => `${m.name}: visits ${m.visits}, points not found again ${m.lost.length}/${m.points}`).join("; ") || "every point found again"})`);
}

// a column not sewn is caught: the design without one of its columns
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)]);
  const cut = { ...doc, objects: doc.objects.slice(0, 1) };
  const miss = unsewn({ objects: doc.objects, plan: planOf(doc) }, { objects: cut.objects, plan: planOf(cut) });
  check(miss.length === 1 && miss[0].id === "B" && miss[0].visits === 0, `unsewn: a column left out is listed (${miss.map((m) => m.id).join(", ")})`);
}

// the program's strada A (r's worker, stradaAEngine): the engine's rows and the candidates on the real plan, the same
// objects as the bench script (optimizeDesignA with satinCentre and planOf); in Node with the same wasm
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 20, 10, 20, 2), satin("D", 14, 3, 14, 13, 2)]);
  const eng = optimizerEngine();
  const p0 = planOf(doc), p1 = planWith(eng, doc);
  check(JSON.stringify([...p0.coords]) === JSON.stringify([...p1.coords]) && JSON.stringify([...p0.flags]) === JSON.stringify([...p1.flags]), "worker: the engine's plan as the app reads it");
  const bench = optimizeDesignA(doc, { rounds: 3, tries: 4, ...engineCalls(eng), planOf });
  const prog = optimizeDesignAWith(eng, doc, { rounds: 3, tries: 4 });
  check(JSON.stringify(prog.doc.objects) === JSON.stringify(bench.doc.objects), `worker: the same objects as the bench (${prog.doc.objects.map((o) => o.id).join(" ")})`);
  check(prog.outside.satinCentre.n === 4 && prog.threads.every((t) => t.timing.candidates >= 1), `worker: the engine's rows and the candidates (satinCentre ${prog.outside.satinCentre.n}, candidates ${prog.threads.map((t) => t.timing.candidates).join(", ")}, planned ${prog.outside.plan.n})`);
}

// rev 1922: two fills 1 mm apart and a column beside them, one thread: each fill sewn whole, once (its own object, its
// rows untouched), with its S and E where the route enters and leaves it; no trim between them
{
  const doc = design([fillRect("F1", 0, 0, 10, 10, 0), satin("C", 25, 5, 35, 5, 2), fillRect("F2", 11, 0, 10, 10, 0)]);
  const before = trimsOf(doc);
  const out = optimizeDesignA(doc, { rounds: 3, tries: 8 });
  const fills = out.doc.objects.filter((o) => o.stitch.type === "fill");
  check(fills.map((o) => o.id).sort().join() === "F1,F2" && fills.every((o) => JSON.stringify(o.stitch) === JSON.stringify(doc.objects.find((x) => x.id === o.id)!.stitch) && JSON.stringify(o.paths) === JSON.stringify(doc.objects.find((x) => x.id === o.id)!.paths)), `1922: each fill once, as drawn (${fills.map((o) => o.id).join(" ")})`);
  const k1 = out.doc.objects.findIndex((o) => o.id === "F1"), k2 = out.doc.objects.findIndex((o) => o.id === "F2");
  const between = out.doc.objects.slice(Math.min(k1, k2), Math.max(k1, k2) + 1);
  check(Math.abs(k1 - k2) <= 2 && between.slice(0, -1).every((o) => !o.trimAfter), `1922: no trim between the two fills (${between.map((o) => o.id).join(" ")})`);
  // the passage's ends (the first fill's E, the second's S): inside the outline as before; rev 2440: the first fill's S,
  // next to the trim from the column, on the outline itself (the engine takes it, rule 1922)
  const [fa, fb] = (k1 < k2 ? ["F1", "F2"] : ["F2", "F1"]).map((id) => fills.find((o) => o.id === id)!);
  const inside = (q?: readonly number[] | null) => !!q && q[0] > 0.29 && q[0] < 20.71 && q[1] > 0.29 && q[1] < 9.71;
  const at = (o: DesignObject) => `${o.id} [${o.start}] [${o.end}]`;
  check(inside(fa.end) && inside(fb.start), `1922: S and E inside the outline where the passage goes (${at(fa)}; ${at(fb)})`);
  const x0 = fa.id === "F1" ? 0 : 11, s = fa.start;
  check(!!s && Math.abs(Math.min(s[0] - x0, x0 + 10 - s[0], s[1], 10 - s[1])) < 1e-6, `2440: S on the outline next to the trim (${at(fa)})`);
  check(trimsOf(out.doc) < before, `1922: fewer trims than as drawn (${before} → ${trimsOf(out.doc)})`);
}

// rev 1923: two columns of the first colour 20 mm apart, a fill of the second colour between them: the route of the
// first colour passes hidden under the fill (sewn after it) instead of a trim; without the fill, a trim
{
  const BLUE = { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" };
  const two = (withFill: boolean): StitchDocument => ({
    ...emptyDoc(),
    threads: [RED, BLUE],
    objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2), ...(withFill ? [{ ...fillRect("F", 0, 2, 10, 16, 0), thread: "k2" }] : [])].map((o) => ({ ...o, thread: o.id === "F" ? "k2" : "k1" })),
  });
  const red = (d: StitchDocument) => optimizeDesignA(d, { rounds: 3, tries: 8 }).doc.objects.filter((o) => o.thread === "k1");
  const under = red(two(true)), alone = red(two(false));
  check(under.slice(0, -1).every((o) => !o.trimAfter) && under.some((o) => /-rp\d+$/.test(o.id) && o.paths[0].nodes.some((n, i, a) => i > 0 && (a[i - 1].p[1] - 10) * (n.p[1] - 10) <= 0)), `1923: under the later colour's fill, no trim (${under.map((o) => o.id + (o.trimAfter ? "✂" : "")).join(" ")})`);
  check(alone.slice(0, -1).some((o) => o.trimAfter), `1923: without it, a trim (${alone.map((o) => o.id + (o.trimAfter ? "✂" : "")).join(" ")})`);
}

// rev 1977: closed satins (frame, ring, small circle), each closed by its flag with the first node not repeated and
// with it repeated: all sewn whole on the engine's real plan (the flag alone was a ring the study saw open, its one
// visit lost: 0 visits, every point red)
{
  type V = [number, number];
  const rect = (x0: number, y0: number, x1: number, y1: number): V[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const circ = (r: number, n: number): V[] => Array.from({ length: n }, (_, i) => [30 + r * Math.cos((2 * Math.PI * i) / n), 30 + r * Math.sin((2 * Math.PI * i) / n)] as V);
  const shapes: [string, V[], V[]][] = [
    ["frame 100×30", rect(10, 10, 110, 40), rect(13, 13, 107, 37)],
    ["ring Ø30", circ(15, 48), circ(12, 48)],
    ["circle Ø10", circ(5, 32), circ(3, 32)],
  ];
  const eng = optimizerEngine();
  for (const [name, A, B] of shapes)
    for (const how of ["closed", "repeated"] as const) {
      const path = (P: V[]) => ({ closed: how === "closed", nodes: (how === "closed" ? P : [...P, P[0]]).map((p) => ({ p })) });
      const doc = design([{ ...satin("R", 0, 0, 1, 0, 3), paths: [path(A), path(B)] } as DesignObject]);
      const out = optimizeDesignA(doc, { rounds: 3, tries: 4, ...engineCalls(eng), planOf });
      const visits = out.doc.objects.filter((o) => (o as { visitOf?: string }).visitOf === "R").length;
      const miss = unsewn({ objects: doc.objects, plan: planOf(doc) }, { objects: out.doc.objects, plan: planOf(out.doc) }).filter((m) => m.missing);
      check(visits > 0 && miss.length === 0, `1977: ${name}, ${how}: sewn whole (visits ${visits}${miss.map((m) => `; red ${m.lost.length}/${m.points}`).join("")})`);
    }
}

// rev 1980: «cucitura dritta fino a» measured where the needle leaves and enters, on the rails, not between the
// centre lines: two columns 2 mm wide, side by side, rails 1.65 mm apart (centres 3.65): a straight move, no trim;
// rails 4 mm apart (centres 6): a trim, as before
{
  for (const [gap, trim] of [[1.65, false], [4, true]] as const) {
    const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 2 + gap, 10, 2 + gap, 2)]);
    const r = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
    const trims = r.route.route.filter((it) => it.kind === "trim").length;
    check((trims > 0) === trim && r.tot.trims === (trim ? 2 : 1), `1980: rails ${gap} mm apart (centres ${2 + gap}): ${trim ? "a trim" : "no trim, a straight move"} (trims in the route ${trims}, model ${r.tot.trims}; moves on the rails ${r.timing.railMoves})`);
  }
}

// rev 2015 (case 6 of rule 1980): a later colour's column with a long straight side (two vertices, 24 mm apart) beside
// two of the thread's columns 8 mm apart: its rails 2 mm from theirs (centres 4.5). Before, the later column had nodes
// only at its vertices and the route could not run under it: a trim between the two. Now a node every mm and its whole
// rails: under it, no trim between them
{
  const doc = design([satin("A", 2, 0, 6, 0, 2), satin("B", 14, 0, 18, 0, 2)]);
  const L = satin("L", -2, 4.5, 22, 4.5, 3);
  const r0 = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
  const lr = rails(L)!;
  const later = [{ rings: [[...lr[0], ...[...lr[1]].reverse()]], fill: false, centre: centre(L)!, rails: lr, id: "L" }];
  const r1 = stradaA(doc.objects, { rounds: 3, tries: 4, later })!;
  const trims = (r: typeof r0) => r.route.route.filter((it) => it.kind === "trim").length;
  check(trims(r0) === 1 && trims(r1) === 0 && r1.timing.railMoves > r0.timing.railMoves, `2015: under a later column's straight side: trims ${trims(r0)} → ${trims(r1)}, moves on the rails ${r0.timing.railMoves} → ${r1.timing.railMoves}`);
}

done("stradaA");
