// Module m, «Dividi e dirigi» (B57, decision of the human decision-maker, rev 2498): dragging always draws a new line, even from
// another line's end. An end moves only when its line is chosen first: a click on the line, then the dot dragged.
//
// ln.1 a cut begun on another cut's end: a new cut, the other stays (the same for directions)
// ln.2 a click on a line chooses it; then its end is dragged; the line just drawn is not chosen
// ln.3 several lines with an end at the same point: only the chosen one moves
// ln.4 the chosen line is seen: a white line under it; the hint says how an end is moved (it, en)
// ln.5 the three tribals at the whole view (10.4 px/mm) and at 4.72 px/mm: every cut and every direction drawn, none moved;
//      not made only a short direction whose two ends go to the same point of the edge (taken as a click)
import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { planSplit, snapToOutline, type Line } from "./split";
import { COLORS, selectedLine, splitLines } from "./tools";
import tribal from "./tribal.json";
import itTexts from "./it.json";
import enTexts from "./en.json";

setLanguage("it");
const off = installSatinTools();
const s = () => useStore.getState();
const fill = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const shapeOf = (id: string, paths: DesignObject["paths"]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: fill, trimAfter: false, stopAfter: false });
const docWith = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
const ring = (pts: [number, number][]) => ({ closed: true, nodes: pts.map((p) => ({ p: p as Vec2 })) });
let scale = 10;
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale });
const drag = (a: Vec2, b: Vec2, button: 0 | 2 = 0) => {
  toolPointer("m.split", ev("down", a, button));
  toolPointer("m.split", ev("move", b, button));
  toolPointer("m.split", ev("up", b, button));
};
const click = (p: Vec2, button: 0 | 2 = 0) => {
  toolPointer("m.split", ev("down", p, button));
  toolPointer("m.split", ev("up", p, button));
};
function start(o: DesignObject): void {
  s().setDoc(docWith([o]));
  s().set({ selection: [], toasts: [] } as never);
  s().select([o.id]);
  activateDrawingTool("select");
  s().setTool("m.split" as never);
  activateDrawingTool("m.split");
}
const lineOf = (i: number) => JSON.stringify(splitLines()[i]?.line);
const near = (a: Vec2, b: Vec2, tol = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
const rect = shapeOf("R", [ring([[0, 0], [20, 0], [20, 10], [0, 10]])]);

// --- ln.1 -------------------------------------------------------------------------------------------------------------
start(rect);
drag([5, -1], [5, 11]); // cut 0: [5,0] → [5,10]
const c0 = lineOf(0);
drag([5.1, 0.1], [12, 11]); // begun on cut 0's end
check(splitLines().length === 2 && lineOf(0) === c0 && splitLines()[1].kind === "cut", `ln.1 a cut begun on another cut's end: a new cut, the other stays (${splitLines().length} lines)`);
drag([15, 0.5], [17, 9.5], 2); // direction 2
const d2 = lineOf(2);
drag([15.05, 0.05], [19, 9.5], 2); // begun on direction 2's end
check(splitLines().length === 4 && lineOf(2) === d2 && splitLines()[3].kind === "direction", `ln.1 a direction begun on another direction's end: a new direction, the other stays (${splitLines().length} lines)`);

// --- ln.2 -------------------------------------------------------------------------------------------------------------
check(selectedLine() === null, "ln.2 the line just drawn is not chosen");
click([5, 5]); // on cut 0
check(selectedLine() === 0, `ln.2 a click on a line chooses it (${selectedLine()})`);
drag([5, 10], [7, 11]); // its end
check(splitLines().length === 4 && near(splitLines()[0].line[1], [7, 10]) && near(splitLines()[0].line[0], [5, 0]), `ln.2 …then its end is dragged: it slides along the outline (${lineOf(0)})`);
click([16, 5], 2); // on direction 2, with the direction button
check(selectedLine() === 2, `ln.2 a click with the right button chooses a direction (${selectedLine()})`);
drag([17, 10], [18, 10], 2);
check(splitLines().length === 4 && near(splitLines()[2].line[1], [18, 10]), `ln.2 …and the right button drags its end (${lineOf(2)})`);

// --- ln.3 -------------------------------------------------------------------------------------------------------------
start(rect);
drag([10, -1], [10, 11]); // cut 0
drag([10, 0.3], [3, 10], 2); // direction 1 from the cut's end, a new line
drag([10, 0.3], [17, 10], 2); // direction 2 from the same point
const [l0, l1] = [lineOf(0), lineOf(1)];
const shared = splitLines()[2].line[0];
check(splitLines().length === 3 && near(splitLines()[1].line[0], shared, 1e-9), "ln.3 two directions with an end at the same point");
click([14, 5], 2); // chooses direction 2
drag(shared, [15, 0], 2);
check(lineOf(0) === l0 && lineOf(1) === l1 && near(splitLines()[2].line[0], [15, 0]), `ln.3 only the chosen line's end moves (${lineOf(2)})`);

// --- ln.4 -------------------------------------------------------------------------------------------------------------
function fakeCtx() {
  const log: { op: string; color: string; width: number }[] = [];
  const ctx = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1, font: "",
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fillText() {}, strokeRect() {}, setLineDash() {},
    stroke() { log.push({ op: "stroke", color: String(ctx.strokeStyle), width: ctx.lineWidth }); },
    fill() { log.push({ op: "fill", color: String(ctx.fillStyle), width: 0 }); },
    fillRect() { log.push({ op: "square", color: String(ctx.fillStyle), width: 0 }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}
const strokes = () => { const c = fakeCtx(); drawCanvasLayers(c.ctx, { scale: 10, ox: 0, oy: 0 }, "over"); return c.log.filter((x) => x.op === "stroke"); };
const halo = (log: { color: string; width: number }[]) => log.filter((x) => x.color === COLORS.selected && x.width > 2.5 / 10);
click([19.5, 2], 2); // nothing there: nothing chosen
const before = halo(strokes()).length;
const mid2 = splitLines()[2].line;
click([(mid2[0][0] + mid2[1][0]) / 2, (mid2[0][1] + mid2[1][1]) / 2], 2);
check(before === 0 && halo(strokes()).length === 1, `ln.4 the chosen line is seen: a white line under it, wider (${before} → ${halo(strokes()).length})`);
check(itTexts["m.hint.split.shape"].includes("clic") && itTexts["m.hint.split.shape"].includes("pallino") && enTexts["m.hint.split.shape"].includes("click") && enTexts["m.hint.split.shape"].includes("dot"), "ln.4 the hint says how an end is moved: a click on the line, then the dot dragged (it, en)");

// --- ln.5 -------------------------------------------------------------------------------------------------------------
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as Record<string, Set> & { paths: DesignObject["paths"] };
const tri = shapeOf("tri", T.paths);
for (const sc of [10.4, 4.72])
  for (const w of ["sua", "sinistra", "destra"]) {
    scale = sc;
    start(tri);
    for (const c of T[w].cuts) drag(c[0], c[1]);
    const cs = JSON.stringify(splitLines().map((l) => l.line));
    const missed: number[] = [];
    T[w].directions.forEach((d, i) => {
      const n = splitLines().length;
      drag(d[0], d[1], 2);
      if (splitLines().length !== n + 1) missed.push(i);
    });
    // a short direction across a narrow part: both its ends go to the same point of the edge (less than 4 px apart):
    // the tool takes it as a click, no line and no message, as today (B57 point 4: written down, not changed)
    // where the tool puts an end: the nearest point of the outline or of a cut
    const cutLines = splitLines().filter((l) => l.kind === "cut").map((l) => l.line);
    const endAt = (p: Vec2): Vec2 => {
      let best = snapToOutline(tri, p);
      for (const [a, b] of cutLines) {
        const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2)));
        const q: Vec2 = [a[0] + e[0] * t, a[1] + e[1] * t];
        if (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1])) best = q;
      }
      return best;
    };
    const collapsed = T[w].directions.flatMap((d, i) => {
      const [a, b] = [endAt(d[0]), endAt(d[1])];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) * sc < 4 ? [i] : [];
    });
    console.log(`     ln.5 ${w} at ${sc} px/mm: not made ${JSON.stringify(missed)}, their two ends on the same point of the edge ${JSON.stringify(collapsed)}`);
    const ls = splitLines();
    const cuts = ls.filter((l) => l.kind === "cut").map((l) => l.line);
    const dirs = ls.filter((l) => l.kind === "direction").map((l) => l.line);
    check(cuts.length === T[w].cuts.length && JSON.stringify(cuts) === cs, `ln.5 ${w} at ${sc} px/mm: every cut drawn, none moved by the directions (${cuts.length} of ${T[w].cuts.length})`);
    check(JSON.stringify(missed) === JSON.stringify(collapsed) && dirs.length === T[w].directions.length - collapsed.length, `ln.5 ${w} at ${sc} px/mm: every direction drawn but those whose two ends go to the same point of the edge (${dirs.length} of ${T[w].directions.length})`);
    const p = planSplit(s().doc, { id: "tri", cuts, directions: dirs });
    check(!!p && p.blocked.length === 0, `ln.5 ${w} at ${sc} px/mm: 0 pieces blocked (${p?.blocked.length})`);
  }

off();
done("Dividi e dirigi: trascinare fa sempre una linea nuova (B57)");
