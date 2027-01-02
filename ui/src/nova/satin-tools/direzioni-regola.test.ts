// Module m, «Direzioni» and the short lines (B58, decision of the human decision-maker, rev 2499).
//
// dr.1 «Direzioni» on a «Dividi e dirigi» group: dragging draws a new direction, even from another's end; an end moves
//      only when its direction is chosen first with a click; the line just drawn is not chosen
// dr.2 «Direzioni» on a plain satin: the same for the guides. A click on a guide chooses it; a drag from a guide not
//      chosen draws a new guide; the chosen guide's end turns it, its middle moves it, as before; Shift (15°) and
//      Alt-click (deletes) as before; a click elsewhere on the column puts a guide there, as before
// dr.3 a line that is not made because it is too short (its two ends go to the same point): the notice in the line at
//      the bottom of the window (the tool's hint), «direzione troppo corta» or «taglio troppo corto», no pop-up over
//      it; gone at the next press; a click without a drag: no notice
// dr.5 the guide chosen on a satin is seen as the line chosen in «Dividi e dirigi»: a white line under it, wider
// dr.4 the hints of «Direzioni» say how an end is moved (it, en)
import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, SubPath, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingToolHint, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { defaultSatin } from "../../lib/geometry";
import { guidesOf, type Guide } from "../../lib/satinGuides";
import { installSatinTools } from "./install";
import { COLORS, selectedGuide, selectedLine, splitLines } from "./tools";
import itTexts from "./it.json";
import enTexts from "./en.json";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("it");
const off = installSatinTools();
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, o: Partial<ToolPointerEvent> = {}): ToolPointerEvent => ({ kind, p, button: 0, shift: false, alt: false, ctrl: false, scale: 10, ...o });
const drag = (tool: string, a: Vec2, b: Vec2, o: Partial<ToolPointerEvent> = {}) => {
  toolPointer(tool, ev("down", a, o));
  toolPointer(tool, ev("move", b, o));
  toolPointer(tool, ev("up", b, o));
};
const click = (tool: string, p: Vec2, o: Partial<ToolPointerEvent> = {}) => {
  toolPointer(tool, ev("down", p, o));
  toolPointer(tool, ev("up", p, o));
};
const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const fillOf = (id: string, pts: Vec2[]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths: [ring(pts)], stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"], trimAfter: false, stopAfter: false });
const R = fillOf("R", [[0, 0], [30, 0], [30, 10], [0, 10]]);
const S: DesignObject = { ...fillOf("S", []), paths: [{ closed: false, nodes: [{ p: [0, 30] }, { p: [30, 30] }] }], stitch: { type: "satin", ...defaultSatin(), width: 4 } as DesignObject["stitch"] };
function start(objects: DesignObject[]): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection: [], toasts: [] } as never);
}
const groups = (): SplitGroup[] => doc().nova?.splitGroups ?? [];
const toasts = () => s().toasts.map((x) => x.text);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const near = (a: Vec2, b: Vec2, tol = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
const dirs = () => splitLines().filter((l) => l.kind === "direction").map((l) => l.line);

// --- dr.1 on a group ---------------------------------------------------------------------------------------------------
start([R, S]);
s().select(["R"]);
s().setTool("m.split" as never);
activateDrawingTool("m.split");
drag("m.split", [10, -1], [10, 11]);
drag("m.split", [20, -1], [20, 11]);
for (const x of [5, 15, 25]) drag("m.split", [x, 0.1], [x, 9.9], { button: 2 });
toolKey("m.split", "Enter");
check(groups().length === 1, "dr.1 the group is made");
s().select([groups()[0].pieceIds[0]]);
activateDrawingTool("select");
s().setTool("m.directions" as never);
activateDrawingTool("m.directions");
const before = JSON.stringify(dirs());
drag("m.directions", [25, 0.05], [28, 9.9]); // from direction x=25's end, nothing chosen
check(dirs().length === 4 && same(dirs().slice(0, 3), JSON.parse(before)), `dr.1 «Direzioni» on a group: a drag from a direction's end draws a new one, the other stays (${dirs().length})`);
check(selectedLine() === null, "dr.1 …and the new one is not chosen");
const five = splitLines().findIndex((l) => l.kind === "direction" && near(l.line[0], [5, 0]));
click("m.directions", [5, 5]);
check(selectedLine() === five, `dr.1 a click on a direction chooses it (${selectedLine()})`);
drag("m.directions", [5, 0], [6, 0]);
check(near(splitLines()[five].line[0], [6, 0]) && dirs().length === 4, `dr.1 …then its end is dragged (${JSON.stringify(splitLines()[five]?.line)})`);

// --- dr.2 on a plain satin ---------------------------------------------------------------------------------------------
start([S]);
s().select(["S"]);
activateDrawingTool("select");
s().setTool("m.directions" as never);
activateDrawingTool("m.directions");
const sat = () => doc().objects.find((o) => o.id === "S")!;
drag("m.directions", [10, 27], [10, 33]);
check(guidesOf(sat()).length === 1 && selectedGuide() === null, `dr.2 a guide drawn; it is not chosen (${JSON.stringify(selectedGuide())})`);
const g0: Guide = guidesOf(sat())[0];
drag("m.directions", g0[1], [13, 28]); // from its end, not chosen: a new guide across
check(guidesOf(sat()).length === 2 && same(guidesOf(sat())[0], g0), `dr.2 a drag from a guide's end, not chosen: a new guide, the other stays (${guidesOf(sat()).length})`);
drag("m.directions", [10, 29.6], [11, 33]); // from its middle, not chosen: a new guide across
check(guidesOf(sat()).length === 3 && same(guidesOf(sat())[0], g0), `dr.2 a drag from a guide's middle, not chosen: a new guide, the other stays (${guidesOf(sat()).length})`);
const n2 = guidesOf(sat()).length;
click("m.directions", [10, 30], { scale: 40 }); // on guide 0 only (the others start at its ends, 0.5 mm away here)
check(same(selectedGuide(), { id: "S", index: 0 }) && guidesOf(sat()).length === n2, `dr.2 a click on a guide chooses it, no new guide (${JSON.stringify(selectedGuide())})`);
// guide 1 begins where guide 0 ends: the chosen one, 0, is the one taken (B57 point 2)
drag("m.directions", g0[1], [g0[1][0] + 2, g0[1][1] + 1]);
check(guidesOf(sat()).length === n2 && near(guidesOf(sat())[0][1], [g0[1][0] + 2, g0[1][1]]), "dr.2 the chosen guide's end turns it, on the edge, as before");
const m0 = guidesOf(sat())[0];
const mid: Vec2 = [(m0[0][0] + m0[1][0]) / 2, (m0[0][1] + m0[1][1]) / 2];
drag("m.directions", mid, [mid[0] + 1, mid[1]]);
check(guidesOf(sat()).length === n2 && near(guidesOf(sat())[0][0], [m0[0][0] + 1, m0[0][1]]), "dr.2 the chosen guide's middle moves it, as before");
{
  // dr.5
  const log: { color: string; width: number }[] = [];
  const ctx = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1, font: "",
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fillText() {}, strokeRect() {}, setLineDash() {}, fill() {}, fillRect() {},
    stroke() { log.push({ color: String(ctx.strokeStyle), width: ctx.lineWidth }); },
  };
  drawCanvasLayers(ctx as unknown as CanvasRenderingContext2D, { scale: 10, ox: 0, oy: 0 }, "over");
  const halo = log.filter((x) => x.color === COLORS.selected && x.width > 2.5 / 10);
  check(selectedGuide() !== null && halo.length === 1, `dr.5 the chosen guide: a white line under it, wider (${halo.length})`);
}
click("m.directions", [25, 30]);
check(guidesOf(sat()).length === n2 + 1, "dr.2 a click elsewhere on the column puts a guide there, as before");
click("m.directions", guidesOf(sat())[n2][0], { alt: true });
check(guidesOf(sat()).length === n2, "dr.2 Alt-click deletes a guide, chosen or not, as before");

