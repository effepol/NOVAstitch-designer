// «Angoli», the tool (rev 2266–2267, the human decider's simple version):
//   a.1 a tool «Angoli» in the rail, key L; its hint says what to select when there is no satin with sharp corners;
//   a.2 with a satin (or a «Dividi e dirigi» group made from it) selected: a marker on each sharp corner, the colour
//       and letter of its style (N grey, M blue, C teal, S orange; editable: a purple ring with the pen). A corner never
//       touched shows the style it is sewn with: on a satin with no line, Normale (rev 2270); white, no letter, only
//       where it has no type and its stitches follow lines away from it;
//   a.3 each click on a marker turns the style: Normale → Mitrale → A cappuccio → Sovrapposto → Normale, the corner
//       made again at once; one click = one undo step; after an undo the markers stay on the same satin;
//   a.4 a style the corner cannot have is skipped, and a short line at the bottom says why (before, the program
//       refused it silently);
//   a.5 «Modificabile» is out of the turn: a right click on the marker (again: back to Normale); a left click on an
//       editable corner changes nothing and says to right-click;
//   a.6 «Direzioni» shows no dot any more; the satin's panel buttons act on all the corners and open the tool.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingTool, railTools, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { COLORS } from "./tools";
import { splitGroupOf } from "./group";
import { cornerTypes } from "./corners";
import { CornerButtons, cornerChoice } from "./CornerButtons";
import { CORNER_TOOL, MARK, cornerMarks } from "./cornerTool";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("it");
const off = installSatinTools();
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
const click = (p: Vec2, button: 0 | 2 = 0) => {
  toolPointer(CORNER_TOOL, ev("down", p, button));
  toolPointer(CORNER_TOOL, ev("up", p, button));
};
// an «M» and a hook, y down: five sharp corners; at the V in the middle (corner 2) a mitred cut would leave a piece
// that is no column (the program refuses Mitrale there)
const M: Vec2[] = [[0, 40], [0, 4], [16, 24], [32, 4], [32, 40], [50, 40], [50, 12]];
const satin = (id = "S", pts = M): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
  stitch: { type: "satin", width: 6, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
function start(objects: DesignObject[], selection = objects.length ? [objects[0].id] : []): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Blu", color: "#2f4f8f", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection, toasts: [], activeThread: null, past: [], future: [] } as never);
  activateDrawingTool(CORNER_TOOL);
}
const satinId = () => {
  const g = (doc().nova?.splitGroups ?? [])[0];
  return g ? g.pieceIds[0] : doc().objects.find((o) => o.stitch.type === "satin")!.id;
};
const kinds = () => JSON.stringify(cornerTypes(doc(), satinId()).map((c) => c.kind));
const kindAt = (k: number) => cornerTypes(doc(), satinId())[k].kind;
const mark = (k: number): Vec2 => cornerMarks(doc(), s().selection)[k].at;
const hint = () => drawingTool(CORNER_TOOL)!.hint!() ?? "";

function fakeCtx() {
  const log: { fill: string; stroke: string; text: string }[] = [];
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    arc() {},
    rect() {},
    stroke() {
      log.push({ fill: "", stroke: String(ctx.strokeStyle), text: "" });
    },
    fill() {
      log.push({ fill: String(ctx.fillStyle), stroke: "", text: "" });
    },
    fillText(t: string) {
      log.push({ fill: String(ctx.fillStyle), stroke: "", text: t });
    },
    fillRect() {},
    strokeRect() {},
    setLineDash() {},
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}
const preview = () => {
  const f = fakeCtx();
  drawCanvasLayers(f.ctx, { scale: 10 } as never);
  return f.log;
};
const letters = () => preview().filter((x) => x.text).map((x) => x.text).join("");

// --- a.1 the tool ---------------------------------------------------------------------------------------------
const tool = drawingTool(CORNER_TOOL);
check(!!tool && tool.key === "L" && tool.module === "m", `«Angoli» is a tool of module m, key L (${tool?.key})`);
const rail = (railTools().after.get("guides") ?? []).map((x) => x.id);
check(rail.indexOf(CORNER_TOOL) === rail.indexOf("m.directions") + 1, `in the rail right after «Direzioni» (${rail.join()})`);
start([]);
check(/^Angoli · seleziona un satin/.test(hint()), `nothing selected: the hint says to select a satin (${hint()})`);
check(cornerMarks(doc(), s().selection).length === 0 && !letters(), "…and no marker");
start([satin("R", [[0, 0], [30, 0]])]);
check(/non ha angoli vivi/.test(hint()), `a straight satin: the hint says it has no sharp corners (${hint()})`);
click([15, 0]);
check(doc().objects.length === 1 && !splitGroupOf(doc(), "R"), "…a click changes nothing");

