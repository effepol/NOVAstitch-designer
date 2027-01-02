// Three hooks in the registry (module 0; contract 03/12, «m parte 3»: answers to modules m and b),
// for Split and direct and the S/E handles of groups. Nothing of Filum changes when no module uses them.
// 1. Double click on an object with Select: a module may answer; then Filum does not switch to Nodes.
// 2. After an SVG import: a module's step gets the imported objects and may return them changed.
// 3. Dragging on a canvas layer: onDrag gets start, move and end (mm, with the view); a layer that takes
//    the start keeps the drag to the release, and Filum does not move the selection.
// 4. After an edit that adds, removes or moves objects: a module's pass may change the document, inside
//    the same undo step (one Undo goes back to before both).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc, liveCheckpoint, useStore } from "../../store";
import {
  layerClick,
  layerDragEnd,
  layerDragStart,
  layerDragTo,
  layerDragging,
  layerHit,
  objectDoubleClick,
  editChange,
  registerCanvasLayer,
  registerEditPass,
  runEditPasses,
  registerImportStep,
  registerObjectDoubleClick,
  runImportSteps,
} from "./registry";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const obj = (id: string): DesignObject => ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const view = { scale: 4, ox: 0, oy: 0 };
const canvas = src("canvas", "Canvas.tsx");

