// Operazioni fra forme on fills (rev 2177–2178, 2207, 2268, 2276):
//   f.1 who commands: the first shape clicked (A); with a marquee, the one highest in the Sequenza;
//       «Scambia» inverts; a gradient's layers are one shape;
//   f.2 Sottrai: each B loses the part A covers; A stays; B keeps its id, thread, look, place, group;
//   f.3 Interseca: each B keeps only the part A covers; A goes;
//   f.4 Unisci / Escludi: one shape, in the place and with the look of the B highest in the Sequenza;
//       A and the other B go;
//   f.5 a B left empty goes; everything empty: nothing changes, a message;
//   f.6 one operation = one undo step; the results are selected;
//   f.7 off, with the reason: fewer than two shapes; Unisci / Escludi with a satin or a running stitch.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { setLanguage, t } from "../core/i18n";
import "./texts";
import { commanderOf, shapeOp, shapeOpOff, swapCommander, unitsOf } from "./forme";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];

const st = () => useStore.getState();
const poly = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const sq = (x: number, y: number, s: number) =>
  poly([
    [x, y],
    [x + s, y],
    [x + s, y + s],
    [x, y + s],
  ]);
const fill = (id: string, path: SubPath, extra: Partial<DesignObject> = {}): DesignObject => ({
  id,
  name: id,
  thread: `T${id}`,
  visible: true,
  locked: false,
  paths: [path],
  stitch: { type: "fill", angle: 30, spacing: 0.4, stitchLength: 3, underlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
  ...extra,
});
const satin = (id: string): DesignObject => ({
  ...fill(id, { closed: false, nodes: [{ p: [5, -5] }, { p: [5, 40] }] }),
  stitch: { type: "satin", width: 4, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
});
const running = (id: string): DesignObject => ({ ...satin(id), stitch: { type: "running", length: 2.5, repeats: 1 } as unknown as DesignObject["stitch"] });
function start(objects: DesignObject[], selection: string[], groups?: Partial<StitchDocument>): void {
  const threads = objects.map((o) => ({ id: o.thread, name: o.thread, color: "#cc0000", brand: "", code: "" }));
  const doc: StitchDocument = { ...emptyDoc(), threads, objects, ...groups };
  useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [] } as never);
}
// area of the result (shoelace on the nodes; the results of squares are straight)
const area = (o: DesignObject | undefined) =>
  o
    ? Math.abs(
        o.paths.reduce((a, sp) => {
          const p = sp.nodes.map((n) => n.p);
          return a + p.reduce((s, q, i) => s + (q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1]) / 2, 0);
        }, 0),
      )
    : -1;
const obj = (id: string) => st().doc.objects.find((o) => o.id === id);
const ids = () => st().doc.objects.map((o) => o.id).join(",");
const near = (a: number, b: number) => Math.abs(a - b) <= 0.02 * b;
const lastToast = () => (st() as unknown as { toasts: { text: string }[] }).toasts.at(-1)?.text ?? "";

