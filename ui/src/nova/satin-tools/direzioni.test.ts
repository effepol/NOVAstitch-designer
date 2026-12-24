// «Dividi e dirigi» and «Direzioni» on the canvas (decisions of 05/12, part 4):
// the colours (cuts bright green, directions bright red, ends yellow; the cuts'
// green apart from the start's); a click on a line selects it (ends white and
// larger) and Canc/Del deletes it in one undo step, the others staying; Backspace
// still takes the last one; «Direzioni» (D, in the place of Filum's «Stitch
// direction») on a group moves and deletes only the directions, never the cuts;
// on a plain satin it makes the same guides as Filum's tool; on a fill only the message.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, SubPath, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingTool, toolDeleteKey, toolForKey, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { defaultSatin } from "../../lib/geometry";
import { constrainAngle } from "../../lib/bezier";
import { guideAcross, guidesOf, type Guide } from "../../lib/satinGuides";
import { clipToEdges, satinEdges } from "./edges";
import { installSatinTools } from "./install";
import { COLORS, selectedGuide, selectedLine, splitLines } from "./tools";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("en");
const off = installSatinTools();

/** The key as the canvas hands it: Canc/Del through module 0's toolDeleteKey, the others through toolKey. */
const key = (tool: string, k: "Enter" | "Escape" | "Backspace" | "Delete"): boolean => (k === "Delete" ? toolDeleteKey(tool) : toolKey(tool, k));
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
function fakeCtx() {
  const log: { op: string; color: string; r?: number }[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    r: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc(_x: number, _y: number, r: number) {
      ctx.r = r;
    },
    stroke() {
      log.push({ op: "stroke", color: String(ctx.strokeStyle) });
    },
    fill() {
      log.push({ op: "fill", color: String(ctx.fillStyle), r: ctx.r });
    },
    fillRect() {
      log.push({ op: "square", color: String(ctx.fillStyle) });
    },
    strokeRect() {},
    setLineDash() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}
const preview = () => {
  const c = fakeCtx();
  drawCanvasLayers(c.ctx, { scale: 10, ox: 0, oy: 0 }, "over");
  return c.log;
};
const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const fill = (id: string, pts: Vec2[]): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths: [ring(pts)],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
const R = fill("R", [
  [0, 0],
  [30, 0],
  [30, 10],
  [0, 10],
]);
/** A plain satin along y = 30, 4 mm wide. */
const S: DesignObject = { ...fill("S", []), paths: [{ closed: false, nodes: [{ p: [0, 30] }, { p: [30, 30] }] }], stitch: { type: "satin", ...defaultSatin(), width: 4 } as DesignObject["stitch"] };
/** A fill apart, for the message. */
const F = fill("F", [
  [0, 50],
  [10, 50],
  [10, 60],
  [0, 60],
]);
function start(objects: DesignObject[]): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection: [], toasts: [] } as never);
}
const groups = (): SplitGroup[] => doc().nova?.splitGroups ?? [];
const toasts = () => s().toasts.map((x) => x.text);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// --- the colours -----------------------------------------------------------------
{
  const [r, g, b] = rgb(COLORS.cut);
  check(g >= 200 && r < 80 && b < 160, `cuts are bright green (${COLORS.cut})`);
  const [r2, g2, b2] = rgb(COLORS.direction);
  check(r2 >= 230 && g2 < 60 && b2 < 100, `directions are bright red (${COLORS.direction})`);
  const [r3, g3, b3] = rgb(COLORS.vertex);
  check(r3 >= 230 && g3 >= 200 && b3 < 60, `the ends are yellow (${COLORS.vertex})`);
  const st = rgb(COLORS.start);
  const apart = Math.hypot(r - st[0], g - st[1], b - st[2]);
  check(apart >= 90 && g - st[1] >= 60, `the cuts' green is well apart from the start's (${COLORS.cut} / ${COLORS.start}: ${apart.toFixed(0)})`);
  check(COLORS.selected === "#ffffff", "the ends of the line selected are white");
}

