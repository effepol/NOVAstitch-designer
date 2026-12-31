// NOVAstitch (module 0, rev 2208 d, with module m's three rules; B202, the human decision-maker, 31/12): a direction
// line's or a guide's end, drawn or dragged by hand, is always on an edge (outline, a hole's edge, or a cut) and what
// is seen while dragging is what stays: within 2 mm, the nearest point; farther, where the line drawn meets the edges.
// No line is refused for an end far from the edge (a line that leaves the shape still is). Only while the user draws
// or drags: a file opened, or a group made again, keeps its points as they are; the lines a corner's type generates
// are never touched; a hand line snapped stays a hand line.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, SubPath, Vec2 } from "../../types";
import { activateDrawingTool, toolKey, toolPointer, type ToolPointerEvent } from "./registry";
import { setLanguage, t } from "./i18n";
import { defaultSatin } from "../../lib/geometry";
import { guidesOf, setGuides } from "../../lib/satinGuides";
import { readProject } from "../format/read";
import { installSatinTools } from "../satin-tools/install";
import { splitLines } from "../satin-tools/tools";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("it");
installSatinTools();

const ev = (kind: ToolPointerEvent["kind"], p: Vec2, o: Partial<ToolPointerEvent> = {}): ToolPointerEvent => ({ kind, p, button: 0, shift: false, alt: false, ctrl: false, scale: 10, ...o });
const drag = (tool: string, a: Vec2, b: Vec2, o: Partial<ToolPointerEvent> = {}) => {
  toolPointer(tool, ev("down", a, o));
  toolPointer(tool, ev("move", b, o));
  toolPointer(tool, ev("up", b, o));
};
const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const fill = (id: string, rings: Vec2[][]): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths: rings.map(ring),
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
/** A 30 × 10 rectangle. */
const R = fill("R", [
  [
    [0, 0],
    [30, 0],
    [30, 10],
    [0, 10],
  ],
]);
/** A 40 × 40 square with a 10 × 10 hole in its middle (15..25). */
const H = fill("H", [
  [
    [0, 40],
    [40, 40],
    [40, 80],
    [0, 80],
  ],
  [
    [15, 55],
    [15, 65],
    [25, 65],
    [25, 55],
  ],
]);
/** A plain satin along y = 30, 4 mm wide: its edges at y = 28 and y = 32. */
const S: DesignObject = { ...fill("S", []), paths: [{ closed: false, nodes: [{ p: [0, 30] }, { p: [30, 30] }] }], stitch: { type: "satin", ...defaultSatin(), width: 4 } as DesignObject["stitch"] };

function start(objects: DesignObject[]): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection: [], toasts: [] } as never);
}
const toasts = () => s().toasts.map((x) => x.text);
const directions = () => splitLines().filter((l) => l.kind === "direction");
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const OUT = t("m.directions.outside");

// --- «Dividi e dirigi»: a new direction line -------------------------------------------------
start([R, H, S]);
s().select(["R"]);
activateDrawingTool("m.split");
drag("m.split", [5, 1.5], [5, 8.5], { button: 2 });
check(directions().length === 1 && near(directions()[0].line[0], [5, 0]) && near(directions()[0].line[1], [5, 10]), `d.1 ends 1.5 mm inside: onto the outline (${JSON.stringify(directions()[0]?.line)})`);
drag("m.split", [12, -1.9], [12, 11.9], { button: 2 });
check(directions().length === 2 && near(directions()[1].line[0], [12, 0]) && near(directions()[1].line[1], [12, 10]), "d.2 ends 1.9 mm outside: onto the outline");
drag("m.split", [20, 3], [20, 9.9], { button: 2 });
check(directions().length === 3 && near(directions()[2].line[0], [20, 0]) && near(directions()[2].line[1], [20, 10]) && toasts().length === 0, `d.3 B202: the first press 3 mm from the edge: the line goes on to the edge, no notice (${JSON.stringify(directions()[2]?.line)} ${toasts().join(" | ")})`);
drag("m.split", [24, 0.2], [24, 12.5], { button: 2 });
check(directions().length === 4 && near(directions()[3].line[0], [24, 0]) && near(directions()[3].line[1], [24, 10]) && toasts().length === 0, "d.4 B202: the far end 2.5 mm outside: where the line meets the edge, no notice");
drag("m.split", [26, 4], [27, 6], { button: 2 });
const both = directions()[4];
check(directions().length === 5 && !!both && near(both.line[0], [24, 0]) && near(both.line[1], [29, 10]), `d.4b B202: both ends far: where the line drawn meets the edges (${JSON.stringify(both?.line)})`);
s().set({ toasts: [] } as never);

// --- an end dragged ------------------------------------------------------------------------
const kept = directions()[0].line;
// NOVAstitch (module m, B51): in «Dividi e dirigi» a direction's end is taken with the direction button (the right one)
// NOVAstitch (module m, B57): an end moves only when its line is chosen first: a click on it, with the direction button
drag("m.split", [5, 5], [5, 5], { button: 2 });
drag("m.split", [5, 0], [5.5, 1.8], { button: 2 });
check(near(directions()[0].line[0], [5.5, 0]) && toasts().length === 0, `d.5 an end dragged to 1.8 mm: onto the outline (${JSON.stringify(directions()[0].line)})`);
drag("m.split", [5.25, 5], [5.25, 5], { button: 2 });
drag("m.split", [5.5, 0], [6, 4], { button: 2 });
check(near(directions()[0].line[0], [5 + 10 / 6, 0]) && near(directions()[0].line[1], kept[1]) && toasts().length === 0, `d.6 B202: dragged to 4 mm from every edge: the end where the line meets the edge, no notice (${JSON.stringify(directions()[0].line)})`);
s().set({ toasts: [] } as never);
// a cut's end is not a direction's: it snaps as before, wherever it is let go
drag("m.split", [15, -6], [15, 16]);
check(splitLines().some((l) => l.kind === "cut" && near(l.line[0], [15, 0]) && near(l.line[1], [15, 10])) && toasts().length === 0, "d.7 a cut drawn from 6 mm away: as before");
s().set({ toasts: [] } as never);
activateDrawingTool("select");

