// Operazioni fra forme on satins and running stitches (rev 2207, 2268): Sottrai and Interseca cut them.
//   s.1 a running stitch: Sottrai keeps its stretches outside A, Interseca those inside; same id, a running stitch;
//   s.2 a satin: Sottrai cuts the column; the parts become a «Dividi e dirigi» group (the same rules as its cuts),
//       with B's thread and settings, in B's place; nothing sewn inside A; A stays;
//   s.3 a satin: Interseca keeps the column inside A; A goes;
//   s.4 a satin bitten on one side: one column, its side follows A;
//   s.5 a B that A does not touch: Sottrai leaves it as it is; Interseca takes it away (everything empty: a message);
//   s.6 one undo step; the new pieces are selected.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { flatten } from "../../lib/geometry";
import { engine } from "../../engine/client";
import { setLanguage, t } from "../core/i18n";
import "./texts";
import { shapeOp } from "./forme";
import { splitGroupOf } from "./group";
import { satinSides } from "./outline";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];

const st = () => useStore.getState();
const sq = (x: number, y: number, w: number, h = w): SubPath => ({
  closed: true,
  nodes: (
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ] as Vec2[]
  ).map((p) => ({ p })),
});
const base = (id: string, paths: SubPath[], stitch: object): DesignObject => ({
  id,
  name: id,
  thread: `T${id}`,
  visible: true,
  locked: false,
  paths,
  stitch: stitch as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
const fill = (id: string, p: SubPath) => base(id, [p], { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false });
const line: SubPath = { closed: false, nodes: [{ p: [5, -5] }, { p: [5, 40] }] };
const running = (id: string) => base(id, [line], { type: "running", length: 2.5, repeats: 1 });
const SATIN = { type: "satin", width: 4, density: 0.37, pullComp: 0.1, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false };
const satin = (id: string) => base(id, [line], SATIN);
function start(objects: DesignObject[], selection: string[]): void {
  const threads = objects.map((o) => ({ id: o.thread, name: o.thread, color: "#cc0000", brand: "", code: "" }));
  const doc: StitchDocument = { ...emptyDoc(), threads, objects };
  useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [] } as never);
}
const obj = (id: string) => st().doc.objects.find((o) => o.id === id);
const lengthOf = (o: DesignObject) => o.paths.reduce((s, sp) => s + flatten(sp, 16).reduce((a, p, i, arr) => a + (i ? Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) : 0), 0), 0);
// strictly inside the box (a margin: the new ends lie on A's edge)
const inBox = (p: Vec2, x0: number, y0: number, x1: number, y1: number, m = 0.05) => p[0] > x0 + m && p[0] < x1 - m && p[1] > y0 + m && p[1] < y1 - m;
const pieces = () => st().doc.objects.filter((o) => o.stitch.type === "satin" && !!splitGroupOf(st().doc, o.id));
const sidePoints = (o: DesignObject) => (satinSides(o) ?? [[], []]).flat();
const lastToast = () => (st() as unknown as { toasts: { text: string }[] }).toasts.at(-1)?.text ?? "";

