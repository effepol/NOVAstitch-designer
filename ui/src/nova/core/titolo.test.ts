// Thread weight per thread, not per design (module 0, build 2, decision of 30/11;
// tests 0.titolo.1–7): the weight belongs to the thread (the cone). White 40,
// red 40 and red 60 live in one design; red 40 and red 60 are two threads.
// The design's weight is only the weight new threads start with.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { defaultSatin } from "../../lib/geometry";
import { computeIssues } from "../../lib/issues";
import type { DesignObject, StitchDocument, SubPath, Thread, Vec2 } from "../../types";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { fullPlan } from "../sequence/dst";
import { setLanguage } from "./i18n";
import it from "./it.json";
import en from "./en.json";
import { printWeightRows } from "../../lib/printSheet";
import { calibrationWeight, newThreadWeight, othersOnThread, setNewThreadWeight, setObjectsWeight, usedWeights, weightOfObject } from "./threadWeight";
import { ThreadWeightRow } from "./ThreadWeightRow";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const line = (a: Vec2, b: Vec2): SubPath[] => [{ closed: false, nodes: [{ p: a }, { p: b }] }];
const obj = (id: string, thread: string, y: number, more: Partial<DesignObject> = {}): DesignObject => ({
  id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false,
  paths: line([10, y], [60, y]), stitch: { type: "satin", ...defaultSatin(), width: 4 } as DesignObject["stitch"], ...more,
});
const th = (id: string, name: string, color: string, weight?: number): Thread => ({ id, name, color, brand: "Madeira", code: color === "#ffffff" ? "1001" : "1147", ...(weight ? { weight } : {}) });
const design = (): StitchDocument => ({
  ...emptyDoc(),
  name: "Titoli",
  threads: [th("W", "Bianco", "#ffffff"), th("R40", "Rosso", "#cc0000"), th("R60", "Rosso", "#cc0000", 60)],
  objects: [obj("riempimento", "W", 10), obj("scritta15", "R40", 30), obj("scritta4", "R60", 50), obj("bordo", "R40", 70)],
});

// --- 0.titolo.1 saved and opened again
const d = design();
const back = readProject("Titoli.nsd", new TextEncoder().encode(nsdText(d))).doc;
const sig = (x: StitchDocument) => x.threads.map((t) => `${t.id}:${t.color}:${weightOfObject(x, { thread: t.id })}`).join();
check(back.threads.length === 3 && sig(back) === "W:#ffffff:40,R40:#cc0000:40,R60:#cc0000:60", `0.titolo.1 the .nsd keeps the three threads and their weights (${sig(back)})`);
check(usedWeights(back).join() === "60,40", "the design uses No. 60 and No. 40");

// --- 0.titolo.2 the thread is shared: a new thread like it, for the selection only, one undo
useStore.setState({ doc: design(), past: [], future: [], selection: ["scritta15"] });
const pastBefore = useStore.getState().past.length;
check(othersOnThread(useStore.getState().doc, ["scritta15"]) === 1, "red 40 is used by one more object (the border)");
useStore.getState().commit((x) => setObjectsWeight(x, ["scritta15"], 60));
let s = useStore.getState().doc;
const moved = s.objects.find((o) => o.id === "scritta15")!;
check(moved.thread === "R60", "0.titolo.2 a red No. 60 is already in the design: the selection takes it, no copy");
check(s.objects.find((o) => o.id === "bordo")!.thread === "R40" && s.threads.find((x) => x.id === "R40")!.weight === undefined, "the other object keeps red 40");
check(useStore.getState().past.length === pastBefore + 1, "one undo step");
useStore.getState().undo();
check(useStore.getState().doc.objects.find((o) => o.id === "scritta15")!.thread === "R40", "undo: back to red 40");
useStore.getState().commit((x) => setObjectsWeight(x, ["scritta15"], 30));
s = useStore.getState().doc;
const copy = s.threads.find((x) => x.id === s.objects.find((o) => o.id === "scritta15")!.thread)!;
check(s.threads.length === 4 && copy.id !== "R40" && copy.weight === 30 && copy.color === "#cc0000" && copy.brand === "Madeira" && copy.code === "1147" && copy.name === "Rosso", "0.titolo.2 no red No. 30 yet: a new thread like red 40 (colour, brand, code) with No. 30");
check(s.objects.find((o) => o.id === "bordo")!.thread === "R40" && weightOfObject(s, { thread: "R40" }) === 40, "only the selection: the border stays on red 40");
check(s.threads.indexOf(copy) === s.threads.findIndex((x) => x.id === "R40") + 1, "the new thread sits right after the one it copies");
useStore.getState().undo();
check(useStore.getState().doc.threads.length === 3, "one undo takes the new thread away too");

