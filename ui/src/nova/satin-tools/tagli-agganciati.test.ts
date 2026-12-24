// Module m, B44 (rev 2468): a cut drawn with the pointer ends where the drawn line meets the outline, not at the
// outline's nearest point. On the tribals the saved cuts end up to 0.6 mm off the outline; moved to the nearest point,
// one end (05-tribale-destra, cut 6, end b, in the gap between two curls) went onto the other curl's edge and a piece
// was no column (0, B75; m's bacheca 24/12). A line that does not reach the outline keeps the nearest point.
//
// ta.1 the three tribals, their saved cuts drawn through the tool (the saved directions): 0 pieces blocked
// ta.2 destra cut 6, end b: where the line leaves the curl, not on the other curl
// ta.3 a cut from outside to outside, slanted: its ends where it meets the outline
// ta.4 a line inside the shape, not reaching the outline: the nearest points, as before
// ta.5 an end dragged: it slides along the outline to the nearest point, as before (contract m.10, lines.test)
// ta.7, ta.8, ta.9 (0, build .4; B51): a line's end is taken only by the button that draws that kind of line
// ta.6 a T: a cut drawn from outside across a cut ends at that cut's crossing… only when nearest its end (the line
//      past the cut to the outline: the outline)

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { installSatinTools } from "./install";
import { planSplit, snapToOutline, type Line } from "./split";
import { splitLines } from "./tools";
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
function start(o: DesignObject): void {
  s().setDoc(docWith([o]));
  s().set({ selection: [], toasts: [] } as never);
  s().select([o.id]);
  activateDrawingTool("select");
  s().setTool("m.split" as never);
  activateDrawingTool("m.split");
}
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (a: Vec2, b: Vec2, tol = 1e-6) => dist(a, b) < tol;
const onSegment = (p: Vec2, [a, b]: Line) => {
  const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2)));
  return dist(p, [a[0] + e[0] * t, a[1] + e[1] * t]) < 1e-6;
};
const cuts = () => splitLines().filter((l) => l.kind === "cut").map((l) => l.line);

// --- ta.1, ta.2 the tribals -----------------------------------------------------------------------------------------
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as Record<string, Set> & { paths: DesignObject["paths"] };
const tri = shapeOf("tri", T.paths);
const today: Record<string, number> = { sua: 18, sinistra: 19, destra: 16 };
// zoomed in (100 px/mm): a press 8 px from a line's end picks that end up, and the saved lines' ends touch (T's)
scale = 100;
for (const w of ["sua", "sinistra", "destra"]) {
  start(tri);
  for (const c of T[w].cuts) drag(c[0], c[1]);
  for (const d of T[w].directions) drag(d[0], d[1], 2);
  const cs = cuts();
  // the cuts as the tool takes them; the directions as saved (drawn here, 2–3 of ~85 are not made: another matter)
  check(cs.length === T[w].cuts.length, `ta.1 ${w}: every cut drawn (${cs.length})`);
  check(cs.every((c) => c.every((p) => near(p, snapToOutline(tri, p), 1e-6) || cs.some((k) => k !== c && onSegment(p, k)))), `ta.1 ${w}: every cut's end on the outline or on a cut (a T)`);
  const p = planSplit(s().doc, { id: "tri", cuts: cs, directions: T[w].directions });
  const satins = p?.doc.objects.filter((o) => o.stitch.type === "satin").length ?? 0;
  // the pieces: printed, not checked. How many there are moves with how far past the outline the cuts end (0.001 to
  // 0.2 mm: sua 17 to 19), the saved lines' ends included: another matter, written on m's bacheca (24/12)
  check(!!p && p.blocked.length === 0, `ta.1 ${w}: 0 pieces blocked (${p?.blocked.length})`);
  console.log(`     ta.1 ${w}: ${satins} pieces (the saved lines: ${today[w]})`);
  if (w === "destra") {
    // cut 6: the line leaves the curl at t = 0.936 (47.774, 50.200); the other curl's edge is at t = 1.104
    const c6 = cs[6];
    check(near(c6[1], [47.774, 50.2], 0.01) && near(c6[0], [46.092, 46.771], 0.01), `ta.2 destra cut 6: its ends where the line meets the outline (${c6.map((q) => q.map((v) => v.toFixed(3)).join(",")).join(" → ")})`);
  }
}