// a 30×10 rectangle in three: two cuts, a direction in each piece
start([R, S, F]);
s().select(["R"]);
s().setTool("m.split" as never);
activateDrawingTool("m.split");
drag("m.split", [10, 0.1], [10, 9.9]);
drag("m.split", [20, 0.1], [20, 9.9]);
for (const x of [5, 15, 25]) drag("m.split", [x, 0.1], [x, 9.9], { button: 2 });
{
  const log = preview();
  check(log.filter((x) => x.op === "stroke" && x.color === COLORS.cut).length === 2, "preview: the two cuts green");
  check(log.filter((x) => x.op === "stroke" && x.color === COLORS.direction).length === 3, "preview: the three directions red");
  const ends = log.filter((x) => x.op === "fill" && x.color === COLORS.vertex);
  check(ends.length === 10, `preview: the ends of both kinds yellow (${ends.length})`);
  check(!log.some((x) => x.op === "fill" && x.color === COLORS.selected), "no line selected: no white end");
}
// a click on a line selects it: its ends white and larger
click("m.split", [15, 5]);
check(selectedLine() === 3, `a click on the middle direction selects it (${selectedLine()})`);
{
  const log = preview();
  const white = log.filter((x) => x.op === "fill" && x.color === COLORS.selected);
  const yellow = log.filter((x) => x.op === "fill" && x.color === COLORS.vertex);
  check(white.length === 2 && yellow.length === 8, "its two ends white, the others yellow");
  check((white[0]?.r ?? 0) > (yellow[0]?.r ?? 0), "and larger");
}
check(splitLines().length === 5, "a click without a drag adds no line");
// Canc/Del deletes it, Backspace still takes the last
check(key("m.split", "Delete") && splitLines().length === 4 && same(splitLines().map((l) => l.line[0][0]), [10, 20, 5, 25]), "Canc/Del deletes the line selected; the others stay");
check(key("m.split", "Backspace") && same(splitLines().map((l) => l.line[0][0]), [10, 20, 5]), "Backspace takes the last line away");
check(selectedLine() === null && key("m.split", "Delete") && same(splitLines().map((l) => l.line[0][0]), [10, 20]), "Canc/Del with nothing selected: as Backspace, the last line");
drag("m.split", [5, 0.1], [5, 9.9], { button: 2 });
drag("m.split", [25, 0.1], [25, 9.9], { button: 2 });
drag("m.split", [15, 0.1], [15, 9.9], { button: 2 });
key("m.split", "Enter");
check(groups().length === 1, "Enter makes the group");

// --- on the group: a line in the middle deleted, one undo step -------------------------
const g0 = groups()[0];
s().select([g0.pieceIds[0]]);
activateDrawingTool("select");
activateDrawingTool("m.split");
click("m.split", [25, 5]);
const mid = splitLines().findIndex((l) => l.kind === "direction" && l.line[0][0] === 25);
check(selectedLine() === mid && mid > 0 && mid < splitLines().length - 1, `on the group: the direction in the middle is selected (${selectedLine()} of ${splitLines().length})`);
const before = doc();
check(key("m.split", "Delete"), "Canc/Del is used");
const g1 = groups()[0];
check(g1.rungs.length === 2 && same(g1.cuts, g0.cuts) && g1.rungs.every((r) => g0.rungs.some((q) => same(q, r))), "the group is made again without it; the other lines stay");
check(selectedLine() === null, "nothing is selected after");
s().undo();
check(doc() === before && same(groups()[0].rungs, g0.rungs), "one undo step brings it back");

// --- «Direzioni» on the group: the cuts stay ----------------------------------------
check(toolForKey("d")?.id === "m.directions", "D picks «Direzioni»");
check(!!drawingTool("m.split")?.deleteKey && !!drawingTool("m.directions")?.deleteKey && !drawingTool("m.twoRails")?.deleteKey, "«Dividi e dirigi» and «Direzioni» take Canc/Del as itself (deleteKey), the two-rail satin does not");
s().select([groups()[0].pieceIds[0]]);
s().setTool("m.directions" as never);
activateDrawingTool("m.directions");
const cutsBefore = groups()[0].cuts;
drag("m.directions", [10, 0], [12, 0]); // a cut's end
click("m.directions", [20, 5]); // on a cut
check(selectedLine() === null, "«Direzioni»: a click on a cut does not select it");
check(!key("m.directions", "Delete") || same(groups()[0].cuts, cutsBefore), "«Direzioni»: Canc/Del never deletes a cut");
check(same(groups()[0].cuts, cutsBefore) && same(splitLines().filter((l) => l.kind === "cut").map((l) => l.line), cutsBefore), "«Direzioni»: a cut's end is not moved");
{
  const log = preview();
  check(log.filter((x) => x.op === "stroke" && x.color === COLORS.cut).length === 2, "«Direzioni»: the cuts are drawn");
  check(log.filter((x) => x.op === "fill" && x.color === COLORS.vertex).length === 2 * groups()[0].rungs.length, "«Direzioni»: only the directions have ends to take");
  check(!log.some((x) => x.op === "square"), "«Direzioni»: no start and end to drag");
}
const rungsBefore = groups()[0].rungs.length;
drag("m.directions", [27, 0.1], [27, 9.9]); // the left button draws a direction
check(groups()[0].rungs.length === rungsBefore + 1 && same(groups()[0].cuts, cutsBefore), "«Direzioni»: the left button draws a direction line, the cuts as they were");
const moved = groups()[0].rungs.length;
// NOVAstitch (module m, B58): an end moves only when its line is chosen first: a click on it
click("m.directions", [27, 5]);
drag("m.directions", [27, 0], [28, 0]); // its end
check(groups()[0].rungs.some((r) => r.some((p) => Math.abs(p[0] - 28) < 1e-6)), "«Direzioni»: a direction's end is moved");
check(key("m.directions", "Backspace") && groups()[0].rungs.length === moved - 1 && same(groups()[0].cuts, cutsBefore), "«Direzioni»: Backspace takes the last direction, never a cut");
click("m.directions", [5, 5]);
const sel = selectedLine();
check(sel !== null && splitLines()[sel].kind === "direction", "«Direzioni»: a click on a direction selects it");
check(key("m.directions", "Delete") && same(groups()[0].cuts, cutsBefore) && groups()[0].rungs.length === moved - 2, "«Direzioni»: Canc/Del deletes it, the cuts stay");

