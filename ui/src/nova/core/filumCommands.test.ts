// Filum's actions as named commands (module 0 for module p, the human decision-maker, 05/12), PR 0-B. For every
// command: one undo step, one undo gives the design back as it was, and the same design as today's
// action from the panel or the tool. A request that cannot be done throws a CommandError (code, field,
// reason) and leaves the design and the undo steps as they were. Then isDragging (dragging.ts) and the
// new design by command (newDesignCommand.ts).

import { check, done } from "./testkit";
import { useStore, emptyDoc } from "../../store";
import { defaultStitch, objectBounds, rotateAbout, scaleAbout, translateMat } from "../../lib/geometry";
import { mirrorSelection } from "../../lib/arrange";
import { allStitchStyles, withStyle } from "../../components/StitchPanel";
import { transformObjects } from "../../components/TransformPanel";
import type { StitchDocument } from "../../types";
import { CommandError, getCommand, runCommand } from "./commands";
import { deleteReport, installFilumCommands } from "./filumCommands";
import { blankObject, shapeToolObject } from "./filumObjects";
import { holdDrag, isDragging, registerDragProbe } from "./dragging";
import { newDesignByCommand } from "./newDesignCommand";
import { on } from "./events";
import { setLanguage } from "./i18n";

setLanguage("it");
const off = installFilumCommands();
const IDS = ["0.shape.add", "0.transform", "0.stitch.style", "0.stitch.set", "0.objects.delete", "0.objects.duplicate", "0.object.setThread", "0.doc.new"];
check(IDS.every((id) => !!getCommand(id)), "the eight commands are registered");

const S = () => useStore.getState();
const json = (d: StitchDocument) => JSON.stringify(d);