// --- 1. double click
const o = obj("a");
check(!objectDoubleClick(o, [1, 1]), "no module: nobody answers, Filum switches to Nodes as today");
const asked: string[] = [];
const offDbl = registerObjectDoubleClick({ id: "test.dbl", module: "test", onDoubleClick: (x, p) => (asked.push(`${x.id}@${p.join(",")}`), x.id === "a") });
check(objectDoubleClick(o, [2, 3]) && asked.join() === "a@2,3", "a test module answers the double click on its object (with the point)");
check(!objectDoubleClick(obj("b"), [0, 0]), "on another object it does not answer: Filum's");
const offBroken = registerObjectDoubleClick({ id: "test.broken", module: "test", order: -1, onDoubleClick: () => { throw new Error("x"); } });
check(objectDoubleClick(o, [0, 0]), "a module that fails is skipped, the next one answers");
offBroken();
offDbl();
// B148: the clicks counted by the canvas (clicksRef), not the browser's pointerdown detail
check(/if \(clicksRef\.current === 2\) \{\s*\n\s*\/\/[^\n]*\n\s*if \(objectDoubleClick\(hit, p\)\) return;\s*\n\s*if \(hit\.text\) s\.set\(\{ editingText: hit\.text\.group \}\);\s*\n\s*else s\.setTool\("node"\);/.test(canvas), "the canvas asks the modules before opening Nodes (or the lettering)");

// --- 2. after an import
const doc: StitchDocument = { ...emptyDoc(), objects: [obj("p1"), obj("p2")] };
const same = runImportSteps(doc.objects, { format: "svg", doc });
check(same === doc.objects, "no step: the imported objects as today");
const offStep = registerImportStep({ id: "test.split", module: "test", step: (objs, info) => (info.format === "svg" ? objs.flatMap((x) => [{ ...x, id: `${x.id}.1` }, { ...x, id: `${x.id}.2` }]) : objs) });
const offNone = registerImportStep({ id: "test.none", module: "test", order: 5, step: () => undefined });
const offFail = registerImportStep({ id: "test.fail", module: "test", order: 6, step: () => { throw new Error("x"); } });
const split = runImportSteps(doc.objects, { format: "svg", doc });
check(split.map((x) => x.id).join() === "p1.1,p1.2,p2.1,p2.2", "an SVG import goes through the registered step (each part an object)");
offStep();
offNone();
offFail();
check(runImportSteps(doc.objects, { format: "svg", doc }) === doc.objects, "steps removed: as today");
const actions = src("lib", "actions.ts");
check(/doc = await withSvgTexts\(r\.document, r\.texts \?\? \[\]\);\s*\n\s*\/\/[^\n]*\n\s*doc = \{ \.\.\.doc, objects: runImportSteps\(doc\.objects, \{ format: "svg", doc \}\) \};/.test(actions), "the SVG import (lib/actions.ts) runs the steps right after reading the file");

// --- 3. dragging on a layer
const got: string[] = [];
const handle: Vec2 = [10, 10];
const near = (p: Vec2, tol: number) => Math.hypot(p[0] - handle[0], p[1] - handle[1]) <= tol;
const offLayer = registerCanvasLayer({
  id: "test.handles",
  module: "test",
  draw: () => {},
  hit: (p, info) => near(p, info.tol),
  onDrag: (e) => {
    got.push(`${e.kind}@${e.p.map((v) => v.toFixed(1)).join(",")}`);
    return e.kind === "start" ? near(e.p, e.info.tol) : undefined;
  },
});
check(layerHit([10.5, 10], view)?.id === "test.handles", "a layer with onDrag (no onClick) takes the press on what it draws");
check(!layerClick([10.5, 10], view, 0, 0), "a plain click on it is not taken (only drags): it goes back to Filum");
check(layerDragStart([10.5, 10], view) && layerDragging(), "the drag starts on the handle: the layer takes it");
layerDragTo([20, 15], view);
layerDragTo([25, 18], view);
layerDragEnd([30, 20], view);
check(got.join(" ") === "start@10.5,10.0 move@20.0,15.0 move@25.0,18.0 end@30.0,20.0", `start, move, end in mm (${got.join(" ")})`);
check(!layerDragging(), "after the release the layer keeps nothing");
got.length = 0;
check(!layerDragStart([50, 50], view) && !layerDragging() && got.length === 0, "a press away from the layer: no drag for it (Filum's)");
offLayer();
check(/if \(layerDragging\(\)\) \{[\s\S]{0,200}layerDragTo\(toMm\(e\)/.test(canvas) && /if \(layerDragStart\(lp\.p, [\s\S]{0,200}return;\s*\n\s*\}\s*\n\s*layerReplayRef\.current = true;/.test(canvas), "the canvas: a press that becomes a drag goes to the layer if it takes it, and Filum does not move the selection");
check(/if \(layerDragging\(\)\) \{\s*\n\s*layerDragEnd\(toMm\(e\)/.test(canvas), "the canvas: the release ends the layer's drag");

// --- 4. after an edit
const line = (id: string, x: number): DesignObject => ({ ...obj(id), paths: [{ closed: false, nodes: [{ p: [x, 0] }, { p: [x + 10, 0] }] }] }) as DesignObject;
const start = (): StitchDocument => ({ ...emptyDoc(), objects: [line("a", 0), line("b", 20), line("c", 40)] });
useStore.setState({ doc: start(), past: [], future: [], selection: [] });
const st = () => useStore.getState();
// no pass: every command as today
st().commit((d) => ({ ...d, objects: d.objects.filter((x) => x.id !== "b") }));
check(st().doc.objects.map((x) => x.id).join() === "a,c" && st().past.length === 1, "no pass: deleting is as today (one undo step)");
st().undo();
const seen: string[] = [];
const offPass = registerEditPass({
  id: "test.regroup",
  module: "test",
  pass: (c) => {
    seen.push(`+${c.added.join("")} -${c.removed.join("")} ~${c.moved.join("")}`);
    // the test module marks its group again: the first remaining object gets a new name
    return { ...c.after, objects: c.after.objects.map((x, i) => (i === 0 ? { ...x, name: "rifatto" } : x)) };
  },
});
st().commit((d) => ({ ...d, objects: d.objects.filter((x) => x.id !== "b") }));
check(seen.at(-1) === "+ -b ~" && st().doc.objects[0].name === "rifatto", "after a deletion the test pass is called (b removed) and changes the document");
check(st().past.length === 1, "one undo step for the command and the pass");
st().undo();
check(st().doc.objects.map((x) => `${x.id}:${x.name}`).join() === "a:a,b:b,c:c", "one Undo goes back to before both");
st().commit((d) => ({ ...d, objects: d.objects.map((x) => (x.id === "a" ? { ...x, stitch: { ...x.stitch } } : x)) }));
check(seen.length === 1 && st().doc.objects[0].name === "a", "an edit that adds, removes and moves nothing: the pass is not called");
st().undo();
// a canvas drag: its press opened the undo step (checkpoint), the moves are live, the release runs the passes
st().checkpoint();
st().liveUpdate((d) => ({ ...d, objects: d.objects.map((x) => (x.id === "c" ? line("c", 45) : x)) }));
const cp = liveCheckpoint();
const s0 = st();
if (cp && s0.doc !== cp) {
  const next = runEditPasses(cp, s0.doc);
  if (next !== s0.doc) s0.set({ doc: next });
}
st().dropCheckpoint();
check(seen.at(-1) === "+ -  ~c".replace("  ", " ") && st().doc.objects[0].name === "rifatto", "a moved object (drag): the pass is called at the release");
check(st().past.length === 1, "the drag and the pass: one undo step");
st().undo();
check(st().doc.objects.find((x) => x.id === "c")!.paths[0].nodes[0].p[0] === 40 && st().doc.objects[0].name === "a", "one Undo goes back to before the drag and the pass");
offPass();
check(runEditPasses(start(), { ...start(), objects: [] }).objects.length === 0, "pass removed: as today");
check(editChange(start(), { ...start(), objects: [...start().objects, line("d", 60)] })?.added.join() === "d", "editChange: what was added");
check(/const edited = recordEdits\(s\.doc, [^\n]*\n[^\n]*\n\s*const passed = runEditPasses\(s\.doc, edited\)/.test(src("store.ts")), "store.commit runs the passes inside the command's undo step");
check(/const cp = liveCheckpoint\(\);\s*\n\s*if \(cp && s\.doc !== cp\) \{\s*\n\s*const next = runEditPasses\(cp, s\.doc\);/.test(canvas), "the canvas runs them at the end of a drag, before the undo step closes");

done("agganci: doppio clic, dopo l'import, trascinamento sui livelli");
