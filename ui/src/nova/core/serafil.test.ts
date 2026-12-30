// NOVAstitch (module m, board B150–B156, B174, B177): a thread of the list's entry «Amann Serafil 200/2» (tests m.serafil.1–6).
// The file keeps its weight number (75) and the entry with the factor it is sewn with (`nova.yarn`, SPEC §6.3,
// §6.4): 0.467, sewn and chosen by the human decision-maker (7 % denser than No. 75). Without an entry every
// stitch is as before.

import { check, done } from "./testkit";
import { emptyDoc } from "../../store";
import { defaultSatin } from "../../lib/geometry";
import type { DesignObject, StitchDocument, SubPath, Thread, Vec2 } from "../../types";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { fullPlan } from "../sequence/dst";
import { setObjectsChoice, setObjectsWeight, usedChoices } from "./threadWeight";
import { choiceKey, THREAD_CHOICES } from "./yarns";
import { sheetData } from "../worksheet/sheetData";
import { layoutSheet } from "../worksheet/layout";
import { printWeightRows } from "../../lib/printSheet";

const line = (a: Vec2, b: Vec2): SubPath[] => [{ closed: false, nodes: [{ p: a }, { p: b }] }];
const obj = (id: string, thread: string, y: number): DesignObject => ({
  id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false,
  paths: line([10, y], [60, y]), stitch: { type: "satin", ...defaultSatin(), width: 4 } as DesignObject["stitch"],
});
const th = (id: string, color: string, more: Partial<Thread> = {}): Thread => ({ id, name: id, color, brand: "", code: "", ...more });
const design = (): StitchDocument => ({
  ...emptyDoc(),
  name: "Hotel Miramonti",
  threads: [th("R", "#cc0000", { weight: 75, nova: { kind: "metallic" } }), th("B", "#2244aa", { weight: 75 })],
  objects: [obj("anna", "R", 10), obj("marco", "R", 30), obj("bordo", "B", 50)],
});

// --- m.serafil.1 the list: the entry after No. 75, before No. 60
check(THREAD_CHOICES.map((c) => c.key).slice(0, 3).join() === "75,serafil-200-2,60", `m.serafil.1 the entry sits between 75 and 60 (${THREAD_CHOICES.map((c) => c.key).join()})`);
const serafil = THREAD_CHOICES.find((c) => c.key === "serafil-200-2");
check(serafil?.label === "Amann Serafil 200/2" && serafil.weight === 75 && serafil.yarn?.densityScale === 0.467, "its name, weight 75 and the human decision-maker's factor 0.467 (B174)");

// --- m.serafil.2 given to objects: weight 75 and the entry in the file; a shared thread stays the others'
const both = setObjectsChoice(design(), ["anna", "marco"], "serafil-200-2");
const r = both.threads.find((x) => x.id === "R")!;
check(r.weight === 75 && r.nova?.yarn?.id === "serafil-200-2" && r.nova.yarn.densityScale === 0.467 && r.nova.kind === "metallic", `m.serafil.2 the thread gets the entry and keeps the rest of nova (${JSON.stringify(r)})`);
const one = setObjectsChoice(design(), ["anna"], "serafil-200-2");
const made = one.threads.find((x) => x.id === one.objects[0].thread)!;
check(one.threads.length === 3 && made.id !== "R" && made.nova?.yarn?.id === "serafil-200-2" && !one.threads.find((x) => x.id === "R")!.nova?.yarn, "a thread used by other objects too: a new one like it for the selection only");
check(setObjectsChoice(one, ["marco"], "serafil-200-2").threads.length === 3, "the Serafil already in the design is used, not copied again");
const back75 = setObjectsWeight(both, ["anna", "marco"], 75).threads.find((x) => x.id === "R")!;
check(back75.weight === 75 && !back75.nova?.yarn && back75.nova?.kind === "metallic", "back to No. 75: the entry goes, the rest of nova stays");
check(usedChoices(one).join() === "75,serafil-200-2", `the design's threads: No. 75 and Serafil (${usedChoices(one).join()})`);