// --- 0.titolo.3 the thread is used only by the selection: that thread changes
const only = setObjectsWeight(design(), ["riempimento"], 60);
check(only.threads.length === 3 && only.threads.find((x) => x.id === "W")!.weight === 60 && only.objects[0].thread === "W", "0.titolo.3 white is used only by the fill: white becomes No. 60, no new thread");
const both = setObjectsWeight(design(), ["scritta15", "bordo"], 60);
check(both.threads.length === 3 && both.threads.find((x) => x.id === "R40")!.weight === 60, "every object of red 40 selected: red 40 itself changes");
const same = design();
check(setObjectsWeight(same, ["scritta4"], 60) === same, "the same weight: nothing changes");

// --- the Material panel: the weight of new threads; the threads already there keep theirs
const nw = setNewThreadWeight(design(), 60);
check(newThreadWeight(nw) === 60 && weightOfObject(nw, { thread: "W" }) === 40 && weightOfObject(nw, { thread: "R40" }) === 40 && weightOfObject(nw, { thread: "R60" }) === 60, "new threads start at No. 60; white 40 and red 40 stay No. 40");

// --- 0.titolo.4 lettering 4 mm: No. 60 thread with the design at 40
const text = (id: string, thread: string, group: string): DesignObject =>
  obj(id, thread, 90, { text: { group, content: "A", font: "x", size: 4, letterSpacing: 0, lineSpacing: 1 } as DesignObject["text"] });
const small = (thread: string) => computeIssues({ ...design(), objects: [text("a", thread, "g1")] }, null).filter((i) => /small|piccol/i.test(i.title));
check(small("R60").length === 0, "0.titolo.4 4 mm lettering in No. 60 with the design at 40: no «too small» warning");
check(small("R40").length === 1, "the same lettering in No. 40: the warning is there");
check(/No\. 40|N\. 40/.test(small("R40")[0].detail ?? ""), "the warning names the thread's weight");

