// Operazioni fra forme with «Dividi e dirigi» groups (rev 2207: no group is ever left broken):
//   g.1 a group undergoes Sottrai: made again from its shape minus A (same group, its cuts kept), nothing inside A;
//   g.2 a group undergoes Interseca: made again from the part inside A;
//   g.3 a group commands Sottrai: B loses the group's shape; the group stays as it is;
//   g.4 a group commands Interseca: it goes whole (its pieces, links and record);
//   g.5 a group B that A takes whole: it goes whole;
//   g.6 one undo step; the group never broken.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { setLanguage } from "../core/i18n";
import "./texts";
import { shapeOp } from "./forme";
import { splitGroupOf, splitGroupState } from "./group";
import { groupIds, planSplit } from "./split";
import { satinSides } from "./outline";
import { shape, T_CUTS, T_OUT } from "./fixtures";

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
const fill = (id: string, p: SubPath): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths: [p],
  stitch: { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
/** A document with the «t» made a group (its two cuts) and the other objects after it. */
function start(others: DesignObject[], pick: (groupIds: string[]) => string[]): string {
  const t = { ...shape("T", [T_OUT]), thread: "T1" };
  const doc0: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [t, ...others] };
  const made = planSplit(doc0, { id: "T", cuts: T_CUTS, directions: [], laps: [] })!;
  const g = splitGroupOf(made.doc, made.made[0])!;
  useStore.setState({ doc: made.doc, past: [], future: [], selection: pick(groupIds(g)), plan: null, toasts: [] } as never);
  return g.id;
}
const group = (id: string) => (st().doc.nova?.splitGroups ?? []).find((g) => g.id === id);
const inBox = (p: Vec2, x0: number, y0: number, x1: number, y1: number, m = 0.05) => p[0] > x0 + m && p[0] < x1 - m && p[1] > y0 + m && p[1] < y1 - m;
const piecesOf = (gid: string) => (group(gid)?.pieceIds ?? []).map((id) => st().doc.objects.find((o) => o.id === id)!).filter(Boolean);
const area = (paths: SubPath[]) =>
  Math.abs(
    paths.reduce((a, sp) => {
      const p = sp.nodes.map((n) => n.p);
      return a + p.reduce((s, q, i) => s + (q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1]) / 2, 0);
    }, 0),
  );

async function main(): Promise<void> {
  // the tail of the «t» (y below 3; its tip goes down to −2) under A: all of it, no part apart left (rev 2288)
  const cutA = () => fill("A", sq(-1, -3, 10, 6));

  // ---------------------------------------------------------------- g.1 a group undergoes Sottrai
  let gid = start([cutA()], (ids) => ["A", ...ids]);
  const before = group(gid)!;
  await shapeOp("minusFront");
  let g = group(gid);
  check(!!g && splitGroupState(st().doc, g).state === "ok", "g.1 Sottrai: the group is still a whole group (same id)");
  check(!!g && g.cuts.length === before.cuts.length, "g.1 Sottrai: its cuts kept");
  check(!!g && piecesOf(gid).every((o) => (satinSides(o) ?? [[], []]).flat().every((p) => !inBox(p, -1, -1, 9, 3))), "g.1 Sottrai: nothing of its pieces inside A");
  check(!!g && g.source.paths.flatMap((sp) => sp.nodes.map((n) => n.p)).every((p) => !inBox(p, -1, -1, 9, 3)), "g.1 Sottrai: its shape is the shape minus A");
  check(!!st().doc.objects.find((o) => o.id === "A") && st().past.length === 1, "g.1 A stays; g.6 one undo step");
  st().undo();
  check(JSON.stringify(group(gid)) === JSON.stringify(before), "g.6 Annulla: the group as before");

  // ---------------------------------------------------------------- g.2 a group undergoes Interseca
  gid = start([cutA()], (ids) => ["A", ...ids]);
  await shapeOp("intersect");
  g = group(gid);
  check(!!g && splitGroupState(st().doc, g).state === "ok" && !st().doc.objects.some((o) => o.id === "A"), "g.2 Interseca: the group made again, A goes");
  check(!!g && g.source.paths.flatMap((sp) => sp.nodes.map((n) => n.p)).every((p) => p[1] <= 3 + 0.05), "g.2 Interseca: its shape is the part inside A");

  // ---------------------------------------------------------------- g.3 a group commands Sottrai
  gid = start([fill("B", sq(-5, 8, 12, 4))], (ids) => [...ids, "B"]);
  const objsBefore = JSON.stringify(st().doc.objects.filter((o) => o.id !== "B"));
  await shapeOp("minusFront");
  // the stem crosses B: two parts apart, two objects (rev 2288)
  const bs = st().doc.objects.filter((o) => o.name.startsWith("B"));
  check(bs.length === 2 && bs[0].id === "B" && bs.map((o) => o.name).join(",") === "B · 1,B · 2", `g.3 Sottrai: the stem cuts B in two objects (${bs.map((o) => o.name).join(",")})`);
  check(Math.abs(bs.reduce((s, o) => s + area(o.paths), 0) - (48 - 20)) < 0.5, `g.3 Sottrai: B loses the group's shape (area ${bs.reduce((s, o) => s + area(o.paths), 0).toFixed(2)}, expected 28)`);
  check(JSON.stringify(st().doc.objects.filter((o) => !o.name.startsWith("B"))) === objsBefore && splitGroupState(st().doc, group(gid)!).state === "ok", "g.3 the group stays as it is");

  // ---------------------------------------------------------------- g.4 a group commands Interseca
  gid = start([fill("B", sq(-5, 8, 12, 4))], (ids) => [...ids, "B"]);
  const ids4 = groupIds(group(gid)!);
  await shapeOp("intersect");
  check(!group(gid) && !st().doc.objects.some((o) => ids4.includes(o.id)), "g.4 Interseca: the group commanding goes whole (pieces, links, record)");
  check(Math.abs(area(st().doc.objects.find((o) => o.id === "B")!.paths) - 20) < 0.5, "g.4 B keeps the common part");

  // ---------------------------------------------------------------- g.5 a group B taken whole
  // (with another B that keeps a part: everything empty would change nothing, rule f.5)
  gid = start([fill("A", sq(-10, -10, 30, 30)), fill("C", sq(15, 0, 10))], (ids) => ["A", ...ids, "C"]);
  const ids5 = groupIds(group(gid)!);
  await shapeOp("minusFront");
  check(!group(gid) && !st().doc.objects.some((o) => ids5.includes(o.id)), "g.5 Sottrai under a bigger A: the group goes whole");
  check(Math.abs(area(st().doc.objects.find((o) => o.id === "C")!.paths) - 50) < 0.5, "g.5 the other B keeps its part");

  done("forme — «Dividi e dirigi» groups");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