async function main(): Promise<void> {
  // ---------------------------------------------------------------- f.1 who commands
  // the order of the objects (Sequenza, top row first): P, B, A
  const three = () => [fill("P", sq(-30, 0, 10)), fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))];
  start(three(), ["A", "B"]);
  check(commanderOf(st().doc, st().selection)?.join() === "A", "f.1 clicks: the first clicked commands (A, clicked before B)");
  start(three(), ["B", "A"]);
  check(commanderOf(st().doc, st().selection)?.join() === "B", "f.1 clicks: the other way round, B commands");
  // a marquee selects in the document's order: the highest in the Sequenza commands
  start(three(), ["P", "B", "A"]);
  check(commanderOf(st().doc, st().selection)?.join() === "P", "f.1 marquee: the shape highest in the Sequenza commands");
  start(three(), ["A", "B"]);
  check(swapCommander(st().doc, ["A", "B"]).join() === "B,A", "f.1 Scambia: B commands, A undergoes");
  check(swapCommander(st().doc, swapCommander(st().doc, ["A", "B"])).join() === "A,B", "f.1 Scambia twice: as before");
  const grad = (id: string) => fill(id, sq(0, 0, 20), { stitch: { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false, gradient: { group: "G1" } } as unknown as DesignObject["stitch"] });
  start([grad("L1"), grad("L2"), fill("A", sq(10, 10, 20))], ["A", "L1", "L2"]);
  check(JSON.stringify(unitsOf(st().doc, st().selection)) === JSON.stringify([["A"], ["L1", "L2"]]), "f.1 a gradient's layers are one shape");

  // ---------------------------------------------------------------- f.2 Sottrai
  start([fill("P", sq(-30, 0, 10), { group: "G" }), fill("B", sq(0, 0, 20), { group: "G" }), fill("A", sq(10, 10, 20))], ["A", "B"], { groupNames: { G: "G" } });
  const b0 = obj("B")!;
  await shapeOp("minusFront");
  const b = obj("B")!;
  check(near(area(b), 300), `f.2 Sottrai: B loses the part A covers (area ${area(b).toFixed(1)}, expected 300)`);
  check(near(area(obj("A")), 400), "f.2 Sottrai: A stays as it was");
  check(ids() === "P,B,A", `f.2 Sottrai: B keeps its place (order ${ids()})`);
  check(b.thread === b0.thread && JSON.stringify(b.stitch) === JSON.stringify(b0.stitch) && b.name === "B" && b.group === "G", "f.2 Sottrai: B keeps its thread, look, name and group");
  check(st().past.length === 1, "f.6 one operation = one undo step");
  check(st().selection.join() === "B", "f.6 the result is selected");
  st().undo();
  check(near(area(obj("B")), 400) && ids() === "P,B,A", "f.6 Annulla: as before");
  // A below B in the Sequenza: still B minus A (not the engine's «bottom minus front»)
  start([fill("A", sq(10, 10, 20)), fill("B", sq(0, 0, 20))], ["A", "B"]);
  await shapeOp("minusFront");
  check(near(area(obj("B")), 300) && near(area(obj("A")), 400), "f.2 Sottrai with A first in the Sequenza: B minus A, A stays");
  // several B: each separately
  start([fill("B1", sq(0, 0, 20)), fill("B2", sq(20, 20, 20)), fill("A", sq(10, 10, 20))], ["A", "B1", "B2"]);
  await shapeOp("minusFront");
  check(near(area(obj("B1")), 300) && near(area(obj("B2")), 300) && near(area(obj("A")), 400), "f.2 Sottrai on two B: each loses its part");
  // a gradient's layers undergo together
  start([grad("L1"), grad("L2"), fill("A", sq(10, 10, 20))], ["A", "L1", "L2"]);
  await shapeOp("minusFront");
  check(near(area(obj("L1")), 300) && near(area(obj("L2")), 300), "f.2 Sottrai on a gradient: every layer loses the same part");

  // ---------------------------------------------------------------- f.3 Interseca
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  await shapeOp("intersect");
  check(near(area(obj("B")), 100) && !obj("A") && ids() === "B", `f.3 Interseca: B keeps the common part, A goes (${ids()})`);

  // ---------------------------------------------------------------- f.4 Unisci / Escludi
  start([fill("P", sq(-30, 0, 10)), fill("B1", sq(0, 0, 20)), fill("A", sq(10, 10, 20)), fill("B2", sq(25, 0, 10))], ["A", "B2", "B1"]);
  await shapeOp("unite");
  check(ids() === "P,B1" && near(area(obj("B1")), 400 + 400 - 100 + 100), `f.4 Unisci: one shape where the B highest in the Sequenza was (${ids()}, area ${area(obj("B1")).toFixed(1)})`);
  check(obj("B1")!.thread === "TB1", "f.4 Unisci: with its thread and look");
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  await shapeOp("exclude");
  // the two parts covered once touch only at two points: parts apart, two objects (rev 2288)
  const ex = st().doc.objects;
  check(ex.length === 2 && ex[0].id === "B" && ex.map((o) => o.name).join(",") === "B · 1,B · 2" && near(ex.reduce((s, o) => s + area(o), 0), 600), `f.4 Escludi: the parts covered once, one object each (${ex.map((o) => o.name).join(",")}, area ${ex.reduce((s, o) => s + area(o), 0).toFixed(1)})`);

  // ---------------------------------------------------------------- f.5 empty
  start([fill("B1", sq(0, 0, 20)), fill("B2", sq(100, 100, 5)), fill("A", sq(10, 10, 20))], ["A", "B1", "B2"]);
  await shapeOp("intersect");
  check(ids() === "B1" && near(area(obj("B1")), 100), `f.5 Interseca: the B outside A goes (${ids()})`);
  start([fill("B", sq(10, 10, 5)), fill("A", sq(0, 0, 40))], ["A", "B"]);
  await shapeOp("minusFront");
  check(ids() === "B,A" && st().past.length === 0 && lastToast() === t("m.forme.empty"), "f.5 everything empty: nothing changes, a message");

  // ---------------------------------------------------------------- f.7 off
  start(three(), ["A"]);
  check(shapeOpOff(st().doc, st().selection, "minusFront") === t("m.forme.pickTwo"), "f.7 one shape: off, «select two»");
  start([satin("S"), fill("A", sq(10, 10, 20))], ["A", "S"]);
  check(shapeOpOff(st().doc, st().selection, "unite") === t("m.forme.noSatin") && shapeOpOff(st().doc, st().selection, "exclude") === t("m.forme.noSatin"), "f.7 Unisci and Escludi off on a satin, with the reason");
  start([running("R"), fill("A", sq(10, 10, 20))], ["R", "A"]);
  check(shapeOpOff(st().doc, st().selection, "unite") === t("m.forme.noSatin"), "f.7 off on a running stitch, also when it commands");
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  check(["unite", "minusFront", "intersect", "exclude"].every((op) => shapeOpOff(st().doc, st().selection, op as never) === null), "f.7 two fills: all four on");
  await shapeOp("unite");
  start([satin("S"), fill("A", sq(10, 10, 20))], ["A", "S"]);
  await shapeOp("unite");
  check(ids() === "S,A" && st().past.length === 0, "f.7 off means off: Unisci on a satin changes nothing");

  done("forme — fills");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