// a design with a thread, a square (fill), an open line (running), a locked circle
function start(): StitchDocument {
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const sq = blankObject(d0, [shapeToolObject("rect", { x: 10, y: 10, w: 30, h: 30 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path], defaultStitch("fill"), "Quadrato", "t1", "sq");
  const d1 = { ...d0, objects: [sq] };
  const ln = blankObject(d1, [{ closed: false, nodes: [{ p: [0, 60] }, { p: [50, 60] }] }], defaultStitch("running"), "Linea", "t1", "ln");
  const d2 = { ...d1, objects: [sq, ln] };
  const ci = { ...blankObject(d2, [shapeToolObject("ellipse", { x: 60, y: 10, w: 20, h: 20 }, { kind: "rect", radius: 0, sides: 6, inner: 0.5 }).path], defaultStitch("fill"), "Cerchio", "t1", "ci"), locked: true };
  return { ...d2, objects: [sq, ln, ci] };
}
function reset(doc: StitchDocument = start()) {
  S().setDoc(doc, { history: false });
  S().set({ past: [], future: [], selection: [] });
  return S().doc;
}
/** Today's action, then the command, from the same design: the two designs, and the command's undo. */
function compare(label: string, ui: () => void, id: string, params: unknown, from?: StitchDocument, norm: (d: StitchDocument) => string = json) {
  const d0 = reset(from);
  ui();
  const a = S().doc;
  reset(from);
  const before = S().doc;
  runCommand(id, params);
  const b = S().doc;
  check(S().past.length === 1, `${label}: one undo step`);
  check(norm(a) === norm(b), `${label}: the same design as today's action`);
  S().undo();
  check(json(S().doc) === json(before) && json(before) === json(d0), `${label}: one undo gives the design back`);
}
function refused(label: string, id: string, params: unknown, code: string, field?: string, reason?: string) {
  const d0 = reset();
  let e: unknown = null;
  try {
    runCommand(id, params);
  } catch (x) {
    e = x;
  }
  const ok = e instanceof CommandError && e.code === code && (field === undefined || e.field === field) && (reason === undefined || e.message === reason);
  check(ok, `${label}: refused (${e instanceof CommandError ? `${e.code} ${e.field} «${e.message}»` : String(e)})`);
  check(S().doc === d0 && S().past.length === 0, `${label}: the design and the undo steps as they were`);
}

// 1 0.shape.add: the shape tool's object (Canvas: shapeToolObject, blankObject, addObjects)
const so = { kind: "rect" as const, radius: 0, sides: 6, inner: 0.5 };
compare(
  "1 0.shape.add rectangle",
  () => {
    const { path, name } = shapeToolObject("rect", { x: 5, y: 5, w: 30, h: 30 }, so);
    S().addObjects([blankObject(S().doc, [path], defaultStitch("fill"), name, "t1", "new")]);
  },
  "0.shape.add",
  { id: "new", kind: "rect", x: 5, y: 5, w: 30, h: 30 },
);
check(S().doc.objects.length === 3, "(undone)");
reset();
runCommand("0.shape.add", { id: "q", kind: "rect", x: 5, y: 5, w: 30, h: 30 });
const q = S().doc.objects.find((o) => o.id === "q")!;
check(q.name === "Rettangolo 1" && q.stitch.type === "fill" && q.thread === "t1" && q.paths[0].closed, "a rectangle: «Rettangolo 1», fill, the first thread, closed");
compare(
  "0.shape.add ellipse",
  () => {
    const { path, name } = shapeToolObject("ellipse", { x: 0, y: 0, w: 20, h: 10 }, so);
    S().addObjects([blankObject(S().doc, [path], defaultStitch("fill"), name, "t1", "e")]);
  },
  "0.shape.add",
  { id: "e", kind: "ellipse", x: 0, y: 0, w: 20, h: 10 },
);
compare(
  "0.shape.add star",
  () => {
    const { path, name } = shapeToolObject("rect", { x: 0, y: 0, w: 20, h: 20 }, { kind: "star", radius: 0, sides: 5, inner: 0.4 });
    S().addObjects([blankObject(S().doc, [path], defaultStitch("fill"), name, "t1", "s")]);
  },
  "0.shape.add",
  { id: "s", kind: "star", x: 0, y: 0, w: 20, h: 20, sides: 5, inner: 0.4 },
);
compare(
  "0.shape.add open path (the pen: running stitch)",
  () => S().addObjects([blankObject(S().doc, [{ closed: false, nodes: [{ p: [0, 0] }, { p: [10, 5] }] }], defaultStitch("running"), "Punto dritto", "t1", "p")]),
  "0.shape.add",
  { id: "p", kind: "path", nodes: [[0, 0], [10, 5]] },
);
// no thread: the tools' «Cherry» goes into the same undo step (today ensureThread adds it outside the step)
const bare = { ...emptyDoc() } as StitchDocument;
reset(bare);
runCommand("0.shape.add", { id: "c", kind: "rect", x: 0, y: 0, w: 10, h: 10 });
const ch = S().doc.threads[0];
check(S().past.length === 1 && ch?.name === "Cherry" && ch.color === "#b3203a" && S().doc.objects[0].thread === ch.id, "a design without threads: «Cherry», in the same step");
S().undo();
check(S().doc.threads.length === 0 && S().doc.objects.length === 0, "one undo takes the object and the thread away");
refused("too small", "0.shape.add", { id: "z", kind: "rect", x: 0, y: 0, w: 0.3, h: 10 }, "bad_shape", "w", "La forma deve misurare più di 0,5 mm per lato");
refused("an id in use", "0.shape.add", { id: "sq", kind: "rect", x: 0, y: 0, w: 10, h: 10 }, "id_taken", "id");
refused("a fill on an open path", "0.shape.add", { id: "z", kind: "path", nodes: [[0, 0], [5, 5]], stitch: "fill" }, "bad_shape", "stitch");
refused("an unknown thread", "0.shape.add", { id: "z", kind: "rect", x: 0, y: 0, w: 10, h: 10, thread: "nope" }, "not_found", "thread");

// 2 0.transform: the Transform panel (transformObjects) and its mirror buttons (mirrorSelection)
const box = (d: StitchDocument, id: string) => objectBounds(d.objects.find((o) => o.id === id)!)!;
const b0 = box(start(), "sq");
const c0: [number, number] = [b0.x + b0.w / 2, b0.y + b0.h / 2];
compare("2 0.transform scale −20 %", () => S().commit((d) => transformObjects(d, ["sq"], scaleAbout(0.8, 0.8, c0[0], c0[1]))), "0.transform", { ids: ["sq"], scale: [0.8, 0.8] });
reset();
runCommand("0.transform", { ids: ["sq"], scale: [0.8, 0.8] });
const b1 = box(S().doc, "sq");
check(Math.abs(b1.w - b0.w * 0.8) < 1e-6 && Math.abs(b1.x + b1.w / 2 - c0[0]) < 1e-6, "20 % smaller, about its middle (the panel's default point)");
compare("0.transform rotate 15°", () => S().commit((d) => transformObjects(d, ["sq"], rotateAbout(15, c0[0], c0[1]), 15)), "0.transform", { ids: ["sq"], rotate: 15 });
compare("0.transform move", () => S().commit((d) => transformObjects(d, ["sq", "ln"], translateMat(3, -2))), "0.transform", { ids: ["sq", "ln"], move: [3, -2] });
compare(
  "0.transform mirror",
  () => {
    S().select(["sq", "ln"]);
    mirrorSelection("h");
  },
  "0.transform",
  { ids: ["sq", "ln"], mirror: "h" },
);
reset();
runCommand("0.transform", { ids: ["sq", "ci"], move: [5, 0] });
check(box(S().doc, "ci").x === box(start(), "ci").x && box(S().doc, "sq").x === b0.x + 5, "a locked object stays where it is, as in the panel");
refused("all locked", "0.transform", { ids: ["ci"], move: [5, 0] }, "locked", "ids", "«Cerchio 1» è bloccato");
refused("two at once", "0.transform", { ids: ["sq"], move: [1, 1], rotate: 5 }, "bad_params");
refused("scale zero", "0.transform", { ids: ["sq"], scale: [0, 1] }, "bad_params", "scale");
refused("a missing object", "0.transform", { ids: ["nope"], move: [1, 1] }, "not_found", "ids", "Nel disegno non c'è l'oggetto «nope»");

// 3 0.stitch.style: the style cards (withStyle, the picker with several objects)
const style = (id: string) => allStitchStyles().find((s) => s.id === id)!;
compare("3 0.stitch.style satin", () => S().commit((d) => withStyle(d, new Set(["sq"]), style("satin"))), "0.stitch.style", { ids: ["sq"], style: "satin" });
reset();
runCommand("0.stitch.style", { ids: ["sq"], style: "satin" });
check(S().doc.objects.find((o) => o.id === "sq")!.stitch.type === "satin", "the square is satin");
compare("0.stitch.style triple on the line", () => S().commit((d) => withStyle(d, new Set(["ln"]), style("triple"))), "0.stitch.style", { ids: ["ln"], style: "triple" });
refused("a fill style on an open line", "0.stitch.style", { ids: ["ln"], style: "tatami" }, "not_applicable", "style");
refused("an unknown style", "0.stitch.style", { ids: ["sq"], style: "nope" }, "unknown_style", "style");
refused("shading (panel only)", "0.stitch.style", { ids: ["sq"], style: "shading" }, "not_supported", "style");

// 4 0.stitch.set: the stitch panel's values (updateStitch), within the table of limits
compare("4 0.stitch.set", () => S().updateStitch(["sq"], { rowSpacing: 0.3, angle: 30 }), "0.stitch.set", { ids: ["sq"], patch: { rowSpacing: 0.3, angle: 30 } });
refused("a value out of its limits", "0.stitch.set", { ids: ["sq"], patch: { rowSpacing: 2 } }, "out_of_range", "rowSpacing", "rowSpacing: 2 mm è sopra il massimo, 1.2 mm");
refused("the type (it goes by style)", "0.stitch.set", { ids: ["sq"], patch: { type: "satin" } }, "bad_params", "patch");
// phase 2 (module p, 06/12): values the objects already have change nothing, and leave no undo step
reset();
const sameSq = (start().objects.find((o) => o.id === "sq")!.stitch as unknown as Record<string, unknown>);
const sameKey = Object.keys(sameSq).find((k) => k !== "type" && typeof sameSq[k] === "number")!;
runCommand("0.stitch.set", { ids: ["sq"], patch: { [sameKey]: sameSq[sameKey] } });
check(S().past.length === 0 && json(S().doc) === json(start()), "0.stitch.set with the values the object has: no undo step");
runCommand("0.stitch.set", { ids: ["sq"], patch: { rowSpacing: 0.3 } });
runCommand("0.stitch.set", { ids: ["sq"], patch: { rowSpacing: 0.3 } });
check(S().past.length === 1, "the same values twice: one undo step");

// 5 0.objects.delete: Delete (deleteSelection), locked objects stay
compare(
  "5 0.objects.delete",
  () => {
    S().select(["sq", "ci"]);
    S().deleteSelection();
  },
  "0.objects.delete",
  { ids: ["sq", "ci"] },
);
reset();
runCommand("0.objects.delete", { ids: ["sq", "ci"] });
check(S().doc.objects.map((o) => o.id).join() === "ln,ci", "the square goes, the locked circle stays");
// phase 2 (module p, 06/12): how many were skipped, said before the step
check(JSON.stringify(deleteReport(start(), ["sq", "ci"])) === JSON.stringify({ deleted: ["sq"], skipped: ["ci"] }), "the report: the square deleted, the locked circle skipped");
check(JSON.stringify(deleteReport(start(), ["sq", "ln"])) === JSON.stringify({ deleted: ["sq", "ln"], skipped: [] }), "nothing locked: nothing skipped");
reset();
refused("all locked", "0.objects.delete", { ids: ["ci"] }, "locked", "ids");

// 6 0.objects.duplicate: Duplicate (duplicateSelection); the copies have new ids
const noIds = (d: StitchDocument) => JSON.stringify({ ...d, objects: d.objects.map((o) => ({ ...o, id: "" })) });
compare(
  "6 0.objects.duplicate",
  () => {
    S().select(["sq"]);
    S().duplicateSelection();
  },
  "0.objects.duplicate",
  { ids: ["sq"] },
  undefined,
  noIds,
);
reset();
runCommand("0.objects.duplicate", { ids: ["sq"] });
const added = S().doc.objects.filter((o) => !start().objects.some((x) => x.id === o.id));
check(added.length === 1 && added[0].name === "Quadrato 1 copy", "the copy is the one object the step added (how the bridge finds it)");

// 7 0.object.setThread: a thread of the design, or a colour (ensureThread), in one step
compare("7 0.object.setThread (a thread)", () => S().updateObject("sq", { thread: "t1" }), "0.object.setThread", { ids: ["sq"], thread: "t1" });
reset();
runCommand("0.object.setThread", { ids: ["sq", "ln"], color: "#00AA00", name: "Verde" });
const green = S().doc.threads.find((x) => x.color === "#00AA00");
check(S().past.length === 1 && green?.name === "Verde" && S().doc.objects.filter((o) => o.thread === green.id).length === 2, "a new colour: a new thread and the objects on it, one step");
S().undo();
check(json(S().doc) === json(start()), "one undo takes both away");
reset();
runCommand("0.object.setThread", { ids: ["sq"], color: "#CC0000" });
check(S().doc.threads.length === 1 && S().doc.objects[0].thread === "t1", "a colour the design has: its thread (as ensureThread)");
refused("a bad colour", "0.object.setThread", { ids: ["sq"], color: "red" }, "bad_params", "color");
refused("neither thread nor colour", "0.object.setThread", { ids: ["sq"] }, "bad_params", "thread");

// 8 0.doc.new: one undo step, after the program's confirmation; the old file is let go
reset();
S().set({ filePath: "/tmp/Stemma.nsd", saved: false });
let loaded: unknown = "none";
const offLoaded = on("doc.loaded", (p) => (loaded = p.path));
check(newDesignByCommand(() => false) === false && S().doc.objects.length === 3 && S().past.length === 0 && loaded === "none", "8 the user keeps the design: nothing changes");
check(newDesignByCommand(() => true) === true && S().doc.objects.length === 0 && S().past.length === 1, "a new design, one undo step");
check(S().filePath === null && loaded === null, "the new design is not the old file (filePath, and module a's source by doc.loaded)");
S().undo();
check(json(S().doc) === json(start()), "Ctrl Z brings the design before back");
offLoaded();

// 9 isDragging: the canvas's drags, a slider held, a drag transform
reset();
check(!isDragging(), "9 nothing dragged");
const release = holdDrag();
check(isDragging(), "a slider held");
release();
release();
check(!isDragging(), "let go (once, however often it is called)");
let dragging = true;
const offProbe = registerDragProbe(() => dragging);
check(isDragging(), "a drag on the canvas");
dragging = false;
check(!isDragging(), "the drag ended");
offProbe();
S().set({ live: { ids: ["sq"], m: [1, 0, 0, 1, 0, 0] } });
check(isDragging(), "a drag transform");
S().set({ live: null });

off();
check(!getCommand("0.shape.add"), "the commands go with their install");
done("filumCommands");
