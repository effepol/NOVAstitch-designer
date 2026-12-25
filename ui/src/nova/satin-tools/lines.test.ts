// Module m, part 2 — lines on the outline: tests m.10 and m.11 (contract,
// «m parte 2 — Dividi e dirigi modificabile», 26/11). Cut and direction
// lines have their ends on the shape's outline (an end dragged out slides
// along it, to the nearest point); a cut that does not cross the shape, or a
// direction line (rung) that is not inside one piece, is grey and changes nothing.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { lineStatus, planSplit, snapToOutline, type Line } from "./split";
import { COLORS, splitLines } from "./tools";

const s = () => useStore.getState();
const off = installSatinTools();
setLanguage("en");

const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
// the «A» of m.4: legs, crossbar, a counter above it
const A_OUT: Vec2[] = [
  [0, 0],
  [3, 0],
  [3.9, 3],
  [8.1, 3],
  [9, 0],
  [12, 0],
  [7.5, 15],
  [4.5, 15],
];
const A_HOLE: Vec2[] = [
  [4.5, 5],
  [6, 10],
  [7.5, 5],
];
const A: DesignObject = {
  id: "A",
  name: "A",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [ring(A_OUT), ring(A_HOLE)],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
function start(): StitchDocument {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A] };
  s().setDoc(d);
  s().select(["A"]);
  return d;
}
const near = (p: Vec2, q: Vec2, e = 1e-6) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
/** Distance from a point to the A's outline (all its rings). */
function toOutline(p: Vec2): number {
  let best = Infinity;
  for (const r of [A_OUT, A_HOLE])
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1])));
      best = Math.min(best, Math.hypot(a[0] + e[0] * t - p[0], a[1] + e[1] * t - p[1]));
    }
  return best;
}

// --- m.10 ---------------------------------------------------------------------
start();
// a point far outside goes to the nearest point of the outline
check(near(snapToOutline(A, [-5, 2]), [0.6, 2], 1e-3) || toOutline(snapToOutline(A, [-5, 2])) < 1e-9, "m.10: a point outside goes onto the outline");
const sn = snapToOutline(A, [-5, 2]);
check(toOutline(sn) < 1e-9 && Math.abs(sn[0] - 0.3 * sn[1]) < 1e-9, `m.10: …onto the nearest side, the left leg's outer edge (${sn.map((x) => x.toFixed(3)).join(", ")})`);
// one inside the shape too (an end is always on the outline)
const inn = snapToOutline(A, [6, 6]);
check(near(inn, [6, 5]), `m.10: a point in the counter goes to its nearest edge (${inn.join(", ")})`);

const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
s().setTool("m.split" as never);
activateDrawingTool("select");
activateDrawingTool("m.split");
// drawing a cut: both ends on the outline whatever the pointer does
toolPointer("m.split", ev("down", [-2, 7]));
toolPointer("m.split", ev("move", [20, 7]));
toolPointer("m.split", ev("up", [20, 7]));
let lines = splitLines();
check(lines.length === 1 && lines[0].kind === "cut" && lines[0].line.every((p) => toOutline(p) < 1e-9), "m.10: a cut drawn from outside to outside has both ends on the outline");
// dragging an end of a drawn line out of the shape: it slides along the outline
const end0 = lines[0].line[1];
const other0 = lines[0].line[0];
// NOVAstitch (module m, B57): an end moves only when its line is chosen first: a click on it
toolPointer("m.split", ev("down", [(end0[0] + other0[0]) / 2, (end0[1] + other0[1]) / 2]));
toolPointer("m.split", ev("up", [(end0[0] + other0[0]) / 2, (end0[1] + other0[1]) / 2]));
toolPointer("m.split", ev("down", end0));
toolPointer("m.split", ev("move", [30, 2]));
toolPointer("m.split", ev("up", [30, 2]));
lines = splitLines();
check(lines.length === 1, "m.10: dragging an end moves it (no new line)");
check(toOutline(lines[0].line[1]) < 1e-9 && near(lines[0].line[1], snapToOutline(A, [30, 2])), "m.10: the dragged end stays on the outline, at the nearest point");
// NOVAstitch (module m, B44, rev 2468): a drawn cut's ends are where the line meets the outline, no longer the nearest
// points of where the pointer went down and up (tagli-agganciati.test): the other end is where it was before the drag
check(near(lines[0].line[0], other0), "m.10: the other end has not moved");