// --- m.serafil.3 the file: saved and opened again, the entry with its number
const read = readProject("Hotel Miramonti.nsd", new TextEncoder().encode(nsdText(both))).doc;
const rr = read.threads.find((x) => x.id === "R");
check(rr?.nova?.yarn?.id === "serafil-200-2" && rr.nova.yarn.densityScale === 0.467 && rr.weight === 75 && choiceKey(read, rr) === "serafil-200-2", `m.serafil.3 the .nsd keeps the entry and its factor (${JSON.stringify(rr?.nova)})`);
const other = readProject("x.nsd", new TextEncoder().encode(nsdText({ ...design(), threads: [th("R", "#cc0000", { weight: 75, nova: { yarn: { id: "altro-120", densityScale: 0.42 } } })] }))).doc;
check(choiceKey(other, other.threads[0]) === "altro-120" && other.threads[0].nova?.yarn?.densityScale === 0.42, "another program's entry: kept as it is, with its own number");

// --- m.serafil.4 the engine: the factor from the file; without an entry, every stitch as before
const plan = (d: StitchDocument) => fullPlan(d);
const stitches = (d: StitchDocument) => plan(d).flags.length;
const n75 = stitches(design());
const nS = stitches(both);
check(nS > n75 * 1.04 && nS < n75 * 1.1, `m.serafil.4 Serafil: denser than No. 75 (${nS} / ${n75} stitches; 0.5 / 0.467 = 1.07)`);
const plain = { ...design(), threads: design().threads.map(({ nova: _n, ...t }) => t) };
check(Array.from(plan(plain).coords).join() === Array.from(plan(design()).coords).join(), "No. 75 with or without the rest of nova: the same stitches");
const bad = { ...design(), threads: design().threads.map((t) => ({ ...t, nova: { yarn: { id: "x", densityScale: 0 } } })) };
check(Array.from(plan(bad).coords).join() === Array.from(plan(design()).coords).join(), "an entry the standard does not allow (factor 0): the weight's, as before");

// --- m.serafil.5 two cones: a red No. 75 and a red Serafil are two colour blocks
const cones: StitchDocument = { ...design(), threads: [th("R", "#cc0000", { weight: 75 }), th("S", "#cc0000", { weight: 75, nova: { yarn: { id: "serafil-200-2", densityScale: 0.467 } } })], objects: [obj("anna", "R", 10), obj("marco", "S", 30)] };
check(plan(cones).threads.length === 2, `m.serafil.5 red 75 and red Serafil: two colour blocks (${plan(cones).threads.length})`);

// --- m.serafil.6 the work sheet (B177): a red 75 and a red Serafil are two rows the sewer tells apart
const ws = sheetData(cones, plan(cones), "hotel.dst");
const texts = layoutSheet(ws, plan(cones)).pages.flat().flatMap((i) => (i.k === "text" ? [i.text] : []));
check(ws.rows.map((r) => r.yarn ?? r.weight).join() === "75,Amann Serafil 200/2", `m.serafil.6 the sheet's rows: ${ws.rows.map((r) => r.yarn ?? r.weight).join()}`);
check(texts.includes("Amann Serafil 200/2") && texts.includes("75"), "m.serafil.6 the printed sheet writes the entry's name whole, and 75 for the other");
check(ws.rows.every((r) => r.needle.size === "60/8"), `m.serafil.6 needle 60 for both (${ws.rows.map((r) => r.needle.size).join()})`);
const pw = printWeightRows(cones, "");
check(pw.thread.includes("Amann Serafil 200/2"), `m.serafil.6 the print page names the entry (${pw.thread})`);
const asBefore = sheetData(design(), plan(design()), "hotel.dst");
check(asBefore.rows.every((r) => r.yarn === undefined), "m.serafil.6 a thread without an entry: the sheet as before");

done("serafil");