// --- dr.3 the short lines ----------------------------------------------------------------------------------------------
// a narrow neck: two rectangles 10 wide joined by a strip 0.4 mm high; at 100 px/mm a direction drawn 0.14 mm across
// the strip's lower half (14 px of pointer) has both its ends nearest the same point of the lower edge (0.01 mm apart)
const N = fillOf("N", [[0, 0], [10, 0], [10, 4.8], [20, 4.8], [20, 0], [30, 0], [30, 10], [20, 10], [20, 5.2], [10, 5.2], [10, 10], [0, 10]]);
start([N]);
s().select(["N"]);
activateDrawingTool("select");
s().setTool("m.split" as never);
activateDrawingTool("m.split");
s().set({ toasts: [] } as never);
drag("m.split", [15, 4.85], [15.01, 4.99], { button: 2, scale: 100 });
const hint = () => drawingToolHint("m.split") ?? "";
// (the notice alone: the line is cut at both sides when longer than the canvas, the notice first would go out of sight)
check(dirs().length === 0 && hint() === t("m.split.tooShort.direction"), `dr.3 a direction too short: not made, the notice alone in the line at the bottom (${hint()})`);
check(toasts().length === 0, `dr.3 …and no pop-up over that line (${toasts().join(" | ")})`);
s().set({ toasts: [] } as never);
drag("m.split", [15, 4.85], [15.01, 4.99], { scale: 100 });
check(splitLines().length === 0 && hint() === t("m.split.tooShort.cut") && toasts().length === 0, `dr.3 a cut too short: not made, the notice in the line at the bottom (${hint()})`);
s().set({ toasts: [] } as never);
click("m.split", [15, 4.9], { button: 2, scale: 100 });
click("m.split", [15, 4.9], { scale: 100 });
check(splitLines().length === 0 && toasts().length === 0 && hint() === t("m.hint.split.shape"), `dr.3 a click without a drag: no notice, and the one before is gone (${hint()})`);
check(!!itTexts["m.split.tooShort.direction" as keyof typeof itTexts] && !!enTexts["m.split.tooShort.cut" as keyof typeof enTexts], "dr.3 the notices in both languages");

// --- dr.4 the hints ----------------------------------------------------------------------------------------------------
// (the line at the bottom is cut at both sides when longer than the canvas. NOVAstitch (module m, B78): measured in the
// real window, 1366 × 768 with the side panels open: the canvas 999 px, the line's font (600 12px Inter) at most 5.73 px
// a character in module m's hints, the box 14 px wider than its text: 171 characters fit; 170 here)
export const HINT_FITS = 170;
for (const k of ["m.hint.split.shape", "m.hint.split.group", "m.hint.directions.group", "m.hint.directions.satin"] as const)
  check(itTexts[k].length <= HINT_FITS && enTexts[k].length <= HINT_FITS, `dr.4 ${k} fits the line at the bottom of a 1366 px window (${itTexts[k].length}, ${enTexts[k].length} characters)`);
for (const k of ["m.hint.directions.group", "m.hint.directions.satin"] as const)
  check(itTexts[k].includes("clic") && itTexts[k].includes("pallino") && enTexts[k].includes("click") && enTexts[k].includes("dot"), `dr.4 ${k}: how an end is moved (it, en)`);

off();
done("Direzioni: trascinare fa una linea nuova; le linee troppo corte (B58)");