// --- a.2 the markers ------------------------------------------------------------------------------------------
start([satin()]);
check(cornerMarks(doc(), s().selection).length === 5, `the «M» selected: five markers (${cornerMarks(doc(), s().selection).length})`);
check(/clic: stile seguente/.test(hint()) && /clic destro/.test(hint()), `…the hint says what a click and a right click do (${hint()})`);
check(letters() === "NNNNN" && [0, 1, 2, 3, 4].every((k) => kindAt(k) === "normal") && preview().filter((x) => x.fill === MARK.normal.color).length >= 5, `a new satin: five grey N, the corners are sewn as Normale (rev 2270) (${letters()})`);
check(Object.values(MARK).every((m) => m.color !== COLORS.corner && m.color !== COLORS.direction && m.color !== COLORS.cut), "the markers' colours are not those of the old dot, of the direction lines nor of the cuts");
start([{ ...satin(), stitch: { ...satin().stitch, guides: [[[-3, 22], [3, 22]]] } as DesignObject["stitch"] }]);
check(kindAt(0) === null && preview().some((x) => x.fill === MARK.none.color), `a satin with a line of its own away from the corners: their stitches follow it, a white marker (${kinds()})`);

// --- a.3 the turn ---------------------------------------------------------------------------------------------
start([satin()]);
const past = s().past.length;
click(mark(0));
check(kindAt(0) === "mitred" && !!splitGroupOf(doc(), satinId()), `a click on corner 1 (Normale): Mitrale, the satin cut into a group (${kinds()})`);
check(s().past.length === past + 1, `…one undo step (${s().past.length - past})`);
check(cornerMarks(doc(), s().selection).length === 5 && preview().some((x) => x.fill === MARK.mitred.color), "…the group made stays selected, five markers, corner 1 blue");
check(cornerTypes(doc(), satinId()).slice(1).every((c) => c.kind === "normal" && c.lines === "normal"), `…the other corners still Normale, now with their lines, so they are sewn as before (${kinds()})`);
click(mark(0));
check(kindAt(0) === "capped", `again: A cappuccio (${kinds()})`);
click(mark(0));
check(kindAt(0) === "overlap", `again: Sovrapposto (${kinds()})`);
click(mark(0));
check(kindAt(0) === "normal", `again: back to Normale (${kinds()})`);
check(cornerTypes(doc(), satinId()).slice(1).every((c) => c.kind === "normal"), `…the other corners untouched (${kinds()})`);
s().undo();
check(kindAt(0) === "overlap", `one undo: Sovrapposto again (${kinds()})`);
s().undo();
s().undo();
s().undo();
check(kindAt(0) === "normal" && !splitGroupOf(doc(), satinId()) && letters() === "NNNNN", `three more: the plain satin, Normale (${kinds()})`);
check(cornerMarks(doc(), s().selection).length === 5, `…the markers still on it, though the undo emptied the selection (${s().selection.join(",") || "none"})`);
click(mark(0));
check(kindAt(0) === "mitred", `…and a click goes on from there: Mitrale (${kinds()})`);

// --- a.4 a style the corner cannot have -----------------------------------------------------------------------
start([satin()]);
click(mark(1));
check(kindAt(1) === "capped", `corner 2 (the V, Normale): Mitrale skipped, A cappuccio (${kinds()})`);
check(/^Mitrale non possibile qui: un pezzo non sarebbe una colonna/.test(hint()), `…the line at the bottom says why (${hint()})`);
click(mark(1));
check(kindAt(1) === "overlap" && !/non possibile/.test(hint()), `again: Sovrapposto, the line goes back to the hint (${kinds()}; ${hint()})`);

// --- a.5 editable: the right click ----------------------------------------------------------------------------
start([satin()]);
click(mark(2));
check(kindAt(2) === "mitred", `corner 3: Mitrale (${kinds()})`);
click(mark(2), 2);
check(kindAt(2) === "free", `a right click: editable (${kinds()})`);
check(preview().some((x) => x.stroke === MARK.free.color) && letters().includes(MARK.free.letter), "…a purple ring with the pen");
const before = JSON.stringify(doc());
click(mark(2));
check(JSON.stringify(doc()) === before && /clic destro per rimetterlo nel giro/.test(hint()), `a left click on it: nothing changes, the line says to right-click (${hint()})`);
click(mark(2), 2);
check(kindAt(2) === "normal", `a right click again: back to Normale (${kinds()})`);
start([satin()]);
click(mark(3), 2);
check(kindAt(3) === "free" && [0, 1, 2, 4].every((k) => kindAt(k) === "normal"), `a right click on a new satin's corner: it editable, the others still Normale (${kinds()})`);

// --- a.6 «Direzioni» and the panel ----------------------------------------------------------------------------
start([satin()]);
activateDrawingTool("m.directions");
check(!preview().some((x) => x.fill === COLORS.corner) && !letters(), "«Direzioni»: no corner dot any more");
// NOVAstitch (module m, B58): the hint now names a line's end dot (how an end is moved); it says nothing of the corners
check(!/angol/i.test(drawingTool("m.directions")!.hint!() ?? ""), "…nor its hint about it");
check(cornerChoice(doc(), "S").which === "Tutti gli angoli", "the panel's buttons act on all the corners");
const html = renderToStaticMarkup(createElement(CornerButtons, { id: "S" }));
check(/data-nova-anchor="m\.corners\.tool"/.test(html), "…and a button there opens «Angoli»");

off();
done("«Angoli», lo strumento (rev 2267)");
