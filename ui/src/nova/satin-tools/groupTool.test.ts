// Module m, part 2 — the «Dividi e dirigi» tool on a group (m.13 and m.15 on
// the canvas): selected, the group shows its lines again; dragging an end of
// one makes the pieces again in one undo step; dragging the start changes
// only the order; Backspace takes a line away; a group changed by hand is
// unlinked when the tool meets it, with a note.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, SubPath, Vec2 } from "../../types";
import { activateDrawingTool, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { splitLines } from "./tools";
import { groupPlan } from "./group";
import { snapToOutline } from "./split";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("en");
const off = installSatinTools();

const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const A: DesignObject = {
  id: "A",
  name: "A",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [
    ring([
      [0, 0],
      [3, 0],
      [3.9, 3],
      [8.1, 3],
      [9, 0],
      [12, 0],
      [7.5, 15],
      [4.5, 15],
    ]),
    ring([
      [4.5, 5],
      [6, 10],
      [7.5, 5],
    ]),
  ],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
const drag = (a: Vec2, b: Vec2, button: 0 | 2 = 0) => {
  toolPointer("m.split", ev("down", a, button));
  toolPointer("m.split", ev("move", b, button));
  toolPointer("m.split", ev("up", b, button));
};
const groups = (): SplitGroup[] => doc().nova?.splitGroups ?? [];
const satins = () => doc().objects.filter((o) => o.stitch.type === "satin");
const toasts = () => s().toasts.map((x) => x.text);

const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A] };
s().setDoc(d);
s().set({ toasts: [] } as never);
s().select(["A"]);
s().setTool("m.split" as never);
activateDrawingTool("select");
activateDrawingTool("m.split");
// the crossbar cut off along the legs' flanks, then the apex off the legs (rails rule of 02/12)
drag([3.9, 3], [4.5, 5]);
drag([8.1, 3], [7.5, 5]);
drag([2.1, 7], [9.9, 7]);
toolKey("m.split", "Enter");
check(groups().length === 1 && satins().length === 4, "the split makes a group of four satins");
check(s().selection.length > 0 && s().selection.every((id) => doc().objects.some((o) => o.id === id && o.group === groups()[0].id)), "…which is selected");

// selected, the group shows its lines again
toolPointer("m.split", ev("move", [20, 20]));
check(splitLines().length === 3 && splitLines().every((l) => l.kind === "cut"), "selected with the tool, the group shows its three cuts");

// m.13 on the canvas: dragging an end of a cut makes the pieces again, one undo step
const past = s().past.length;
const before = JSON.stringify(satins().map((o) => o.paths));
const across = splitLines().find((l) => Math.abs(l.line[0][1] - 7) < 0.01 && Math.abs(l.line[1][1] - 7) < 0.01)!;
const end1 = across.line[1][0] > across.line[0][0] ? across.line[1] : across.line[0];
{
  // NOVAstitch (module m, B57): an end moves only when its line is chosen first: a click on it
  const mid: Vec2 = [(across.line[0][0] + across.line[1][0]) / 2, (across.line[0][1] + across.line[1][1]) / 2];
  toolPointer("m.split", ev("down", mid));
  toolPointer("m.split", ev("up", mid));
}
drag(end1, [11, 6]);
check(s().past.length === past + 1, "m.13: dragging an end is one undo step");
check(JSON.stringify(satins().map((o) => o.paths)) !== before && groups()[0].cuts.some((c) => c.some((q) => q[1] < 6.5 && q[0] > 9)), "m.13: the cut moved, the pieces made again");
check(groups().length === 1 && s().selection.every((id) => doc().objects.some((o) => o.id === id && o.group === groups()[0].id)), "…the group stays selected, still editable");

// m.15 on the canvas: dragging the start changes only order and ways
const pieces = JSON.stringify(satins().map((o) => JSON.stringify(o.paths)).sort());
// the green handle: where the group starts (the program's point until the user moves it)
const startAt = groupPlan(doc(), groups()[0], { offers: false })!.ends!.start;
drag(startAt, [6, 14.5]);
const g = groups()[0];
check(!!g.start && Math.hypot(g.start[0] - 6, g.start[1] - 14.5) < 1e-9, "m.15: the start dragged to the top is the group's start");
check(JSON.stringify(satins().map((o) => JSON.stringify(o.paths)).sort()) === pieces, "m.15: the pieces are the same, cuts untouched");

// the start goes anywhere in the shape or on its edge, counters included (contract, «m parte 3 —
// risposte alle domande del modulo b», 03/12, as every object's pins)
const LEG: Vec2 = [1.6, 1];
drag([6, 14.5], LEG);
check(!!groups()[0].start && Math.hypot(groups()[0].start![0] - LEG[0], groups()[0].start![1] - LEG[1]) < 1e-9, `the start dragged inside a column stays there (${JSON.stringify(groups()[0].start)})`);
drag(LEG, [-3, 1]);
const out = groups()[0].start!;
const edge = snapToOutline(groups()[0].source, [-3, 1]);
check(Math.hypot(out[0] - edge[0], out[1] - edge[1]) < 1e-6, `dropped outside the shape, it goes to the nearest point of its edge (${JSON.stringify(out)})`);
drag(out, [6, 6.5]);
const inHole = groups()[0].start!;
const holeEdge = snapToOutline(groups()[0].source, [6, 6.5]);
check(Math.hypot(inHole[0] - holeEdge[0], inHole[1] - holeEdge[1]) < 1e-6 && Math.hypot(inHole[0] - 6, inHole[1] - 6.5) > 0.1, `dropped in the counter, it goes to the counter's edge (${JSON.stringify(inHole)})`);

// Backspace takes the last line away, made again at once
toolKey("m.split", "Backspace");
check(groups()[0].cuts.length === 2 && satins().length === 2, "Backspace takes a cut away: two satins");

// a piece deleted by hand: the tool unlinks the group, with a note
s().setDoc({ ...doc(), objects: doc().objects.filter((o) => o.id !== groups()[0].pieceIds[0]) });
s().select([satins()[0].id]);
s().set({ toasts: [] } as never);
activateDrawingTool("select");
activateDrawingTool("m.split");
check(groups().length === 0 && toasts().some((x) => x.includes("plain satins")), "a group changed by hand is unlinked when the tool meets it, with a note");
check(splitLines().length === 0, "…and shows no lines");

activateDrawingTool("select");
off();
done("module m — the tool on a group");
