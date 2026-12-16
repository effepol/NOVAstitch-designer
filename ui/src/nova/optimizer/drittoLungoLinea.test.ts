// Rev 2169 (Signor Poletti, case 20): the hidden ways along a running line hold for the lines of the route too, when
// the route sews the line after the way (as the columns sewn after: else late, priced as one); the fills enter and
// leave on those lines, and on the lines of later threads. The line stays sewn whole.
// Case 20 (rebuilt): fills A and B (corners rounded 2 mm), a running line L sewn after, its first stretch ~1 mm above both.
// - dl.1 the route has ways along L (alongLines > 0) and the real plan only the final trim (3 → 1);
// - dl.2 L is one object, sewn whole; every way along L is Object.along on L (rev 2202: in its holes, before L or after it);
// - dl.3 the metro: no piece over the sewing beyond 1 mm, nothing over it not allowed;
// - dl.4 L in a later colour: the fills' thread goes from one fill to the other under it (no trim between them).
// Rev 2193–2194 (Architect, case 20): the way along the thread's own line is written as Object.along (the engine sews it
// in the line's holes), its stretches off the line priced in sight per mm, the way in the line hidden at 1 per mm.
// - dl.5 the green route or better: the ways along L as Object.along, in sight off the line at most 2.75 + 1.34 mm (rounded:
//   4.10), on the model and on the metro, and every stitch of them in a hole of L (its first stitch's too, rev 2202).
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, planOf } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { optimizeDesignA } from "./stradaA";
import { measurePlan } from "./planMeasure";
import { type EngineCentre } from "./postman";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const BLUE = { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" };
const eng = new StitchEngine() as unknown as { satinCentre: (d: string, id: string) => unknown };
const centreOf = (dj: string, id: string) => { const c = eng.satinCentre(dj, id); return c == null ? null : ((typeof c === "string" ? JSON.parse(c) : c) as EngineCentre); };
const line = (id: string, pts: Vec2[], thread: string): DesignObject => ({ id, name: id, thread, visible: true, locked: false, stitch: defaultStitch("running"), paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }] }) as DesignObject;
const L: Vec2[] = [[23.83, 11.76], [54.59, 12.28], [54.27, 6.3], [21.39, 5.09], [18.11, 9.16]];
// a fill as a rectangle with corners rounded 2 mm (as the rebuilt file)
const rounded = (id: string, x0: number, x1: number, y0: number, y1: number): DesignObject => {
  const nodes: { p: Vec2 }[] = [];
  for (const [cx, cy, a0] of [[x1 - 2, y0 + 2, -90], [x1 - 2, y1 - 2, 0], [x0 + 2, y1 - 2, 90], [x0 + 2, y0 + 2, 180]])
    for (let k = 0; k < 5; k++) { const a = ((a0 + (90 * k) / 4) * Math.PI) / 180; nodes.push({ p: [cx + 2 * Math.cos(a), cy + 2 * Math.sin(a)] }); }
  return { ...fillRect(id, x0, y0, x1 - x0, y1 - y0, 0), thread: "k1", paths: [{ closed: true, nodes }] } as DesignObject;
};
const case20 = (lineThread: string): StitchDocument => ({
  ...emptyDoc(),
  threads: lineThread === "k1" ? [RED] : [RED, BLUE],
  objects: [rounded("A", 18, 32.5, 12.8, 29.5), rounded("B", 43.9, 59.8, 13.5, 31.4), line("L", L, lineThread)],
});
const trims = (d: StitchDocument) => Array.from(planOf(d).flags).filter((f) => f & 2).length;

{
  const doc = case20("k1");
  const out = optimizeDesignA(doc, { rounds: 150, tries: 400, centreOf, planOf });
  const th = out.threads[0];
  check(th.timing.alongLines > 0 && trims(doc) === 3 && trims(out.doc) === 1, `dl.1 ways along the line (${th.timing.alongLines}), trims ${trims(doc)} → ${trims(out.doc)}`);
  const ids = out.doc.objects.map((o) => o.id);
  const ways = out.doc.objects.filter((o) => /-rp\d+$/.test(o.id) && o.paths[0].nodes.some((n, i, a) => i > 0 && Math.hypot(n.p[0] - a[i - 1].p[0], n.p[1] - a[i - 1].p[1]) > 3));
  check(ids.filter((x) => x === "L").length === 1 && ways.length > 0 && ways.every((o) => o.along?.line === "L"), `dl.2 L sewn once, whole, the ways along it in its holes (${out.doc.objects.map((o) => o.id + (o.along ? "↔" + o.along.line : "")).join(" ")})`);
  const m = measurePlan(out.doc.objects, planOf(out.doc));
  check(!m.pieces.some((x) => x.length > 1 + 1e-9) && m.overNotAllowed < 1e-6, `dl.3 the metro: pieces over the sewing ${m.pieces.map((x) => x.length.toFixed(2)).join(" ") || "none"}, not allowed ${m.overNotAllowed.toFixed(2)} mm, in sight ${m.sight.toFixed(2)} mm`);
  const al = out.doc.objects.filter((o) => o.along?.line === "L"), plan = planOf(out.doc);
  const at = (id: string) => { const k = out.doc.objects.findIndex((o) => o.id === id), r: Vec2[] = []; for (let i = 0; i < plan.objects.length; i++) if (plan.objects[i] === k) r.push([plan.coords[2 * i], plan.coords[2 * i + 1]]); return r; };
  const kL0 = out.doc.objects.findIndex((o) => o.id === "L"), r0 = plan.objects.indexOf(kL0);
  const holes = [...(r0 > 0 ? [[plan.coords[2 * r0 - 2], plan.coords[2 * r0 - 1]] as Vec2] : []), ...at("L")];
  const mine = al.flatMap((o) => at(o.id)), off = mine.filter((q) => !holes.some((h) => Math.hypot(h[0] - q[0], h[1] - q[1]) < 0.01));
  check(al.length >= 1 && th.tot.sightLen <= 4.1 && m.sight <= 4.1 && mine.length > 2 && off.length === 0, `dl.5 the ways along L as Object.along (${al.length}), in sight ${th.tot.sightLen.toFixed(2)} mm, metro ${m.sight.toFixed(2)} mm (green 2.75 + 1.34, rounded: ≤ 4.10), stitches off L's holes ${off.length} of ${mine.length}`);
}

{
  const doc = case20("k2");
  const out = optimizeDesignA(doc, { rounds: 150, tries: 400, centreOf, planOf });
  const red = out.doc.objects.filter((o) => o.thread === "k1");
  const kA = red.findIndex((o) => o.id === "A"), kB = red.findIndex((o) => o.id === "B");
  const between = red.slice(Math.min(kA, kB), Math.max(kA, kB));
  check(kA >= 0 && kB >= 0 && between.every((o) => !o.trimAfter) && out.threads[0].timing.alongLines > 0, `dl.4 L in a later colour: from fill to fill under it, no trim (${red.map((o) => o.id + (o.trimAfter ? "✂" : "")).join(" ")}, ways ${out.threads[0].timing.alongLines})`);
}

done("drittoLungoLinea");
