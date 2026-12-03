// Module b — branching invisible to the user (contract, 03/12): a «Dividi e dirigi» group
// selected on the design shows only its S and E, and they are dragged inside the shape or onto
// its edge, holes included (part 4's rule); the release is one command (m.split.setEnds), one undo;
// a double click on one puts it back to automatic.

import { check, done } from "../core/testkit";
import { planOf, useStore, emptyDoc } from "../../store";
import type { DesignObject, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { letterA, A_CUTS } from "../satin-tools/fixtures";
import { clickGroupEnd, dragGroupEnd, groupPins, selectedBranch } from "./groupEnds";
import { branches } from "./branch";
import { fullPlan } from "./dst";
import { obj, poly } from "./corpus";
import "../satin-tools/texts";

const s = () => useStore.getState();
const off = registerSatinToolCommands();
const near = (a: Vec2 | null | undefined, b: Vec2, tol = 1e-3) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
const line = (id: string, x: number): DesignObject => ({ ...obj(id, defaultStitch("running"), [poly([[x, -10], [x + 10, -10]], false)]), thread: "T1" });
const SCALE = 20; // px per mm

function fresh(): void {
  s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [line("L", -20), letterA(), line("R", 20)] });
  runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: null, end: null });
  const b = branches(s().doc)[0];
  s().select(b.ids);
  planOf.set(s().doc, fullPlan(s().doc));
}
const group = () => s().doc.nova!.splitGroups![0];
const pins = () => {
  const b = selectedBranch(s().doc, s().selection)!;
  return groupPins(s().doc, planOf.get(s().doc) ?? null, b);
};
/** Drags a pin from where it is to `to` (start, a move, the release). */
function drag(which: "start" | "end", to: Vec2): boolean {
  const from = pins().find((m) => m.kind === which)!.p;
  if (!dragGroupEnd({ kind: "start", p: from, info: { scale: SCALE } })) return false;
  dragGroupEnd({ kind: "move", p: to, info: { scale: SCALE } });
  dragGroupEnd({ kind: "end", p: to, info: { scale: SCALE } });
  planOf.set(s().doc, fullPlan(s().doc));
  return true;
}

// the group selected: its two pins only
fresh();
check(!!selectedBranch(s().doc, s().selection) && pins().length === 2, `the group selected: its S and E (${pins().length} pins)`);
check(selectedBranch(s().doc, ["L", ...s().selection]) === null, "the group with another object: no group handles");
check(!dragGroupEnd({ kind: "start", p: [50, 50], info: { scale: SCALE } }), "a press away from the pins is Filum's");

// S dragged inside the shape: it stays there; one undo step; the group stays selected
{
  const past = s().past.length;
  check(drag("start", [9, 4]), "S taken by the drag");
  check(near(group().start, [9, 4]) && group().end === null, `S inside the stem stays where dropped, E stays automatic (${group().start}, ${group().end})`);
  check(s().past.length === past + 1, `one undo step (${s().past.length - past})`);
  const g = group();
  check(s().selection.length === g.pieceIds.length + g.linkIds.length && s().selection.every((id) => g.pieceIds.includes(id) || g.linkIds.includes(id)), "the group made again stays selected");
  s().undo();
  check(group().start === null, "undo: S back to automatic");
}

// E dragged outside the shape: onto the nearest point of its edge
fresh();
{
  check(drag("end", [12, 4]), "E taken by the drag");
  check(near(group().end, [10, 4]), `E dragged out beside the stem goes onto its edge (${group().end})`);
  check(group().start === null, "S stays automatic");
}

// dropped in the hole (the counter of the «a»): onto the hole's edge
fresh();
{
  drag("start", [6, 3.5]);
  const p = group().start;
  const r = p ? Math.hypot(p[0] - 6, p[1] - 3.5) : 0;
  check(!!p && Math.abs(r - 1.8) < 0.05, `S dropped in the counter goes onto the counter's edge (${r.toFixed(2)} mm from its centre)`);
}

// a double click on a pin: back to automatic, one undo step; a single click changes nothing
fresh();
{
  drag("start", [9, 4]);
  const at = () => pins().find((m) => m.kind === "start")!.p;
  const past = s().past.length;
  clickGroupEnd(at(), SCALE, 1000);
  check(near(group().start, [9, 4]) && s().past.length === past, "one click on S: nothing changes");
  clickGroupEnd(at(), SCALE, 3000);
  check(near(group().start, [9, 4]), "two clicks far apart in time are not a double click");
  clickGroupEnd(at(), SCALE, 3300);
  check(group().start === null && s().past.length === past + 1, `a double click on S: automatic again, one undo step (${group().start})`);
  const g = group();
  check(s().selection.length === g.pieceIds.length + g.linkIds.length, "the group made again stays selected");
  s().undo();
  check(near(group().start, [9, 4]), "undo: S back where it was dropped");
  clickGroupEnd([50, 50], SCALE, 5000);
  clickGroupEnd([50, 50], SCALE, 5100);
  check(near(group().start, [9, 4]), "a double click away from the pins does nothing");
}

off();
done("branching invisible to the user: the group's S and E, dragged");
