// Module r, rev 2294, 2371 (B5), 2372 (B6): the type filter of «Ottimizza disegno» (strada A). Only tatami and its
// varieties enter the route; every other fill, and the appliqué, stays as drawn, like a locked object.
// - tr.1 the rule, type by type (tipiRiempimento.ts, fillKept);
// - tr.2 a design with two tatami fills and one fill of another kind between them: that one comes out exactly as when
//   it is locked (its place, its S and E, its stitches), for each kind kept (spiral, contour, gradient «blend», tartan
//   layer, half cross stitch, density gradient); the tatami ones enter the route (their S and E the route's);
// - tr.3 the varieties enter the route: carving, «Casuale», length and offset patterns, random length;
// - tr.4 an appliqué between two tatami fills: as when locked.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine, visitStarts } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { fillKept, routeFill } from "./tipiRiempimento";

const eng = Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts });
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const P = { rounds: 60, tries: 120 };
type SE = DesignObject & { start?: Vec2; end?: Vec2 };
const sq = (x: number, y: number, s: number) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
const obj = (id: string, pts: number[][], stitch: object, extra: object = {}): SE =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch,
     paths: [{ closed: true, nodes: pts.map((p) => ({ p })) }], ...extra }) as SE;
const tatami = (extra: object = {}) => ({ ...defaultStitch("fill"), method: "tatami", ...extra });
const kept: [string, object][] = [
  ["spiral", tatami({ method: "spiral" })],
  ["contour", tatami({ method: "contour" })],
  ["guided", tatami({ method: "guided" })],
  ["meander", tatami({ method: "meander" })],
  ["gradient blend", tatami({ gradient: { kind: "linear", from: [0, 0], to: [10, 0], stops: [], curve: "linear", steps: 4, dither: "rows", cell: 3, layer: 0, group: "g", seed: 1, mix: "blend" } })],
  ["tartan layer", tatami({ method: "tartan", tartan: { layer: 0 } })],
  ["tartan on tatami", tatami({ tartan: { layer: 0 } })],
  ["half cross", tatami({ method: "cross", crossKind: "half" })],
  ["density ramp", tatami({ ramp: { from: [0, 0], to: [10, 0], dense: 0.25, open: 0.8 } })],
  ["end row spacing", tatami({ endRowSpacing: 0.6 })],
];
const varieties: [string, object][] = [
  ["tatami", tatami()],
  ["carving", tatami({ carve: "diamonds", carveSize: 3 })],
  ["Casuale", tatami({ lengthRange: [2.5, 4.5], offsetRange: [0, 1], seed: 7 })],
  ["length and offset", tatami({ lengthPattern: [2, 3, 4], offsetPattern: [0, 0.5] })],
  ["random length", tatami({ randomLength: 20, seed: 3 })],
];

// tr.1
for (const [name, st] of kept) check(fillKept(obj("x", sq(0, 0, 5), st)) !== null, `tr.1 ${name}: stays out of the route (${fillKept(obj("x", sq(0, 0, 5), st))})`);
for (const [name, st] of varieties) check(routeFill(obj("x", sq(0, 0, 5), st)), `tr.1 ${name}: enters the route`);

const run = (objects: DesignObject[]) => (stradaAAnswer(eng, { doc: { ...emptyDoc(), threads: [K], objects } as StitchDocument, params: P }) as unknown as { doc: StitchDocument }).doc;
const strip = (d: StitchDocument, id: string) => JSON.stringify(d.objects.map((o) => (o.id === id ? { ...o, locked: false } : o)));
const A = obj("A", sq(0, 0, 8), tatami(), { start: [0.3, 0.3], end: [7.7, 7.7] });
const C = obj("C", sq(28, 0, 8), tatami(), { start: [28.3, 0.3], end: [35.7, 7.7] });

// tr.2
for (const [name, st] of kept) {
  const B = obj("B", sq(14, 0, 8), st, { start: [21.7, 7.7], end: [14.3, 0.3] });
  const out = run([A, B, C]), lock = run([A, { ...B, locked: true }, C]);
  const b = out.objects.find((o) => o.id === "B") as SE | undefined;
  const a = out.objects.find((o) => o.id === "A") as SE | undefined;
  check(!!b && JSON.stringify(b.stitch) === JSON.stringify(B.stitch) && JSON.stringify(b.paths) === JSON.stringify(B.paths) && JSON.stringify(b.start) === JSON.stringify(B.start) && JSON.stringify(b.end) === JSON.stringify(B.end),
    `tr.2 ${name}: its stitch, outline, S and E as drawn`);
  check(strip(out, "B") === strip(lock, "B"), `tr.2 ${name}: the design comes out as with it locked (${out.objects.map((o) => o.id).join(" ")} / ${lock.objects.map((o) => o.id).join(" ")})`);
  check(!!a && JSON.stringify(a.start) !== JSON.stringify(A.start), `tr.2 ${name}: the tatami A enters the route (S ${a?.start?.map((x) => x.toFixed(2)).join(";")})`);
}

// tr.3
for (const [name, st] of varieties) {
  const B = obj("B", sq(14, 0, 8), st, { start: [21.7, 7.7], end: [14.3, 0.3] });
  const out = run([A, B, C]);
  const b = out.objects.find((o) => o.id === "B") as SE | undefined;
  check(!!b && (JSON.stringify(b.start) !== JSON.stringify(B.start) || JSON.stringify(b.end) !== JSON.stringify(B.end)), `tr.3 ${name}: enters the route (S ${b?.start?.map((x) => x.toFixed(2)).join(";")}, E ${b?.end?.map((x) => x.toFixed(2)).join(";")})`);
}

// tr.4
{
  const B = obj("B", sq(14, 0, 8), defaultStitch("applique"));
  const out = run([A, B, C]), lock = run([A, { ...B, locked: true }, C]);
  const b = out.objects.find((o) => o.id === "B");
  check(!!b && JSON.stringify(b.stitch) === JSON.stringify(B.stitch) && JSON.stringify(b.paths) === JSON.stringify(B.paths), "tr.4 appliqué: as drawn");
  check(strip(out, "B") === strip(lock, "B"), `tr.4 appliqué: the design comes out as with it locked`);
}

done("tipiRiempimento");
