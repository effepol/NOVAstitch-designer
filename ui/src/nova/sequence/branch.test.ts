// Module b — branching invisible to the user (contract, 03/12; «m parte 3» point 4): a
// «Dividi e dirigi» group or a Mitred corner is one row of the sequence, with one start (S)
// and one end (E) on the design; its pieces and links show no row, no pin, no connection.
// (The «k» of module m's «m parte 3» joins these tests when it is in main; the «a» stands for it.)

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { letterA, A_CUTS } from "../satin-tools/fixtures";
import { computeHandles, stitchEnds } from "../../canvas/handles";
import { panelRows } from "./rows";
import { connections, neighborPoints, startEndMarks } from "./overlay";
import { branchOf } from "./branch";
import { fullPlan } from "./dst";
import { obj, poly } from "./corpus";
import "../satin-tools/texts";

const s = () => useStore.getState();
const off = registerSatinToolCommands();
const near = (a: Vec2 | undefined, b: Vec2) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

function start(objects: DesignObject[], extra: Partial<StitchDocument> = {}): void {
  s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects, ...extra });
}
const line = (id: string, x: number): DesignObject => ({ ...obj(id, defaultStitch("running"), [poly([[x, -10], [x + 10, -10]], false)]), thread: "T1" });

/** What the user sees of a design: the sequence's object rows and the pins on the design. */
function seen(doc: StitchDocument) {
  const rows = panelRows(doc);
  const objectRows = rows.filter((r) => r.kind === "object");
  const marks = startEndMarks(doc, fullPlan(doc));
  return { rows, objectRows, marks };
}

// ---- «Dividi e dirigi» on the «a», between two lines
start([line("L", -20), letterA(), line("R", 20)]);
runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: null, end: null });
{
  const doc = s().doc;
  const g = doc.nova?.splitGroups?.[0];
  const ids = g ? [...g.pieceIds, ...g.linkIds] : [];
  check(!!g && g.pieceIds.length >= 2, `the «a» split: a group of ${g?.pieceIds.length} pieces and ${g?.linkIds.length} links`);
  const { rows, objectRows, marks } = seen(doc);
  check(objectRows.length === 3 && rows.length === 3, `one row for the group, between the two lines (${rows.length} rows: ${rows.map((r) => r.kind).join(", ")})`);
  const row = objectRows[1].kind === "object" ? objectRows[1].row : null;
  check(!!row && row.split?.group === g?.id && row.ids.length === ids.length && row.ids.every((id) => ids.includes(id)), "the group's row holds all its pieces and links");
  check(row?.split?.name === "a", `the row has the shape's name (${row?.split?.name})`);
  const inGroup = marks.filter((m) => ids.includes(m.objId));
  check(marks.length === 6 && inGroup.length === 2 && inGroup.some((m) => m.kind === "start") && inGroup.some((m) => m.kind === "end"), `one S and one E for the group, none for its pieces (${marks.length} pins, ${inGroup.length} of the group)`);
  check(inGroup.every((m) => m.auto), "not set by the user: drawn faint (automatic)");
  // no connection inside the group: only the one into it and the one out of it
  const lastId = row?.last.id;
  const inner = connections(doc, fullPlan(doc)).filter((c) => c.kind !== "trim" && c.objId && ids.includes(c.objId) && c.objId !== lastId);
  check(inner.length === 0, `no connection shown inside the group (${inner.length})`);
  // Ctrl+click on a piece: none of its own pins (Filum's handles)
  const k = doc.objects.findIndex((o) => o.id === g!.pieceIds[0]);
  const pins = computeHandles(doc.objects[k], k, fullPlan(doc), 4).filter((h) => h.kind === "start" || h.kind === "end");
  check(pins.length === 0, `a piece selected alone shows no S and E of its own (${pins.length})`);
  const l = doc.objects.findIndex((o) => o.id === "L");
  check(computeHandles(doc.objects[l], l, fullPlan(doc), 4).filter((h) => h.kind === "start" || h.kind === "end").length === 2, "an ordinary object keeps its S and E");
  // a piece selected: its neighbours are the group's
  const nb = neighborPoints(doc, fullPlan(doc), [g!.pieceIds[0]]);
  check(nb.prev?.objId === "L" && nb.next?.objId === "R", `a piece selected: the neighbours are the group's (${nb.prev?.objId}, ${nb.next?.objId})`);
}