async function main(): Promise<void> {
  // ---------------------------------------------------------------- s.1 running stitch
  start([running("R"), fill("A", sq(0, 10, 20))], ["A", "R"]);
  await shapeOp("minusFront");
  // its two stretches apart: two running stitches (rev 2288)
  const rs = st().doc.objects.filter((o) => o.stitch.type === "running");
  const len = rs.reduce((s, o) => s + lengthOf(o), 0);
  check(rs.length === 2 && rs[0].id === "R" && rs.every((o) => o.paths.length === 1) && Math.abs(len - 25) < 0.05, `s.1 Sottrai: the running stitch keeps its two stretches outside A, one object each (${rs.length} objects, ${len.toFixed(2)} mm)`);
  check(rs.every((o) => o.paths.every((sp) => !sp.closed) && o.thread === "TR") && !!obj("A"), "s.1 Sottrai: open stretches, its thread; A stays");
  check(rs.flatMap((o) => o.paths.flatMap((sp) => flatten(sp, 16))).every((p) => !inBox(p, 0, 10, 20, 30)), "s.1 Sottrai: nothing inside A");
  start([running("R"), fill("A", sq(0, 10, 20))], ["A", "R"]);
  await shapeOp("intersect");
  check(obj("R")!.paths.length === 1 && Math.abs(lengthOf(obj("R")!) - 20) < 0.05 && !obj("A"), `s.1 Interseca: the stretch inside A (${lengthOf(obj("R")!).toFixed(2)} mm); A goes`);

  // ---------------------------------------------------------------- s.2 satin, Sottrai across the column
  start([fill("P", sq(-40, 0, 5)), satin("S"), fill("A", sq(0, 10, 20))], ["A", "S"]);
  await shapeOp("minusFront");
  const ps = pieces();
  check(ps.length === 2, `s.2 Sottrai: the column cut in two pieces (${ps.length})`);
  check(ps.every((o) => sidePoints(o).every((p) => !inBox(p, 0, 10, 20, 30))), "s.2 Sottrai: nothing of the pieces inside A");
  check(ps.every((o) => o.thread === "TS" && (o.stitch as unknown as { density: number }).density === 0.37), "s.2 the pieces keep B's thread and settings");
  const order = st().doc.objects.map((o) => o.id);
  check(order[0] === "P" && order.at(-1) === "A" && ps.every((o) => order.indexOf(o.id) > 0 && order.indexOf(o.id) < order.length - 1), `s.2 the group sits in B's place (${order.join(",")})`);
  check(!!obj("A") && !obj("S"), "s.2 A stays; the satin is now the group");
  check(st().past.length === 1, "s.6 one undo step");
  // the column cut in two: a group per piece (rev 2288)
  const gs = ps.map((o) => splitGroupOf(st().doc, o.id)!);
  check(gs.length === 2 && gs[0].id !== gs[1].id, "s.2 a group per part apart (rev 2288)");
  check(st().selection.length > 0 && st().selection.every((id) => gs.some((g) => [...g.pieceIds, ...g.linkIds].includes(id))), "s.6 the groups' pieces are selected");
  st().undo();
  check(!!obj("S") && obj("S")!.stitch.type === "satin" && pieces().length === 0, "s.6 Annulla: the satin as before");

  // ---------------------------------------------------------------- s.3 satin, Interseca
  start([satin("S"), fill("A", sq(0, 10, 20))], ["A", "S"]);
  await shapeOp("intersect");
  const pi = pieces();
  check(pi.length === 1 && !obj("A"), `s.3 Interseca: one piece, A goes (${pi.length})`);
  check(pi.length === 1 && sidePoints(pi[0]).every((p) => p[1] >= 10 - 0.05 && p[1] <= 30 + 0.05), "s.3 Interseca: the piece lies inside A");

  // ---------------------------------------------------------------- s.4 satin bitten on one side
  start([satin("S"), fill("A", sq(6, 10, 10))], ["A", "S"]);
  await shapeOp("minusFront");
  const pb = pieces();
  check(pb.length === 1, `s.4 a bite on one side: still one column (${pb.length})`);
  check(pb.length === 1 && sidePoints(pb[0]).every((p) => !inBox(p, 6, 10, 16, 20)), "s.4 its side follows A's edge");

  // ---------------------------------------------------------------- s.5 untouched
  start([satin("S"), fill("A", sq(50, 50, 10))], ["A", "S"]);
  const before = obj("S");
  await shapeOp("minusFront");
  check(obj("S") === before && st().past.length === 0, "s.5 Sottrai: a satin A does not touch stays as it is");
  start([satin("S"), running("R"), fill("A", sq(50, 50, 10))], ["A", "S", "R"]);
  await shapeOp("intersect");
  check(!!obj("S") && st().past.length === 0 && lastToast() === t("m.forme.empty"), "s.5 Interseca with nothing in common: nothing changes, a message");

  done("forme — satins and running stitches");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
