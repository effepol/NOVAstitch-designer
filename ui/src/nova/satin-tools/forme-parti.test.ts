// Operazioni fra forme, parts apart (rev 2288, the human decision-maker): an operation that leaves parts apart, whatever the
// stitch, makes each part an object of its own, born with the original's settings, then independent.
//   p.1 a fill cut in two by A (Sottrai): two fills «F · 1», «F · 2» in reading order, at F's place; «· 1» keeps the id;
//   p.2 reading order: one above the other, the upper part is «· 1»;
//   p.3 a running stitch cut in two: two running stitches, one stretch each;
//   p.4 a satin cut in two: two «Dividi e dirigi» groups, each its own pieces and underlays, named from «S · 1», «S · 2»;
//   p.5 a «Dividi e dirigi» group cut in two: two groups; «· 1» keeps the group's id; each its own lines;
//   p.6 a gradient's layers cut in two: each part its own set (a new set id for «· 2»), the layers in order;
//   p.7 Interseca leaving two parts: two objects;
//   p.8 a B already of two parts bitten on one: it stays one object (the operation left no new part apart);
//   p.9 one undo step brings the design back as it was.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { layerSetOf } from "../../lib/fillLayers";
import { setLanguage } from "../core/i18n";
import "./texts";
import { shapeOp } from "./forme";
import { splitGroupOf, splitGroupState } from "./group";
import { groupIds, planSplit } from "./split";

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
const FILL = { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false };
const obj = (id: string, paths: SubPath[], stitch: object, extra: Partial<DesignObject> = {}): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths,
  stitch: stitch as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
  ...extra,
});
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects });
const load = (doc: StitchDocument, selection: string[]) => useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [] } as never);
const xs = (o: DesignObject) => o.paths.flatMap((p) => p.nodes.map((n) => n.p[0]));
const ys = (o: DesignObject) => o.paths.flatMap((p) => p.nodes.map((n) => n.p[1]));
const cx = (o: DesignObject) => (Math.min(...xs(o)) + Math.max(...xs(o))) / 2;
const cy = (o: DesignObject) => (Math.min(...ys(o)) + Math.max(...ys(o))) / 2;
const names = () => st().doc.objects.map((o) => o.name);
/** A vertical bar through x 18–24, past the top and the bottom. */
const bar = () => obj("A", [sq(18, -5, 6, 40)], FILL);
const satin = (id: string) =>
  obj(id, [{ closed: false, nodes: [{ p: [0, 10] }, { p: [40, 10] }] }, { closed: false, nodes: [{ p: [0, 16] }, { p: [40, 16] }] }], { type: "satin", density: 0.4, underlay: false });