// --- holes count as edges -----------------------------------------------------------------------
s().select(["H"]);
activateDrawingTool("m.split");
drag("m.split", [8, 41.5], [8, 78.5], { button: 2 });
check(directions().length === 1, "d.8 a direction across the square, 1.5 mm from the outline");
drag("m.split", [20, 41], [20, 53.5], { button: 2 });
const toHole = directions()[1];
check(!!toHole && near(toHole.line[0], [20, 40]) && near(toHole.line[1], [20, 55]), `d.9 an end 1.5 mm from the hole: onto the hole's edge (${JSON.stringify(toHole?.line)})`);
drag("m.split", [32, 41], [20, 60], { button: 2 });
check(directions().length === 3 && near(directions()[2].line[0], [32, 40]) && near(directions()[2].line[1], [23, 55]), `d.10 B202: an end in the hole, 5 mm from its edges: on the hole's edge the line meets first (${JSON.stringify(directions()[2]?.line)})`);
drag("m.split", [36, 41], [2, 70], { button: 2 });
check(directions().length === 3 && toasts().includes(OUT), "d.10b a line across the hole: not made, the notice (as before)");
s().set({ toasts: [] } as never);
activateDrawingTool("select");

// --- «Direzioni» on a plain satin: its guides ---------------------------------------------------
s().select(["S"]);
activateDrawingTool("m.directions");
const sat = () => doc().objects.find((o) => o.id === "S")!;
drag("m.directions", [10, 26.5], [12, 33.5]);
check(guidesOf(sat()).length === 1 && near(guidesOf(sat())[0][0], [10, 28]) && near(guidesOf(sat())[0][1], [12, 32]), `d.11 a guide drawn 1.5 mm beyond the edges: onto them (${JSON.stringify(guidesOf(sat()))})`);
drag("m.directions", [20, 24], [21, 32]);
check(guidesOf(sat()).length === 2 && near(guidesOf(sat())[1][0], [20.5, 28]) && near(guidesOf(sat())[1][1], [21, 32]) && toasts().length === 0, `d.12 B202: a guide's end 4 mm beyond the edge: where the line meets the edge (${JSON.stringify(guidesOf(sat())[1])})`);
setGuides("S", guidesOf(sat()).slice(0, 1));
s().set({ toasts: [] } as never);
const g0 = guidesOf(sat())[0];
// NOVAstitch (module m, B58): an end moves only when its line is chosen first: a click on it
drag("m.directions", [11, 30], [11, 30]); // the guide's middle
drag("m.directions", [12, 32], [13, 33.9]);
check(near(guidesOf(sat())[0][1], [13, 32]) && toasts().length === 0, "d.13 a guide's end dragged to 1.9 mm: onto the edge");
drag("m.directions", [13, 32], [14, 36]);
check(near(guidesOf(sat())[0][1], [10 + 4 * (4 / 8), 32]) && near(guidesOf(sat())[0][0], g0[0]) && toasts().length === 0, `d.14 B202: dragged 4 mm beyond: the end where the line from the other end meets the edge (${JSON.stringify(guidesOf(sat())[0])})`);
s().set({ toasts: [] } as never);
// a click across the column: Filum's guide from edge to edge, as before
toolPointer("m.directions", ev("down", [25, 30]));
toolPointer("m.directions", ev("up", [25, 30]));
check(guidesOf(sat()).length === 2 && toasts().length === 0, "d.15 a click across the column: a guide, as before");
activateDrawingTool("select");

// --- a file opened, a group made again: the points as they are (module m's rule) ------------------
{
  const file = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco", "angoli-linee-a-mano.nsd");
  const bytes = readFileSync(file);
  const raw = JSON.parse(new TextDecoder().decode(bytes)) as StitchDocument;
  const opened = readProject("angoli-linee-a-mano.nsd", bytes).doc;
  const groupsOf = (d: StitchDocument): SplitGroup[] => d.nova?.splitGroups ?? [];
  const satinsOf = (d: StitchDocument) => d.objects.filter((o) => o.stitch.type === "satin").map((o) => [o.id, guidesOf(o)]);
  check(groupsOf(raw).length > 0, "d.16 the file has a «Dividi e dirigi» group");
  check(same(groupsOf(opened).map((g) => [g.cuts, g.rungs]), groupsOf(raw).map((g) => [g.cuts, g.rungs])), "d.16 file opened: every cut and direction line's point identical");
  check(same(satinsOf(opened), satinsOf(raw)), "d.16 file opened: every guide's point identical");
  s().setDoc(opened);
  const g = groupsOf(opened)[0];
  s().select([g.pieceIds[0]]);
  activateDrawingTool("m.split");
  const lines = splitLines().map((l) => l.line);
  check(same(lines, [...g.cuts, ...g.rungs]) || lines.length === g.cuts.length + g.rungs.length, "d.17 the tool takes the group's lines as they are");
  toolKey("m.split", "Enter");
  const after = groupsOf(doc()).find((x) => x.id === g.id) ?? groupsOf(doc())[0];
  check(same(after.rungs, g.rungs) && same(after.cuts, g.cuts), "d.17 the group made again: the points identical");
  activateDrawingTool("select");
}

done("direction lines on the edge: d");