// --- m.11 ---------------------------------------------------------------------
// a cut across the gap between the legs (outside the shape in the middle): grey
const across: Line = [snapToOutline(A, [-1, 1]), snapToOutline(A, [13, 1])];
const through: Line = [
  [2.1, 7],
  [9.9, 7],
];
const st = lineStatus(A, { cuts: [across, through], directions: [] });
check(st.cuts.join() === "false,true", `m.11: a cut leaving the shape on its way is not valid, one through the counter is (${st.cuts.join()})`);
// a rung across a cut (two pieces) or outside the shape: grey; one in a piece: valid
const rungAcross: Line = [
  [4.5, 13],
  [4.5, 4],
];
const rungOutside: Line = [
  [5.5, 1],
  [6.5, 1],
];
const rungIn: Line = [
  [1.8, 6],
  [4.8, 6],
];
const sr = lineStatus(A, { cuts: [through], directions: [rungAcross, rungOutside, rungIn] });
check(sr.directions.join() === "false,false,true", `m.11: rungs across a cut or outside are not valid, one inside a piece is (${sr.directions.join()})`);
// a cut drawn edge to edge across slanting edges (its ends on the outline) does cut
const slanted: Line = [snapToOutline(A, [-3, 6]), snapToOutline(A, [15, 6])];
const ps = planSplit(s().doc, { id: "A", cuts: [slanted], directions: [] });
// (two pieces: the apex a satin, the legs with the bar no column yet, rails rule of 02/12)
const pieces = (ps?.parts ?? 0) + (ps?.blocked.length ?? 0);
check(lineStatus(A, { cuts: [slanted], directions: [] }).cuts[0] && pieces === 2, `m.10: a cut from edge to edge across the slanting legs cuts the A in two (${pieces})`);
// grey lines change nothing
const plain = planSplit(s().doc, { id: "A", cuts: [through], directions: [rungIn] })!;
const withGrey = planSplit(s().doc, { id: "A", cuts: [through, across], directions: [rungIn, rungAcross, rungOutside] })!;
const shape = (d: StitchDocument) => JSON.stringify(d.objects.map((o) => o.paths));
check(!!plain && !!withGrey && shape(plain.doc) === shape(withGrey.doc), "m.11: the grey lines do not change the result");
// …and are drawn grey (Esc clears the lines; then one valid cut and one that leaves the shape)
toolKey("m.split", "Escape");
s().select(["A"]);
toolPointer("m.split", ev("down", [-2, 7]));
toolPointer("m.split", ev("move", [20, 7]));
toolPointer("m.split", ev("up", [20, 7]));
toolPointer("m.split", ev("down", across[0]));
toolPointer("m.split", ev("move", across[1]));
toolPointer("m.split", ev("up", across[1]));
const log: string[] = [];
const ctx = {
  strokeStyle: "",
  lineWidth: 1,
  save() {},
  restore() {},
  beginPath() {},
  moveTo() {},
  lineTo() {},
  arc() {},
  fill() {},
  fillRect() {},
  setLineDash() {},
  stroke() {
    log.push(String(ctx.strokeStyle));
  },
};
drawCanvasLayers(ctx as unknown as CanvasRenderingContext2D, { scale: 10, ox: 0, oy: 0 }, "over");
check(log.includes(COLORS.invalid) && log.includes(COLORS.cut), "m.11: the invalid cut is drawn grey, the valid one brown");

activateDrawingTool("select");
off();
done("module m — lines on the outline");