async function main() {
  // p.1 a fill cut in two
  {
    load(docOf([obj("X", [sq(-30, 0, 5)], FILL), obj("F", [sq(0, 0, 40, 30)], { ...FILL, angle: 35 }), obj("Z", [sq(60, 0, 5)], FILL), bar()]), ["A", "F"]);
    await shapeOp("minusFront");
    const objs = st().doc.objects;
    const parts = objs.filter((o) => o.name.startsWith("F"));
    check(parts.length === 2 && parts.every((o) => o.stitch.type === "fill" && o.paths.length === 1), "p.1: two fill objects, one zone each");
    check(JSON.stringify(names()) === JSON.stringify(["X", "F · 1", "F · 2", "Z", "A"]), `p.1: at F's place, named «F · 1», «F · 2» (${names().join(", ")})`);
    check(parts[0].id === "F" && parts[1].id !== "F", "p.1: «F · 1» keeps the id");
    check(cx(parts[0]) < cx(parts[1]), "p.1: side by side: the left one is «· 1»");
    check(parts.every((o) => (o.stitch as { angle: number }).angle === 35 && o.thread === "T1"), "p.1: the original's settings");
    check(st().selection.includes(parts[0].id) && st().selection.includes(parts[1].id), "p.1: both parts selected");
    check(st().past.length === 1, "p.1: one undo step");
    st().undo();
    check(JSON.stringify(st().doc.objects.map((o) => o.id)) === JSON.stringify(["X", "F", "Z", "A"]) && st().doc.objects[1].paths.length === 1, "p.9: Annulla brings F back whole");
  }
  // p.2 one above the other
  {
    load(docOf([obj("F", [sq(0, 0, 30, 40)], FILL), obj("A", [sq(-5, 18, 40, 6)], FILL)]), ["A", "F"]);
    await shapeOp("minusFront");
    const parts = st().doc.objects.filter((o) => o.id !== "A");
    check(parts.length === 2 && parts[0].name === "F · 1" && cy(parts[0]) < cy(parts[1]), "p.2: the upper part is «F · 1»");
  }
  // p.3 a running stitch cut in two
  {
    load(docOf([obj("R", [{ closed: false, nodes: [{ p: [0, 15] }, { p: [40, 15] }] }], { type: "running", length: 2.5, repeats: 1 }), bar()]), ["A", "R"]);
    await shapeOp("minusFront");
    const parts = st().doc.objects.filter((o) => o.id !== "A");
    check(parts.length === 2 && parts.every((o) => o.stitch.type === "running" && o.paths.length === 1), "p.3: two running stitches, one stretch each");
    check(parts[0].id === "R" && parts[0].name === "R · 1" && parts[1].name === "R · 2" && cx(parts[0]) < cx(parts[1]), "p.3: «R · 1» (the id) on the left, «R · 2»");
    check(st().past.length === 1, "p.3: one undo step");
  }
  // p.4 a satin cut in two
  {
    load(docOf([satin("S"), bar()]), ["A", "S"]);
    await shapeOp("minusFront");
    const d = st().doc;
    const groups = d.nova?.splitGroups ?? [];
    check(groups.length === 2, `p.4: two «Dividi e dirigi» groups (${groups.length})`);
    const srcNames = groups.map((g) => g.source.name);
    check(JSON.stringify(srcNames) === JSON.stringify(["S · 1", "S · 2"]), `p.4: the groups made from «S · 1», «S · 2» (${srcNames.join(", ")})`);
    check(groups.every((g) => splitGroupState(d, g).state === "ok" && new Set(g.pieceIds).size === 1), "p.4: each group whole, one piece each");
    check(groups.every((g) => (g.contourUnderlayIds ?? (g.contourUnderlayId ? [g.contourUnderlayId] : [])).length >= 0 && groupIds(g).every((id) => d.objects.some((o) => o.id === id))), "p.4: each group its own objects");
    const sets = groups.map((g) => new Set(groupIds(g)));
    check(![...sets[0]].some((id) => sets[1].has(id)), "p.4: no object in both groups");
    const left = groups.map((g) => Math.max(...xs(d.objects.find((o) => o.id === g.pieceIds[0])!)));
    check(left[0] <= 18.01 && Math.min(...xs(d.objects.find((o) => o.id === groups[1].pieceIds[0])!)) >= 23.99, "p.4: «S · 1» left of A, «S · 2» right");
    check(d.objects.every((o) => o.id === "A" || splitGroupOf(d, o.id)), "p.4: nothing left out of the groups");
    check(st().past.length === 1, "p.4: one undo step");
  }
  // p.5 a «Dividi e dirigi» group cut in two
  {
    const doc0 = docOf([obj("G", [sq(0, 0, 40, 6)], FILL), bar()]);
    const made = planSplit(doc0, { id: "G", cuts: [[[8, -1], [8, 7]]], directions: [[[30, 1], [30, 5]]], laps: [] })!;
    const g0 = splitGroupOf(made.doc, made.made[0])!;
    load(made.doc, ["A", ...groupIds(g0)]);
    await shapeOp("minusFront");
    const d = st().doc;
    const groups = d.nova?.splitGroups ?? [];
    check(groups.length === 2 && groups[0].id === g0.id, "p.5: two groups; «· 1» keeps the group's id");
    check(JSON.stringify(groups.map((g) => g.source.name)) === JSON.stringify(["G · 1", "G · 2"]), `p.5: named «G · 1», «G · 2» (${groups.map((g) => g.source.name).join(", ")})`);
    check(groups[0].cuts.length === 1 && groups[1].cuts.length === 0, "p.5: the cut goes with the part it lies in");
    check(groups[0].rungs.length === 0 && groups[1].rungs.length === 1, "p.5: the direction line goes with its part");
    check(new Set(groups[0].pieceIds).size === 2 && new Set(groups[1].pieceIds).size === 1, "p.5: two pieces in «G · 1» (its cut), one in «G · 2»");
    check(groups.every((g) => splitGroupState(d, g).state === "ok"), "p.5: both groups whole");
    check(st().past.length === 1, "p.5: one undo step");
  }
  // p.6 a gradient's layers cut in two
  {
    const grad = (id: string, k: number) => obj(id, [sq(0, 0, 40, 30)], { ...FILL, gradient: { group: "G1", layer: k } });
    load(docOf([grad("L1", 0), grad("L2", 1), bar()]), ["A", "L1"]);
    await shapeOp("minusFront");
    const objs = st().doc.objects.filter((o) => o.id !== "A");
    check(objs.length === 4, `p.6: two layers × two parts (${objs.length})`);
    const sets = objs.map((o) => layerSetOf(o));
    check(sets[0] === sets[1] && sets[2] === sets[3] && sets[0] !== sets[2] && sets[0] === "gradient:G1", "p.6: «· 1» keeps the set, «· 2» a set of its own");
    check(objs[0].id === "L1" && objs[1].id === "L2", "p.6: «· 1»'s layers keep their ids");
    check(JSON.stringify(objs.map((o) => o.name)) === JSON.stringify(["L1 · 1", "L2 · 1", "L1 · 2", "L2 · 2"]), `p.6: names (${objs.map((o) => o.name).join(", ")})`);
  }
  // p.7 Interseca leaving two parts
  {
    load(docOf([obj("F", [sq(0, 0, 40, 30)], FILL), obj("A", [sq(2, 2, 6, 6), sq(30, 20, 6, 6)], FILL)]), ["A", "F"]);
    await shapeOp("intersect");
    const objs = st().doc.objects;
    check(objs.length === 2 && JSON.stringify(objs.map((o) => o.name)) === JSON.stringify(["F · 1", "F · 2"]), `p.7: two objects (${objs.map((o) => o.name).join(", ")})`);
  }
  // p.8 a B already of two parts, bitten on one
  {
    load(docOf([obj("F", [sq(0, 0, 10, 10), sq(30, 0, 10, 10)], FILL), obj("A", [sq(5, 5, 10, 10)], FILL)]), ["A", "F"]);
    await shapeOp("minusFront");
    const objs = st().doc.objects.filter((o) => o.id !== "A");
    check(objs.length === 1 && objs[0].id === "F" && objs[0].name === "F" && objs[0].paths.length === 2, "p.8: it stays one object, its name");
  }
  done("forme — parts apart");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
