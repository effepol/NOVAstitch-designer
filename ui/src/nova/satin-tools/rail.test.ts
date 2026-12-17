// Module m — test m.19 (contract, «Interfaccia, note del 01/12»): the two tools
// sit in Filum's rail right after the direction guides (two-rail satin, then
// «Dividi e dirigi»), and give the canvas label of the moment, like Filum's pen
// and satin hints: what the left click, the right click and Enter do.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawingTool, drawingToolHint, railTools, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setModeSource } from "../core/mode";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";

const s = () => useStore.getState();
const off = installSatinTools();
setLanguage("en");

// the place in the rail
check(drawingTool("m.twoRails")?.after === "guides" && drawingTool("m.split")?.after === "guides", "m.19: both tools go after the direction guides");
check((railTools().after.get("guides") ?? []).map((t) => t.id).join() === "m.twoRails,m.split,m.directions,m.corners", "m.19: after the satin: two-rail satin, «Dividi e dirigi», «Direzioni» (in the place of the direction guides; 06/12), then «Angoli» (rev 2267)");
check(!railTools().end.some((t) => t.module === "m"), "m.19: none left at the end of the rail");

// the label of the moment
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
const square: DesignObject = {
  id: "Q",
  name: "Q",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [{ closed: true, nodes: ([[0, 0], [20, 0], [20, 20], [0, 20]] as Vec2[]).map((p) => ({ p })) }],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [square] } as StitchDocument);
s().select([]);
activateDrawingTool("m.twoRails");
const h0 = drawingToolHint("m.twoRails") ?? "";
check(h0.startsWith("Two-rail satin") && /left click/i.test(h0) && /right click/i.test(h0) && /rail 1/.test(h0), `m.19: two-rail satin, before the first click: left and right click, rail 1 (${h0})`);
toolPointer("m.twoRails", ev("down", [1, 1]));
const h1 = drawingToolHint("m.twoRails") ?? "";
check(/rail 2/.test(h1) && /Esc/.test(h1), `m.19: then the point of rail 2, Esc to cancel (${h1})`);
for (const p of [[10, 1], [1, 10], [10, 10]] as Vec2[]) toolPointer("m.twoRails", ev("down", p));
const h2 = drawingToolHint("m.twoRails") ?? "";
check(/Enter/.test(h2) && /rail 1/.test(h2), `m.19: with two pairs, Enter makes the satin (${h2})`);
toolKey("m.twoRails", "Escape");

activateDrawingTool("m.split");
const n0 = drawingToolHint("m.split") ?? "";
check(n0.startsWith("Split and direct") && /select/i.test(n0), `m.19: «Dividi e dirigi» with nothing selected: select a shape (${n0})`);
s().select(["Q"]);
const n1 = drawingToolHint("m.split") ?? "";
check(/left/i.test(n1) && /right/i.test(n1) && /Enter/.test(n1), `m.19: on a shape: left drag cuts, right drag directs, Enter applies (${n1})`);
setModeSource(() => "assisted");
const n2 = drawingToolHint("m.split") ?? "";
check(!/right/i.test(n2) && /Enter/.test(n2), `m.19: in Assisted, no direction lines (${n2})`);
setModeSource(null);
toolPointer("m.split", ev("down", [0, 10]));
toolPointer("m.split", ev("move", [20, 10]));
toolPointer("m.split", ev("up", [20, 10]));
toolKey("m.split", "Enter");
toolPointer("m.split", ev("move", [30, 30]));
const n3 = drawingToolHint("m.split") ?? "";
check(/start/i.test(n3) && /Backspace/.test(n3), `m.19: on a group: lines, start and end to drag, Backspace (${n3})`);

activateDrawingTool("select");
off();
done("module m — rail and label");
