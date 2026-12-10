// «Dividi e dirigi»: a direction line that counts for nothing (grey: not wholly inside one piece)
// is never left out in silence (Signor Poletti, rev 2028). On «Applica» and on each change of a
// group a note says how many grey direction lines do not count, and they blink on the canvas.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { runCommand } from "../core/commands";
import { setLanguage, t } from "../core/i18n";
import { installSatinTools } from "./install";
import { COLORS, greyBlinkOn, setBlinkClock, splitLines } from "./tools";
import { lineStatus } from "./split";
import { shape } from "./fixtures";
import tribal from "./tribal.json";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("en");
const off = installSatinTools();
// the blink's clock stands still where the test puts it
let now = 1000;
setBlinkClock(() => now);
const ev = (kind: ToolPointerEvent["kind"], p: Vec2, o: Partial<ToolPointerEvent> = {}): ToolPointerEvent => ({ kind, p, button: 0, shift: false, alt: false, ctrl: false, scale: 10, ...o });
const drag = (a: Vec2, b: Vec2, o: Partial<ToolPointerEvent> = {}) => {
  toolPointer("m.split", ev("down", a, o));
  toolPointer("m.split", ev("move", b, o));
  toolPointer("m.split", ev("up", b, o));
};
const toasts = () => s().toasts.map((x) => x.text);
const greyNote = (n: number) => t(n === 1 ? "m.split.greyDirection" : "m.split.greyDirections", { n });
function strokes(): string[] {
  const log: string[] = [];
  const ctx = new Proxy({ strokeStyle: "", fillStyle: "", lineWidth: 1, globalAlpha: 1 } as Record<string, unknown>, {
    get: (o, k) => (k in o ? o[k as string] : k === "stroke" ? () => log.push(String(o.strokeStyle)) : () => {}),
    set: (o, k, v) => ((o[k as string] = v), true),
  });
  drawCanvasLayers(ctx as unknown as CanvasRenderingContext2D, { scale: 10, ox: 0, oy: 0 }, "over");
  return log;
}
const rect = (id: string): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths: [{ closed: true, nodes: ([[0, 0], [30, 0], [30, 10], [0, 10]] as Vec2[]).map((p) => ({ p })) }],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
function start(objects: DesignObject[], sel: string): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().set({ selection: [sel], toasts: [] } as never);
  s().setTool("m.split" as never);
  activateDrawingTool("select");
  activateDrawingTool("m.split");
}

// --- a direction inside one piece: no note -------------------------------------------------
start([rect("R")], "R");
drag([10, 0.1], [10, 9.9]); // a cut at x = 10
drag([5, 0.1], [5, 9.9], { button: 2 }); // a direction in the left piece
drag([20, 0.1], [20, 9.9], { button: 2 }); // and one in the right piece
check(toolKey("m.split", "Enter") && (doc().nova?.splitGroups ?? []).length === 1, "two pieces made, each with its direction");
check(!toasts().some((x) => x.includes("grey direction")), `every direction counts: no note on the grey lines (${JSON.stringify(toasts())})`);

// --- a direction across the cut (two pieces): grey, said and blinking -----------------------
start([rect("R2")], "R2");
drag([10, 0.1], [10, 9.9]);
drag([5, 0.1], [5, 9.9], { button: 2 });
drag([20, 0.1], [20, 9.9], { button: 2 });
drag([8, 0.1], [12, 9.9], { button: 2 }); // across the cut: in the shape, in two pieces
check(splitLines().length === 4, "the direction across the cut is drawn (it does not leave the shape)");
check(!lineStatus(rect("R2"), { cuts: [[[10, 0], [10, 10]]], directions: [[[8, 0], [12, 10]]] }).directions[0], "it counts for nothing: grey (rev 1851)");
check(toolKey("m.split", "Enter") && (doc().nova?.splitGroups ?? []).length === 1, "«Applica» makes the group all the same");
check(toasts().includes(greyNote(1)), `«Applica» says it: «${greyNote(1)}» (${JSON.stringify(toasts())})`);
check(greyBlinkOn(), "the grey direction blinks after the note, bright first");
check(strokes().includes(COLORS.greyBlink), "on the canvas the grey direction is drawn in its blink colour");
now += 350;
check(!greyBlinkOn() && !strokes().includes(COLORS.greyBlink) && strokes().includes(COLORS.invalid), "…then plain grey (it blinks)");
now += 300;
check(greyBlinkOn(), "…then bright again");
now += 5000;
check(!greyBlinkOn() && !strokes().includes(COLORS.greyBlink) && strokes().includes(COLORS.invalid), "the blink ends after a while: the line stays grey");

// --- the tribal: its 8 ends put back on the true outline (rev 2035), no direction grey any more --
type Set = { cuts: Vec2[][]; directions: Vec2[][] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set; sinistra: Set; destra: Set };
const TRI: DesignObject = { ...shape("tri", []), paths: T.paths, id: "tri" };
start([TRI], "tri");
for (const name of ["sua", "sinistra", "destra"] as const) {
  const set = T[name];
  const grey = lineStatus(TRI, { cuts: set.cuts as never, directions: set.directions as never }).directions.filter((v) => !v).length;
  check(grey === 0, `tribal «${name}»: none of its ${set.directions.length} directions grey (${grey})`);
}
runCommand("m.split.apply", { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions });
const g = (doc().nova?.splitGroups ?? [])[0];
check(!!g && g.rungs.length === 84, "the group keeps all 84 directions");
s().set({ selection: [g.pieceIds[0]], toasts: [] } as never);
activateDrawingTool("select");
activateDrawingTool("m.split");
check(toolKey("m.split", "Backspace"), "a change of the group (the last direction taken away)");
check(!toasts().some((x) => Array.from({ length: 84 }, (_, i) => greyNote(i + 1)).includes(x)), `no grey note on the change (${JSON.stringify(toasts())})`);
check(!strokes().includes(COLORS.greyBlink), "nothing blinks");

setBlinkClock();
off();
done("grigie");