// --- ta.3–ta.6 a rectangle --------------------------------------------------------------------------------------------
scale = 10;
const rect = shapeOf("R", [ring([[0, 0], [20, 0], [20, 10], [0, 10]])]);
start(rect);
drag([4, -1], [6, 11]);
let c = cuts()[0];
check(!!c && near(c[0], [4 + 2 / 12, 0], 1e-9) && near(c[1], [4 + 22 / 12, 10], 1e-9), "ta.3 a slanted cut from outside to outside: its ends where it meets the outline (not straight down to it)");
start(rect);
drag([5, 2], [5, 8]);
c = cuts()[0];
check(!!c && near(c[0], [5, 0], 1e-9) && near(c[1], [5, 10], 1e-9), "ta.4 a line inside, not reaching the outline: the nearest points, as before");
start(rect);
drag([4, -1], [6, 11]);
// NOVAstitch (module m, B57): an end moves only when its line is chosen first: a click on it
toolPointer("m.split", ev("down", [5, 5]));
toolPointer("m.split", ev("up", [5, 5]));
drag([4 + 22 / 12, 10], [7, 11]);
c = cuts()[0];
check(!!c && near(c[0], [4 + 2 / 12, 0], 1e-9) && near(c[1], snapToOutline(rect, [7, 11]), 1e-9), "ta.5 an end dragged out: the nearest point, as before (contract m.10); the other end where it was");
// a T: from outside the bottom edge to just past a vertical cut at x = 10
start(rect);
drag([10, -1], [10, 11]);
drag([3, 5], [10.3, 5]);
c = cuts()[1];
check(!!c && near(c[1], [10, 5], 1e-9), "ta.6 a T drawn just past a cut: it ends on the cut");

// --- ta.8 (0, build .4): destra, the cuts and then the directions drawn at the whole view (10.4 px/mm): the
// directions leave the cuts where they are and nothing is blocked
{
  scale = 100;
  start(tri);
  for (const c of T.destra.cuts) drag(c[0], c[1]);
  const drawnCuts = JSON.stringify(cuts());
  scale = 10.4;
  for (const d of T.destra.directions) drag(d[0], d[1], 2);
  check(JSON.stringify(cuts()) === drawnCuts, "ta.8 destra at 10.4 px/mm: the directions moved no cut");
  const dirs = splitLines().filter((l) => l.kind === "direction").map((l) => l.line);
  const p8 = planSplit(s().doc, { id: "tri", cuts: cuts(), directions: dirs });
  check(!!p8 && p8.blocked.length === 0, `ta.8 destra at 10.4 px/mm, the drawn directions (${dirs.length}): 0 pieces blocked (${p8?.blocked.length})`);
}