// --- «Direzioni» on a plain satin: Filum's guides, the ends on the column's edges (06/12) ----------
s().select(["S"]);
activateDrawingTool("select");
activateDrawingTool("m.directions");
const sat = () => doc().objects.find((o) => o.id === "S")!;
const E = satinEdges(S)!;
const close = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
const sameGuide = (g: Guide | undefined, h: Guide | null) => !!g && !!h && close(g[0], h[0]) && close(g[1], h[1]);
const onEdge = (q: Vec2) => Math.abs(Math.abs(q[1] - 30) - 2) < 1e-6;
click("m.directions", [12, 30]);
const filum = guideAcross(S, [12, 30])!;
check(sameGuide(guidesOf(sat())[0], clipToEdges(E, filum[0], filum[1])) && guidesOf(sat())[0].every(onEdge), "a click on the satin: Filum's guide across the column there, from edge to edge (not 0.6 mm beyond)");
const undoAt = doc();
drag("m.directions", [20, 27], [21, 33]);
check(sameGuide(guidesOf(sat())[1], [[20, 28], [21, 32]]), `a drag: the line drawn, its ends onto the edges (${JSON.stringify(guidesOf(sat())[1])})`);
s().undo();
check(doc() === undoAt, "a new guide is one undo step");
drag("m.directions", [20, 27], [21, 33], { shift: true });
{
  const g = guidesOf(sat())[1];
  const deg = (Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0]) * 180) / Math.PI;
  check(sameGuide(g, clipToEdges(E, [20, 27], constrainAngle([20, 27], [21, 33], 15))) && Math.abs(deg / 15 - Math.round(deg / 15)) < 1e-9 && g.every(onEdge), `Shift: steps of 15°, the ends where the line meets the edges (${deg.toFixed(3)}°)`);
}
const g = guidesOf(sat())[0];
// NOVAstitch (module m, B58): an end moves only when its line is chosen first: a click on it (on guide 0 only: scale 40)
click("m.directions", [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2], { scale: 40 });
drag("m.directions", g[1], [g[1][0] + 2, g[1][1] + 1]);
check(sameGuide(guidesOf(sat())[0], [g[0], [g[1][0] + 2, g[1][1]]]), "an end dragged turns the guide, and stays on the edge");
const m0 = guidesOf(sat())[0];
const at = (q: Guide, f: number): Vec2 => [q[0][0] + (q[1][0] - q[0][0]) * f, q[0][1] + (q[1][1] - q[0][1]) * f];
drag("m.directions", at(m0, 0.5), [at(m0, 0.5)[0] + 1, at(m0, 0.5)[1]]);
check(same(guidesOf(sat())[0], [[m0[0][0] + 1, m0[0][1]], [m0[1][0] + 1, m0[1][1]]]), "its middle dragged moves it");
click("m.directions", guidesOf(sat())[1][0], { alt: true });
check(guidesOf(sat()).length === 1, "Alt-click deletes a guide, as Filum's");
drag("m.directions", [25, 27], [25, 33]);
check(guidesOf(sat()).length === 2, "another guide drawn");
click("m.directions", at(guidesOf(sat())[0], 0.5));
check(same(selectedGuide(), { id: "S", index: 0 }), "a click on a guide selects it");
{
  const log = preview();
  check(log.filter((x) => x.op === "stroke" && x.color === COLORS.direction).length === 2, "the guides drawn red");
  check(log.filter((x) => x.op === "fill" && x.color === COLORS.selected).length === 2 && log.filter((x) => x.op === "fill" && x.color === COLORS.vertex).length === 2, "the selected one's ends white, the other's yellow");
}
const keep = guidesOf(sat())[1];
check(key("m.directions", "Delete") && same(guidesOf(sat()), [keep]), "Canc/Del deletes the guide selected, the other stays");
check(key("m.directions", "Backspace") && guidesOf(sat()).length === 0, "Backspace takes the last guide");

