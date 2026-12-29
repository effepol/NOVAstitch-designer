// Module m on the canvas: the two tools come from module 0's drawing tool
// registry. Clicks, the right button, Enter, Esc and Backspace go to them; the
// preview draws square points (rail 1 blue, rail 2 orange), grey dashed rungs,
// brown cut lines and red direction lines. m.1–m.3 and m.8 through the tool,
// m.4–m.6 through «Dividi e dirigi», Assisted rules.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingCursor, drawingTool, drawingTools, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setModeSource } from "../core/mode";
import { setLanguage } from "../core/i18n";
import { isRailSatin } from "../../lib/nodeOps";
import { installSatinTools } from "./install";
import { COLORS, splitLines } from "./tools";
import { lineStatus } from "./split";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("en");
const off = installSatinTools();

const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
const click = (tool: string, p: Vec2, button: 0 | 2 = 0) => {
  toolPointer(tool, ev("down", p, button));
  toolPointer(tool, ev("up", p, button));
};
const drag = (tool: string, a: Vec2, b: Vec2, button: 0 | 2 = 0) => {
  toolPointer(tool, ev("down", a, button));
  toolPointer(tool, ev("move", b, button));
  toolPointer(tool, ev("up", b, button));
};
const toasts = () => s().toasts.map((x) => x.text);
function start(objects: DesignObject[] = []): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }, { id: "T2", name: "Blu", color: "#0000cc", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection: [], toasts: [], activeThread: null } as never);
}
/** A canvas that records what is drawn: fills (with their colour and shape), strokes (colour, dash). */
function fakeCtx() {
  const log: { op: string; color: string; dash: number }[] = [];
  let dash: number[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    arc() {},
    rect() {},
    stroke() {
      log.push({ op: "stroke", color: String(ctx.strokeStyle), dash: dash.length });
    },
    fill() {
      log.push({ op: "fill", color: String(ctx.fillStyle), dash: 0 });
    },
    fillRect() {
      log.push({ op: "square", color: String(ctx.fillStyle), dash: 0 });
    },
    strokeRect() {
      log.push({ op: "squareEdge", color: String(ctx.strokeStyle), dash: 0 });
    },
    setLineDash(d: number[]) {
      dash = d;
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}

// --- the tools are in the registry --------------------------------------------
check(!!drawingTool("m.twoRails") && !!drawingTool("m.split"), "both tools are registered drawing tools");
check(drawingTools().filter((x) => x.module === "m").length === 5 && !!drawingTool("m.pen") && drawingTool("m.directions")?.replaces === "guides", "module m adds five tools to the rail («Angoli», rev 2267; the pen, B141), «Direzioni» in the place of Filum's «Stitch direction»");
check(drawingTool("m.twoRails")?.crosshair !== false && drawingTool("m.split")?.crosshair !== false, "module c's cross will apply to both");

// --- m.1 through the tool -------------------------------------------------------
start();
s().set({ activeThread: "T2" } as never);
s().setTool("m.twoRails" as never);
activateDrawingTool("m.twoRails");
const S1: Vec2 = [10, 10];
const D1: Vec2 = [20, 12];
const S2: Vec2 = [8, 40];
const D2: Vec2 = [30, 38];
for (const p of [S1, D1, S2, D2]) click("m.twoRails", p);
check(drawingCursor("m.twoRails").last?.join() === D2.join(), "the last click is the cross's previous point (m.7 hook)");
const { ctx, log } = fakeCtx();
drawCanvasLayers(ctx, { scale: 4, ox: 0, oy: 0 }, "over");
const squares = log.filter((x) => x.op === "square");
check(squares.length === 4, `preview: four square points (${squares.length})`);
check(squares.filter((x) => x.color === COLORS.rail1).length === 2 && squares.filter((x) => x.color === COLORS.rail2).length === 2, "preview: two blue and two orange");
check(log.some((x) => x.op === "stroke" && x.color === COLORS.rung && x.dash > 0), "preview: grey dashed rungs");
check(log.some((x) => x.op === "stroke" && x.color === COLORS.rail1 && x.dash === 0) && log.some((x) => x.op === "stroke" && x.color === COLORS.rail2 && x.dash === 0), "preview: the rails, blue and orange");
check(toolKey("m.twoRails", "Enter") === true, "Enter is used by the tool");
check(doc().objects.length === 1 && isRailSatin(doc().objects[0]), "m.1: Enter makes a two-rail satin");
check(doc().objects[0]?.thread === "T2", "the satin takes the active thread");
check(s().selection.join() === doc().objects[0]?.id, "the new satin is selected");
check(drawingCursor("m.twoRails").last === null, "after Enter the drawing starts again");
s().undo();
check(doc().objects.length === 0, "m.1: one Annulla removes it");

// --- m.2 ------------------------------------------------------------------------
start();
for (const p of [S1, D1, S2, D2, [5, 60] as Vec2]) click("m.twoRails", p);
toolKey("m.twoRails", "Enter");
check(doc().objects.length === 1 && doc().objects[0].paths.every((sp) => sp.nodes.length === 2), "m.2: a satin with two pairs");
check(toasts().some((x) => x.startsWith("Odd number of clicks")), "m.2: the warning is shown");

// --- m.3 ------------------------------------------------------------------------
start();
for (const p of [S1, D1, S2]) click("m.twoRails", p);
check(toolKey("m.twoRails", "Escape") === true, "m.3: Esc during the drawing is used by the tool");
check(doc().objects.length === 0 && drawingCursor("m.twoRails").last === null, "m.3: no object, the drawing is gone");
check(toolKey("m.twoRails", "Escape") === false, "Esc with nothing drawn goes back to Filum (Selection)");
// Backspace takes back the last point
for (const p of [S1, D1, S2]) click("m.twoRails", p);
check(toolKey("m.twoRails", "Backspace") === true && drawingCursor("m.twoRails").last?.join() === D1.join(), "Backspace takes back the last point");
toolKey("m.twoRails", "Escape");
// leaving the tool drops the half-drawn satin
click("m.twoRails", S1);
activateDrawingTool("select");
activateDrawingTool("m.twoRails");
check(drawingCursor("m.twoRails").last === null, "leaving the tool drops what was half drawn");

// --- m.8 ------------------------------------------------------------------------
start();
click("m.twoRails", S1);
click("m.twoRails", D1);
click("m.twoRails", S2, 2);
click("m.twoRails", D2, 2);
click("m.twoRails", [12, 70]);
click("m.twoRails", [26, 72]);
toolKey("m.twoRails", "Enter");
const o8 = doc().objects[0];
check(!!o8 && o8.paths.every((sp) => sp.nodes.map((n) => !!(n.i && n.o)).join() === "false,true,false"), "m.8: right click on S2 and D2 curves the rails there, straight elsewhere");

// --- Assisted: the two-rail tool is Studio's ---------------------------------------
start();
setModeSource(() => "assisted");
s().setTool("m.twoRails" as never);
activateDrawingTool("select");
activateDrawingTool("m.twoRails");
check(s().tool === "select" && toasts().some((x) => x.includes("Studio")), "in Assisted the two-rail tool is not available (back to Selection, a note)");
setModeSource(null);

// --- «Dividi e dirigi» ------------------------------------------------------------
const ring = (pts: Vec2[]) => ({ closed: true, nodes: pts.map((p) => ({ p })) });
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
start([A]);
activateDrawingTool("select");
s().setTool("m.split" as never);
activateDrawingTool("m.split");
click("m.split", [6, 6]);
check(toasts().some((x) => x.startsWith("Select a filled shape")), "with nothing selected the tool asks for a shape");
s().set({ toasts: [] } as never);
s().select(["A"]);
// left drag = cut (brown), right drag = direction (red); the ends go onto the outline, so the lines run edge to edge
// (rails rule of 02/12: the crossbar cut off along the legs' flanks)
drag("m.split", [2.1, 7], [9.9, 7]);
drag("m.split", [3.9, 3], [4.5, 5]);
drag("m.split", [8.1, 3], [7.5, 5]);
drag("m.split", [6, 11], [6, 14], 2);
drag("m.split", [1.8, 6], [4.8, 6], 2);
drag("m.split", [10.2, 6], [7.2, 6], 2);
drag("m.split", [6, 3], [6, 5], 2);
click("m.split", [20, 20]); // a click without dragging adds no line
const c2 = fakeCtx();
drawCanvasLayers(c2.ctx, { scale: 4, ox: 0, oy: 0 }, "over");
check(c2.log.filter((x) => x.op === "stroke" && x.color === COLORS.cut).length === 3, "three brown cut lines in the preview");
check(c2.log.filter((x) => x.op === "stroke" && x.color === COLORS.direction).length === 4, "four red direction lines in the preview");
check(toolKey("m.split", "Enter") === true, "Enter applies");
check(doc().objects.filter((o) => o.stitch.type === "satin").length === 4 && doc().objects.every((o) => o.stitch.type !== "satin" || isRailSatin(o)), "m.4 through the tool: four satins");
check(toasts().length === 0, "every part had its line: no warning");
s().undo();
check(doc().objects.length === 1 && doc().objects[0].id === "A", "m.5: one Annulla brings back the A");

// a piece that is no column (the A with its counter, a direction line only): red, with the
// cut offered; Enter does nothing but say so (rails rule of 02/12)
s().set({ toasts: [] } as never);
s().select(["A"]);
drag("m.split", [6, 11], [6, 14], 2);
const c4 = fakeCtx();
drawCanvasLayers(c4.ctx, { scale: 4, ox: 0, oy: 0 }, "over");
check(c4.log.some((x) => x.op === "fill" && x.color === COLORS.blocked), "a piece that is no column is red in the preview");
// B126 (rev 2886): yellow, dashed, over a dark edge
check(c4.log.some((x) => x.op === "stroke" && x.color === COLORS.offer && x.dash > 0) && c4.log.some((x) => x.op === "stroke" && x.color === COLORS.offerEdge), "…with the cut that would make it columns, yellow and dashed over a dark edge");
check(toolKey("m.split", "Enter") === true && doc().objects.length === 1 && doc().objects[0].id === "A", "Enter on it changes nothing");
check(toasts().some((x) => x.startsWith("A piece is not a column")), "…and says why");
toolKey("m.split", "Escape");

// m.6: one part without a line → warning in Studio
s().set({ toasts: [] } as never);
s().select(["A"]);
drag("m.split", [2.1, 7], [9.9, 7]);
drag("m.split", [3.9, 3], [4.5, 5]);
drag("m.split", [8.1, 3], [7.5, 5]);
drag("m.split", [6, 11], [6, 14], 2);
toolKey("m.split", "Enter");
check(doc().objects.filter((o) => o.stitch.type === "satin").length === 4 && toasts().some((x) => x.startsWith("One or more parts have no direction line")), "m.6: a part without a line, warning in Studio");
s().undo();

// Esc drops the lines, Backspace the last one
s().select(["A"]);
drag("m.split", [2.1, 7], [9.9, 7]);
drag("m.split", [6, 3], [6, 5]);
check(toolKey("m.split", "Backspace") === true, "Backspace takes back the last line");
check(toolKey("m.split", "Escape") === true && toolKey("m.split", "Escape") === false, "Esc drops the lines, then goes back to Filum");
check(toolKey("m.split", "Enter") === false, "Enter with no lines is not used");
check(doc().objects.length === 1 && doc().objects[0].id === "A", "Esc, then Enter: nothing changed");

// Assisted: only cuts, the direction is automatic, no warning
setModeSource(() => "assisted");
s().set({ toasts: [] } as never);
s().select(["A"]);
drag("m.split", [2.1, 7], [9.9, 7]);
drag("m.split", [3.9, 3], [4.5, 5]);
drag("m.split", [8.1, 3], [7.5, 5]);
drag("m.split", [6, 11], [6, 14], 2); // the right button draws no red line in Assisted
const c3 = fakeCtx();
drawCanvasLayers(c3.ctx, { scale: 4, ox: 0, oy: 0 }, "over");
check(!c3.log.some((x) => x.color === COLORS.direction), "Assisted: no red lines");
toolKey("m.split", "Enter");
check(doc().objects.filter((o) => o.stitch.type === "satin").length === 4 && !toasts().some((x) => x.startsWith("One or more parts have no direction line")), "Assisted: the parts get the automatic direction, without the Studio warning");
setModeSource(null);

// --- direction lines touching a cut on one side (decision of 05/12) ------------------
// A rectangle 20×10 cut in two at x = 10: a direction line released on the cut stops
// there, as a cut's end does (a T), it counts, and it slides when the cut is dragged.
const R: DesignObject = { ...A, id: "R", name: "R", paths: [ring([[0, 0], [20, 0], [20, 10], [0, 10]])] };
start([R]);
activateDrawingTool("select");
activateDrawingTool("m.split");
s().select(["R"]);
const near = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
const dirs = () => splitLines().filter((l) => l.kind === "direction").map((l) => l.line);
const status = () => lineStatus(R, { cuts: splitLines().filter((l) => l.kind === "cut").map((l) => l.line), directions: dirs() });
drag("m.split", [10, 0.1], [10, 9.9]); // the cut
drag("m.split", [0.1, 5], [9.8, 5], 2); // released just before the cut
check(near(dirs()[0][1], [10, 5]), `a: a direction released on a cut stops on the cut (${dirs()[0][1].join()})`);
drag("m.split", [10.1, 3], [19.9, 3], 2); // started on the cut
check(near(dirs()[1][0], [10, 3]), `a: a direction started on a cut starts on the cut (${dirs()[1][0].join()})`);
check(status().directions[0] && status().directions[1], "b: a direction ending on a cut counts (not grey)");
const c5 = fakeCtx();
drawCanvasLayers(c5.ctx, { scale: 4, ox: 0, oy: 0 }, "over");
check(c5.log.filter((x) => x.op === "stroke" && x.color === COLORS.direction).length === 2, "b: both are drawn red");
drag("m.split", [15, 0.1], [15, 9.9], 2); // from edge to edge, far from the cut
check(near(dirs()[2][0], [15, 0]) && near(dirs()[2][1], [15, 10]), "c: a direction from edge to edge goes onto the outline as before");
click("m.split", [10, 6]); // NOVAstitch (module m, B57): an end moves only when its line is chosen first: a click on it
drag("m.split", [10, 0], [12, 0]); // the cut's top end dragged
const cut = splitLines().find((l) => l.kind === "cut")!.line;
check(near(cut[0], [12, 0]), "d: the cut's end is dragged");
check(near(dirs()[0][1], [11, 5]) && near(dirs()[1][0], [11.4, 3]), `d: the directions ending on the cut slide with it (${dirs()[0][1].join()} / ${dirs()[1][0].join()})`);
check(near(dirs()[2][0], [15, 0]), "d: a direction not on the cut stays where it is");
drag("m.split", [11, 5], [10.6, 5]); // a direction's own end dragged along: it stays on the cut
check(nearSeg(dirs()[0][1]), `a: a direction's end dragged near the cut stays on it (${dirs()[0][1].join()})`);
drag("m.split", [2, 0.1], [18, 9.9], 2); // across the cut
check(!status().directions[3], "e: a direction that really crosses a cut is still not counted (grey)");
toolKey("m.split", "Escape");
function nearSeg(q: Vec2): boolean {
  const c = splitLines().find((l) => l.kind === "cut")!.line;
  const ex = [c[1][0] - c[0][0], c[1][1] - c[0][1]];
  const u = ((q[0] - c[0][0]) * ex[0] + (q[1] - c[0][1]) * ex[1]) / (ex[0] * ex[0] + ex[1] * ex[1]);
  return u >= 0 && u <= 1 && Math.hypot(c[0][0] + ex[0] * u - q[0], c[0][1] + ex[1] * u - q[1]) < 1e-6;
}

activateDrawingTool("select");
off();
check(!drawingTool("m.twoRails") && !drawingTool("m.split"), "uninstalling removes the tools");
done("module m on the canvas");
