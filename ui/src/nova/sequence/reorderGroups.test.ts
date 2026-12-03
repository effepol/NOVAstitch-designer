// Module b — a «Dividi e dirigi» group moved in the Sequence (contract, «m parte 3 — gruppi con
// S/E automatici quando cambiano i vicini», point 2, 03/12): b.reorder has module m make again
// the groups with automatic S/E whose neighbours changed (refreshAutoEnds), in the same undo step;
// a group with the user's own S/E stays as it is. And the «k» of module m's fixtures is one row
// with one S and one E (branching invisible to the user).

import { check, done } from "../core/testkit";
import { planOf, useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { K_CUTS, K_OUT, shape } from "../satin-tools/fixtures";
import { registerSequenceCommands } from "./commands";
import { panelRows } from "./rows";
import { startEndMarks } from "./overlay";
import { branches } from "./branch";
import { fullPlan } from "./dst";
import "../satin-tools/texts";

const s = () => useStore.getState();
const offM = registerSatinToolCommands();
const offB = registerSequenceCommands();
const dot = (id: string, x: number): DesignObject =>
  shape(id, [
    [
      [x, 0.8],
      [x + 0.4, 0.8],
      [x + 0.4, 1.2],
      [x, 1.2],
    ],
  ]);
const group = () => s().doc.nova!.splitGroups![0];
const branch = () => branches(s().doc)[0];
/** The group's S and E on the plan (one each). */
const ends = (doc: StitchDocument = s().doc) => {
  const b = branches(doc)[0];
  const marks = startEndMarks(doc, fullPlan(doc)).filter((m) => b.ids.includes(m.objId));
  return { s: marks.find((m) => m.kind === "start")?.p, e: marks.find((m) => m.kind === "end")?.p, n: marks.length };
};
const far = (a: Vec2 | undefined, b: Vec2 | undefined, d: number) => !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) > d;

/** L on the left, the «k», R on the right; the «k» split with module m's cuts, S/E automatic. */
function fresh(): void {
  s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [dot("L", -6), shape("k", [K_OUT]), dot("R", 16)] });
  runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
  planOf.set(s().doc, fullPlan(s().doc));
}

// the «k» of the fixtures: one row, one S and one E
fresh();
{
  const rows = panelRows(s().doc).filter((r) => r.kind === "object" && r.row.split);
  check(rows.length === 1 && panelRows(s().doc).length === 3, `the «k» split: one row in the Sequence (${rows.length} of ${panelRows(s().doc).length})`);
  const g = group();
  check(g.pieceIds.length >= 3, `…made of ${g.pieceIds.length} pieces and ${g.linkIds.length} links`);
  const e = ends();
  check(e.n === 2 && !!e.s && !!e.e, `…with one S and one E (${e.n} pins)`);
}

// automatic S/E: the group moved after R (its neighbour before is now R, on the right) is made again
fresh();
{
  const before = s().doc;
  const was = ends();
  const g0 = group();
  const past = s().past.length;
  runCommand("b.reorder", { ids: branch().ids, toIndex: 2 });
  const g = group();
  check(s().doc.objects[1].id === "R", "the group moved after R in the Sequence");
  check(g.id === g0.id && g.start === null && g.end === null, "the same group, S/E still automatic");
  check(g.pieceIds.every((id) => !g0.pieceIds.includes(id)) && g.linkIds.every((id) => !g0.linkIds.includes(id)), "made again: new pieces and new links");
  const now = ends();
  check(far(was.s, now.s, 3), `its S follows the new neighbour before it (from ${was.s?.map((v) => v.toFixed(1))} to ${now.s?.map((v) => v.toFixed(1))})`);
  check(now.n === 2, "still one S and one E");
  check(s().past.length === past + 1, `one undo step (${s().past.length - past})`);
  s().undo();
  check(s().doc === before, "one Undo: back to before the move, group and all");
}

// the user's own S/E: the group moved stays as it is
fresh();
{
  runCommand("m.split.setEnds", { group: group().id, start: [1, 2], end: [1, 12] });
  const g0 = group();
  runCommand("b.reorder", { ids: branch().ids, toIndex: 2 });
  const g = group();
  check(s().doc.objects[1].id === "R", "the group with the user's S/E moved after R");
  check(g.pieceIds.join() === g0.pieceIds.join() && g.linkIds.join() === g0.linkIds.join(), "its pieces and links are not made again");
  check(JSON.stringify([g.start, g.end]) === JSON.stringify([g0.start, g0.end]), "its S and E stay where the user put them");
}

offB();
offM();
done("a «Dividi e dirigi» group moved in the Sequence");