// --- the rule of 06/12: a guide with an end off the edges, or out of the column, is not made ----------
{
  // an L: along y = 70 from x 0 to 20, then down to y = 90; the inside corner at (18, 72)
  const L: DesignObject = { ...S, id: "L", name: "L", paths: [{ closed: false, nodes: [{ p: [0, 70] }, { p: [20, 70] }, { p: [20, 90] }] }] };
  start([L]);
  s().select(["L"]);
  activateDrawingTool("select");
  activateDrawingTool("m.directions");
  const l = () => guidesOf(doc().objects[0]);
  drag("m.directions", [10, 67.5], [22.5, 80]); // across the corner's notch, outside the column
  check(l().length === 0 && toasts().includes(t("m.directions.outside")), "a line leaving the column in between is not made, with the rule");
  drag("m.directions", [5, 68], [8, 68.2]); // both ends on the same edge
  check(l().length === 0, "a line with both ends on one edge is not made");
  drag("m.directions", [5, 66], [5, 74]); // across the first arm, from beyond its edges
  check(l().length === 1 && l()[0].every((q) => Math.abs(Math.abs(q[1] - 70) - 2) < 1e-6), "a line across the column from beyond it: its ends onto the edges");
  const before = l()[0];
  drag("m.directions", before[1], [22, 80]); // an end dragged so that the line would cut the notch
  check(sameGuide(l()[0], before), "an end dragged where the line would leave the column: the guide goes back where it was");
  // a guide from an old file (0.6 mm beyond the edges) is left as it was until it is touched
  const old: Guide = [[10, 67.4], [10, 72.6]];
  const withOld: DesignObject = { ...L, stitch: { ...(L.stitch as object), guides: [old] } as DesignObject["stitch"] };
  start([withOld]);
  s().select(["L"]);
  activateDrawingTool("select");
  activateDrawingTool("m.directions");
  click("m.directions", [3, 70]);
  check(sameGuide(l()[0], old), "an old guide beyond the edges stays as saved while another is made");
  // NOVAstitch (module m, B58): an end moves only when its line is chosen first: a click on it
  click("m.directions", [10, 70]);
  drag("m.directions", [10, 70], [11, 70]); // moved whole
  check(sameGuide(l()[0], [[11, 68], [11, 72]]) || sameGuide(l()[0], [[11, 72], [11, 68]]), `an old guide moved: on its own line, its ends onto the edges (${JSON.stringify(l()[0])})`);
}

// --- «Dividi e dirigi» groups: a direction line leaving the shape is not made ---------------------
{
  const U = fill("U", [
    [0, 0],
    [30, 0],
    [30, 20],
    [20, 20],
    [20, 8],
    [10, 8],
    [10, 20],
    [0, 20],
  ]);
  start([U]);
  s().select(["U"]);
  s().setTool("m.split" as never);
  activateDrawingTool("select");
  activateDrawingTool("m.split");
  drag("m.split", [5, 19.9], [25, 19.9], { button: 2 }); // from one leg to the other, across the notch
  check(!splitLines().length && toasts().includes(t("m.directions.outside")), "a direction across the notch (out of the shape) is not made, with the rule");
  drag("m.split", [5, 0.1], [5, 19.9], { button: 2 });
  check(splitLines().length === 1, "a direction inside the shape is made");
  const kept = splitLines()[0].line;
  // NOVAstitch (module m, B51): a direction's end is taken with the direction button (the right one, in «Dividi e dirigi»)
  drag("m.split", kept[1], [25, 19.9], { button: 2 }); // its end dragged to the other leg: the line would cross the notch
  check(same(splitLines()[0].line, kept) && splitLines().length === 1, "a direction's end dragged so that it leaves the shape: it goes back where it was");
  key("m.split", "Escape");
}

// --- on a fill: only Filum's message -----------------------------------------------------
// (as in Filum, with a satin selected a press elsewhere still draws on it: here nothing is selected)
start([R, S, F]);
activateDrawingTool("select");
activateDrawingTool("m.directions");
s().select([]);
const objs = doc().objects;
s().set({ toasts: [] } as never);
click("m.directions", [5, 55]);
check(toasts().includes(t("m.directions.forSatin")) && toasts()[0] === "Direction guides are for satin columns", "on a fill: the message that the guides are for satins");
check(same(doc().objects, objs), "on a fill: nothing changes");

activateDrawingTool("select");
off();
check(!drawingTool("m.directions"), "uninstalling removes «Direzioni»");
done("Dividi e dirigi and Direzioni: colours, selection, Canc/Del");