// --- 0.titolo.5 print and realistic preview follow each thread's weight
setLanguage("en");
const rows = printWeightRows(design(), "75/11");
check(rows.thread.includes("No. 60") && rows.thread.includes("No. 40"), `print: the weights of the threads (${rows.thread})`);
check(rows.needle.startsWith("75/11") && rows.needle.includes("60/8–65/9"), `print: the needle for No. 60 too (${rows.needle})`);
const one = printWeightRows({ ...design(), threads: design().threads.slice(0, 2), objects: design().objects.filter((o) => o.thread !== "R60") }, "75/11");
check(one.thread === "No. 40" && one.needle === "75/11", "one weight (40): as Filum's sheet");
check(/printWeightRows\(/.test(src("components", "PrintDialog.tsx")), "the print dialog uses it");
const plan = fullPlan(design());
check(plan.threads.length === 4 && plan.threads.map((x) => x.id).join() === "W,R40,R60,R40", `red 40 and red 60 (same brand and code) are two colour blocks: two cones, two needles (${plan.threads.map((x) => x.id).join()})`);
check(plan.threads.some((x) => x.weight === 60) && plan.threads.some((x) => !x.weight), `the plan's colour blocks carry each thread's weight (${JSON.stringify(plan.threads.map((x) => [x.id, x.weight]))})`);
check(/plan\.threads\[k\]\?\.weight \? threadWidth\(plan\.threads\[k\]\.weight/.test(src("canvas", "gl.ts")) && /const THREAD_W = weight \? threadWidth\(weight/.test(src("canvas", "render.ts")), "realistic preview and picture: each thread drawn as thick as its weight");
check(calibrationWeight(design(), ["scritta4"]) === 60 && calibrationWeight(design(), []) === 40, "calibration: the selected object's thread weight (else the new threads')");
check(/calibrationWeight\(/.test(src("components", "CalibrateDialog.tsx")), "the calibration dialog uses it");

// --- 0.titolo.6 the engine: red 60's satin at 60 with the design at 40
const satinOnly = (weight: number | undefined, design: number) => {
  const x: StitchDocument = { ...emptyDoc(), threads: [th("R", "Rosso", "#cc0000", weight)], objects: [obj("s", "R", 10)] };
  x.options = { ...(x.options ?? ({} as StitchDocument["options"])), threadWeight: design } as StitchDocument["options"];
  return fullPlan(x).flags.length;
};
check(satinOnly(60, 40) === satinOnly(undefined, 60), `0.titolo.6 satin red 60 with the design at 40: the same stitches as at 60 (${satinOnly(60, 40)})`);
check(satinOnly(60, 40) > satinOnly(undefined, 40), "denser than No. 40");

// --- the right panel: the weight of the object's thread
useStore.setState({ doc: design(), selection: ["scritta15"] });
Object.assign(useStore.getInitialState(), { doc: design() });
const row = renderToStaticMarkup(createElement(ThreadWeightRow, { ids: ["scritta15"] }));
check(/data-nova="core"/.test(row) && /<option value="40" selected="">Thread No\. 40/.test(row), "right panel: the object's thread weight, marked data-nova");
check(row.includes(en["core.thread.weight_shared"].replace("{n}", "1")), "it says when the thread is shared (a new thread will be made)");
const rowMixed = renderToStaticMarkup(createElement(ThreadWeightRow, { ids: ["scritta15", "scritta4"] }));
check(rowMixed.includes(en["core.thread.weight_mixed"]), "several objects with different weights: it says so");
const dock = src("components", "Dock.tsx");
check((dock.match(/<ThreadWeightRow ids=/g) ?? []).length === 2, "in the thread section of one object and of several");
const material = src("components", "MaterialPanel.tsx");
check(/setNewThreadWeight\(/.test(material) && /data-nova="core"[^>]*>[\s\S]{0,200}core\.material\.new_threads/.test(material), "Material panel: «weight of new threads», marked; it says when the threads differ");
check(/core\.material\.mixed/.test(material), "it lists the threads' weights when they differ");
// NOVAstitch (module m, B174): choiceKey is the thread's weight (weightOfThread) or its list entry (Serafil 200/2)
check(/weightOfThread\(|choiceKey\(/.test(src("components", "ThreadManager.tsx")), "thread manager: every thread shows its weight (the design's when it has none of its own)");
check(/data-nova="core"[^>]*>\{t\("core\.thread\.weight_no"/.test(src("components", "ThreadPicker.tsx")) || /data-nova="core"/.test(src("components", "ThreadPicker.tsx")), "the thread card shows its weight");

// --- 0.titolo.7 texts in Italian and English
const keys = ["core.thread.weight", "core.thread.weight_title", "core.thread.weight_no", "core.thread.weight_mixed", "core.thread.weight_shared", "core.material.new_threads", "core.material.mixed"];
check(keys.every((k) => typeof (it as Record<string, string>)[k] === "string" && typeof (en as Record<string, string>)[k] === "string"), "0.titolo.7 the new texts in module 0's catalogue, it and en");
setLanguage("it");

done("titolo del filo per filo");