// --- ta.7 (0, build .4): a direction drawn with the right button from near a cut's end does not take that end
// (at the whole view, 10 px/mm, the grab of 8 px is 0.8 mm: the tribal's directions moved its cuts, pieces went red)
scale = 10;
start(rect);
drag([10, -1], [10, 11]);
const cutBefore = cuts()[0];
drag([10.3, 0.4], [14, 10], 2);
check(JSON.stringify(cuts()[0]) === JSON.stringify(cutBefore) && splitLines().filter((l) => l.kind === "direction").length === 1, "ta.7 a direction from near a cut's end: the cut stays, the direction is made");
// with the cut chosen first (a click on it), the right button still does not take its end (B51: never)
toolPointer("m.split", ev("down", [10, 5]));
toolPointer("m.split", ev("up", [10, 5]));
drag([10, 10.2], [13, 0], 2);
check(cuts().length === 1 && JSON.stringify(cuts()[0]) === JSON.stringify(cutBefore), "ta.7 …the cut chosen: the right button does not take its end either (B51)");
// the left button takes a cut's end as before
start(rect);
drag([10, -1], [10, 11]);
// NOVAstitch (module m, B57): …only when the cut is chosen first (a click on it); not chosen, a new cut is drawn
drag([10.3, 0.4], [12, 11]);
check(cuts().length === 2 && near(cuts()[0][0], [10, 0]), "ta.7 the left button near a cut's end, the cut not chosen: a new cut (B57)");
start(rect);
drag([10, -1], [10, 11]);
toolPointer("m.split", ev("down", [10, 5]));
toolPointer("m.split", ev("up", [10, 5]));
drag([10.3, 0.4], [12, 0]);
check(cuts().length === 1 && !near(cuts()[0][0], [10, 0]), "ta.7 the left button near a chosen cut's end takes it, as before");
// and the other way round (B51): the left button near a direction's end does not take it, it draws a cut
start(rect);
drag([4, 0.5], [8, 9.5], 2);
const dirBefore = JSON.stringify(splitLines().filter((l) => l.kind === "direction").map((l) => l.line));
drag([4.2, -0.3], [4.2, 11]);
check(JSON.stringify(splitLines().filter((l) => l.kind === "direction").map((l) => l.line)) === dirBefore && cuts().length === 1, "ta.7 the left button near a direction's end: the direction stays, a cut is drawn (B51)");

// --- ta.9 (B51): the three tribals, the cuts and the directions all drawn at the whole view (10.4 px/mm)
for (const w of ["sua", "sinistra", "destra"]) {
  scale = 10.4;
  start(tri);
  for (const c of T[w].cuts) drag(c[0], c[1]);
  const cs9 = JSON.stringify(cuts());
  for (const d of T[w].directions) drag(d[0], d[1], 2);
  check(cuts().length === T[w].cuts.length, `ta.9 ${w} at 10.4 px/mm: every cut drawn (${cuts().length})`);
  check(JSON.stringify(cuts()) === cs9, `ta.9 ${w} at 10.4 px/mm: the directions moved no cut`);
  const dirs = splitLines().filter((l) => l.kind === "direction").map((l) => l.line);
  const p9 = planSplit(s().doc, { id: "tri", cuts: cuts(), directions: dirs });
  check(!!p9 && p9.blocked.length === 0, `ta.9 ${w} at 10.4 px/mm: 0 pieces blocked (${p9?.blocked.length})`);
  console.log(`     ta.9 ${w}: directions made ${dirs.length} of ${T[w].directions.length}, ${p9?.doc.objects.filter((o) => o.stitch.type === "satin").length ?? 0} pieces`);
}

// --- ta.10 (B51, B55): the right button never takes a cut, not even the one offered for a piece that is no column.
// At 4.72 px/mm (the whole view of a 1366 × 768 window) the grab is 1.7 mm: destra's cut 3 takes cut 2's end and
// cut 11 cut 10's (the left button takes a cut's end, contract m.10), a piece is no column, a cut is offered there,
// and the right button drawing direction 20 near it took the offer: a cut made with the direction button
{
  scale = 4.72;
  start(tri);
  for (const c of T.destra.cuts) drag(c[0], c[1]);
  const n = cuts().length;
  for (const d of T.destra.directions) drag(d[0], d[1], 2);
  check(cuts().length === n, `ta.10 destra at 4.72 px/mm: the right button made no cut (${n} → ${cuts().length})`);
}

// the hint says it (0, on B51): each button moves the ends of its own lines; the left one from a direction's end draws a cut
// NOVAstitch (module m, B57): the hint now says how an end is moved (linea-nuova.test, ln.4); the two buttons stay in it
check(itTexts["m.hint.split.shape"].includes("col sinistro un taglio") && itTexts["m.hint.split.shape"].includes("col destro una direzione") && enTexts["m.hint.split.shape"].includes("left button") && enTexts["m.hint.split.shape"].includes("right one"), "ta.7 the hint of «Dividi e dirigi»: what each button draws (it, en)");

off();
done("Dividi e dirigi: i tagli dove la linea incontra il contorno (B44)");