// ---- the user's own start and end: the group's row and pins say so
{
  const g = s().doc.nova!.splitGroups![0];
  runCommand("m.split.setEnds", { group: g.id, start: [9, 0.5], end: [2, 8] });
  const doc = s().doc;
  const g2 = doc.nova!.splitGroups![0];
  const { objectRows, marks } = seen(doc);
  const row = objectRows.find((r) => r.kind === "object" && r.row.split)!;
  check(row.kind === "object" && row.row.start && row.row.end, "S and E set: the row shows them");
  const ids = [...g2.pieceIds, ...g2.linkIds];
  const mine = marks.filter((m) => ids.includes(m.objId));
  // B189.2 (the human decision-maker): on the needle's first and last point, also when set
  const sewn = fullPlan(doc) as PlanData;
  const k = ids.map((id) => doc.objects.findIndex((o) => o.id === id)).sort((a, b) => a - b);
  const ends = k.map((x) => stitchEnds(sewn, x)).filter((x) => !!x);
  check(mine.length === 2 && near(mine.find((m) => m.kind === "start")?.p, ends[0]![0]) && near(mine.find((m) => m.kind === "end")?.p, ends[ends.length - 1]![1]) && mine.every((m) => !m.auto), `the pins on the needle's first and last point, set (${mine.map((m) => m.kind + " " + m.p).join(" ")})`);
  runCommand("m.split.setEnds", { group: g2.id, start: null, end: g2.end });
  const back = s().doc.nova!.splitGroups![0];
  check(back.start === null && !!back.end, "S back to automatic, E kept");
}

// ---- a group in a group of Filum's with other objects: under its header, still one row
{
  start([line("L", -20), { ...letterA(), group: "G" }, { ...line("R", 20), group: "G" }]);
  runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: null, end: null });
  const doc = s().doc;
  const rows = panelRows(doc);
  const headers = rows.filter((r) => r.kind === "group");
  const objs = rows.filter((r) => r.kind === "object");
  check(headers.length === 1 && headers[0].kind === "group" && headers[0].g.group === "G" && objs.length === 3, `inside a group with other objects: its header, and one row for the split shape (${rows.map((r) => r.kind).join(", ")})`);
  check(objs.some((r) => r.kind === "object" && !!r.row.split && r.depth === 1), "the split shape's row under the header");
}

// ---- a Mitred corner: one row, one S and one E
{
  const W = 4;
  const corner: DesignObject = {
    ...obj("S", { type: "satin", width: W, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"], [poly([[20, 0], [0, 0], [10, 17.32]], false)]),
    thread: "T1",
  };
  start([corner]);
  runCommand("m.corners.apply", { id: "S", style: "mitred" });
  const doc = s().doc;
  const g = doc.nova?.splitGroups?.[0];
  const { rows, marks } = seen(doc);
  check(!!g && g.pieceIds.length === 2, `Mitred: a group of two pieces (${g?.pieceIds.length})`);
  check(rows.length === 1 && rows[0].kind === "object" && !!rows[0].row.split, `Mitred: one row (${rows.length})`);
  check(marks.length === 2 && marks.filter((m) => m.kind === "start").length === 1, `Mitred: one S and one E (${marks.length} pins)`);
  check(!!branchOf(doc, g!.pieceIds[1]), "its pieces belong to the group");
}

off();
done("branching invisible to the user: one row, one S and one E");
