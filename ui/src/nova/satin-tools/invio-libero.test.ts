// Module m, B39–B40 (rev 2461–2462): «Dividi e dirigi», Enter without the program stopped. The plan is worked out
// once, off the main thread (split.worker.ts); the shape stays as it is, its lines frozen and «sto dividendo…» on the
// canvas, the rest of the design usable; the result comes in one Undo step when the work ends.
//
// il.1 the same design byte for byte as today's Enter (applySplit on the main thread), on the bench's 18 groups made
//      again from their shape and lines, the job's message and answer copied as a worker copies them; with a fabric
//      preset and a calibration, which the worker gets in the message (it has neither the app's lists nor its storage).
// il.2 through the tool, with a worker that answers when the test says: the shape as it was until the answer, then the
//      group in one Undo step, selected.
// il.3 the shape changed, deleted or undone while the work goes on: the result is thrown away, a message, the lines back.
//      Another object changed meanwhile: the result comes, and the other change stays.
// il.4 a second Enter on another shape while the first works: each comes by itself, one Undo step each. A second
//      Enter on the same shape: ignored, with a message.
// il.5 Save, Export, closing while it works: the file goes out at once with the shape whole as it was before Enter, and
//      a message says so at that moment; when the split comes after, the design is to be saved again.
// il.6 the worker fails: a clear message, the shape and its lines as they were.
// il.7 the parts the worker worked out come back with its answer, into the main thread's memory (what comes after
//      Enter there, the edit passes and the group's preview, finds them as after today's Enter): copied as a worker
//      copies them, they give the same plans, byte for byte, as without them.
// il.8 after the answer, the design unchanged since Enter: the main thread makes no plan (the edit pass of the starts
//      and ends, the group's preview: its start, end, T's offered, red pieces take the plan's, which are the same:
//      checked on the bench's 18 groups). The design changed meanwhile: they are worked out here, as today.

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingTool, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { readProject } from "../format/read";
import { parsePreset } from "../presets/preset";
import { setPresetList } from "../presets/registry";
import { setFabricDefaults } from "../../lib/geometry";
import { saveCalibration } from "../../lib/calibration";
import { exportDesign, loadDoc, newDesign, saveDocument } from "../../lib/actions";
import { exportTarget, exportZip, PICTURE_SETTINGS } from "../../lib/exportFiles";
import { exportDesign as assistantExport, saveAsNewFile } from "../assistente/tools/files";
import { registerProjectFormat, type ProjectFormat } from "../core/project";
import { closeQuestion, holdUnload, mayClose, pendingNotice } from "../core/pendingWork";
const works = () => (pendingNotice() ?? "").split("\n").filter(Boolean).length;
import { installSatinTools } from "./install";
import { addSplitMemory, applySplit, clearSplitMemory, planSplit, setSplitCalibration, splitPlansMade, type Line } from "./split";
import { groupOffers, groupPlan, refreshAutoEnds } from "./group";
import { applySplitContext, answerOf, splitContext, type SplitAnswer, type SplitJob } from "./splitJob";
import { applySplitPatch, setSplitTransport, splitBusy } from "./splitRun";
import { COLORS } from "./tools";
import tribal from "./tribal.json";
import forme from "./fratello-forme.json";
import lettere from "./fratello-lettere.json";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("it");
const off = installSatinTools();

/** A document's JSON with the ids made by the program (random) numbered in order of appearance. */
function plain(d: StitchDocument, keep: Set<string>): string {
  const json = JSON.stringify(d);
  const ids = new Map<string, string>();
  return json.replace(/"([a-z]{1,3}[0-9a-z]{10,})"/g, (m, id: string) => {
    if (keep.has(id)) return m;
    if (!ids.has(id)) ids.set(id, `#${ids.size}`);
    return `"${ids.get(id)}"`;
  });
}
const idsOf = (d: StitchDocument) => new Set([...d.objects.map((o) => o.id), ...d.threads.map((t) => t.id)]);
/** What the worker gets and gives back: copied, as postMessage copies it. */
const copied = <X>(x: X): X => structuredClone(x);

// --- the bench: each group made again from its shape and lines -----------------------------------------------------
type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Lines; sinistra: Lines; destra: Lines };
const fill = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const shapeOf = (id: string, paths: DesignObject["paths"]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: fill, trimAfter: false, stopAfter: false });
const docWith = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
const ring = (pts: [number, number][]) => ({ closed: true, nodes: pts.map((p) => ({ p: p as Vec2 })) });
type Case = { name: string; doc: StitchDocument; params: { id: string; cuts: Line[]; directions: Line[] } };
const cases: Case[] = [
  ...(["sua", "sinistra", "destra"] as const).map((n, i) => ({ name: `0${i + 3}-tribale-${n}`, doc: docWith([shapeOf("tri", T.paths)]), params: { id: "tri", cuts: T[n].cuts, directions: T[n].directions } })),
  ...["R", "L", "U", "S", "Y"].map((k) => {
    const f = (forme as unknown as Record<string, { outer: [number, number][]; holes: [number, number][][]; cuts: Line[] }>)[k];
    return { name: `forma-${k}`, doc: docWith([shapeOf(`forma-${k}`, [ring(f.outer), ...f.holes.map(ring)])]), params: { id: `forma-${k}`, cuts: f.cuts, directions: [] } };
  }),
];
// the letters and the corner files: the group's shape and lines, the group taken away
const ANGOLI = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco");
const made: { name: string; doc: StitchDocument }[] = [
  ...Object.entries(lettere as unknown as Record<string, StitchDocument>).map(([name, d]) => ({ name, doc: d })),
  ...readdirSync(ANGOLI)
    .filter((f) => f.endsWith(".nsd"))
    .sort()
    .map((f) => ({ name: f.replace(/\.nsd$/, ""), doc: readProject(f, readFileSync(path.join(ANGOLI, f))).doc }))
    .filter((b) => (b.doc.nova?.splitGroups ?? []).length > 0),
];
for (const { name, doc: d } of made) {
  const g = d.nova!.splitGroups![0];
  const inGroup = new Set([...g.pieceIds, ...g.linkIds, ...(g.contourUnderlayIds ?? [])]);
  const at = d.objects.findIndex((o) => inGroup.has(o.id));
  const objects = d.objects.filter((o) => !inGroup.has(o.id));
  objects.splice(at, 0, g.source);
  cases.push({ name, doc: { ...d, objects, nova: { ...d.nova!, splitGroups: d.nova!.splitGroups!.slice(1) } }, params: { id: g.source.id, cuts: g.cuts, directions: g.rungs } });
}
check(cases.length === 18, `the bench's 18 groups (${cases.map((c) => c.name).join(", ")})`);

/** Enter through the worker's job: the message copied, the context applied as the worker does, the answer copied, merged. */
function throughWorker(d: StitchDocument, params: Case["params"]): StitchDocument | null | "blocked" {
  const job: SplitJob = copied({ doc: d, params, ctx: splitContext(d) });
  applySplitContext(job.ctx);
  const a: SplitAnswer = copied(answerOf(job));
  // the «worker» is this process: its calibration is not left for the main thread's plans
  setSplitCalibration(null);
  if (a.kind === "nothing") return null;
  if (a.kind === "blocked") return "blocked";
  return applySplitPatch(d, d, a.patch);
}

// --- il.1 the same design ------------------------------------------------------------------------------------------
for (const c of cases) {
  const today = applySplit(c.doc, c.params);
  const now = throughWorker(c.doc, c.params);
  const keep = idsOf(c.doc);
  check(now !== null && now !== "blocked", `il.1 ${c.name}: the worker makes the group`);
  if (now === null || now === "blocked") continue;
  check(plain(now, keep) === plain(today, keep), `il.1 ${c.name}: the same design byte for byte as today's Enter`);
  // what the split does not touch is the design's own object, not a copy
  check(c.doc.objects.filter((o) => o.id !== c.params.id).every((o) => now.objects.includes(o)), `il.1 ${c.name}: the other objects are the design's own`);
}
// a fabric preset and a calibration: the worker has neither, they come in the message
{
  const preset = parsePreset("prova.json", {
    schemaVersion: 1,
    id: "prova",
    rev: 1,
    name: { it: "Prova", en: "Test" },
    base: "cotton",
    elastic: false,
    overlap: { flat: 0.3, cap: 0.4 },
    limits: { minSpacingRatio: 0.75 },
    info: { it: "Prova", en: "Test" },
    stabilizer: { type: "tear-away", weight: "medium" },
    topping: "none",
    needlePoint: "normal",
  });
  setPresetList([preset]);
  saveCalibration({ fabric: "cotton", date: "2026-12-23", measured: {} as never, satin: { pullComp: 0.37, pushComp: 0.11 }, fill: { pullComp: 0.29, expand: 0.13 } });
  setFabricDefaults(() => ({ satin: { density: 0.31 } as never }));
  const c = cases.find((x) => x.name === "forma-L")!;
  const d: StitchDocument = { ...c.doc, fabric: "cotton", nova: { ...c.doc.nova, schemaVersion: 1, fabricPreset: { id: "prova", rev: 1 } } as StitchDocument["nova"] };
  const today = applySplit(d, c.params);
  const job: SplitJob = copied({ doc: d, params: c.params, ctx: splitContext(d) });
  // the worker: no presets, no calibration, no defaults of its own
  setPresetList([]);
  saveCalibration({ fabric: "cotton", clear: true });
  setFabricDefaults(() => ({}));
  applySplitContext(job.ctx);
  const a = copied(answerOf(job));
  setSplitCalibration(null);
  const now = a.kind === "made" ? applySplitPatch(d, d, a.patch) : null;
  const sat = today.objects.find((o) => o.stitch.type === "satin")!.stitch as unknown as Record<string, number>;
  check(sat.pullComp === 0.37 && sat.density === 0.31, "il.1 preset: today's Enter uses the calibration and the defaults (the test sees them)");
  check(!!now && plain(now, idsOf(d)) === plain(today, idsOf(d)), "il.1 preset: with a preset, a calibration and the app's defaults, the same design byte for byte");
  setPresetList([]);
  setFabricDefaults(() => ({}));
}

// --- il.8 what the pass and the preview take from the plan: the same as worked out again --------------------------
for (const c of cases) {
  const p = planSplit(c.doc, c.params)!;
  const g = p.doc.nova!.splitGroups!.find((x) => x.id === p.record)!;
  const offers = groupOffers(p.doc, g);
  check(refreshAutoEnds(p.doc) === p.doc, `il.8 ${c.name}: just made, the edit pass changes nothing`);
  check(JSON.stringify(groupPlan(p.doc, g, { offers: false })?.ends) === JSON.stringify(p.ends), `il.8 ${c.name}: start and end worked out again are the plan's`);
  check(JSON.stringify(offers.proposals) === JSON.stringify(p.proposals) && offers.uncovered === p.uncovered, `il.8 ${c.name}: the T's offered worked out again are the plan's`);
}

// --- il.7 the memory given back ----------------------------------------------------------------------------------
for (const name of ["03-tribale-sua", "05-tribale-destra", "forma-S"]) {
  const c = cases.find((x) => x.name === name)!;
  clearSplitMemory();
  const today = applySplit(c.doc, c.params);
  clearSplitMemory();
  const a = copied(answerOf(copied({ doc: c.doc, params: c.params, ctx: splitContext(c.doc) })));
  check(!!a.memory && a.memory.parts.length > 0, `il.7 ${name}: the answer brings the parts worked out (${a.memory?.parts.length})`);
  // the main thread: its memory empty, then the worker's parts in it
  clearSplitMemory();
  addSplitMemory(a.memory!);
  let again: ReturnType<typeof applySplit> | null = null;
  let error = "";
  try {
    again = applySplit(c.doc, c.params);
    // the group's preview and edit passes after Enter: the same lines, the pieces only, from the memory
    planSplit(c.doc, { ...c.params, piecesOnly: true });
  } catch (e) {
    error = String(e);
  }
  check(!error && !!again && plain(again, idsOf(c.doc)) === plain(today, idsOf(c.doc)), `il.7 ${name}: with the worker's parts the same design byte for byte ${error}`);
}
clearSplitMemory();

// --- a worker the test answers ------------------------------------------------------------------------------------
type Waiting = { job: SplitJob; ok: (a: SplitAnswer) => void; no: (e: Error) => void };
const waiting: Waiting[] = [];
const offTransport = setSplitTransport((job) => new Promise<SplitAnswer>((ok, no) => waiting.push({ job: copied(job), ok, no })));
/** The worker answers the oldest job (as split.worker.ts: the context, then the plan); awaited. */
async function answer(fail?: string): Promise<void> {
  const w = waiting.shift()!;
  if (fail) w.no(new Error(fail));
  else {
    applySplitContext(w.job.ctx);
    const a = copied(answerOf(w.job));
    setSplitCalibration(null);
    w.ok(a);
  }
  await new Promise((r) => setTimeout(r, 0));
}

const ev = (kind: ToolPointerEvent["kind"], p: Vec2, button: 0 | 2 = 0): ToolPointerEvent => ({ kind, p, button, shift: false, alt: false, ctrl: false, scale: 10 });
const drag = (a: Vec2, b: Vec2, button: 0 | 2 = 0) => {
  toolPointer("m.split", ev("down", a, button));
  toolPointer("m.split", ev("move", b, button));
  toolPointer("m.split", ev("up", b, button));
};
const toasts = () => s().toasts.map((x) => x.text);
const clearToasts = () => s().set({ toasts: [] } as never);
const rect = (id: string, x: number): DesignObject => ({ ...shapeOf(id, [ring([[x, 0], [x + 20, 0], [x + 20, 10], [x, 10]])]), name: id });
/** A cut across the rectangle at x. */
const cutAt = (x: number) => drag([x, 0.2], [x, 9.8]);
function start(objects: DesignObject[]): void {
  s().setDoc(docWith(objects));
  s().set({ selection: [], toasts: [], activeThread: null } as never);
  activateDrawingTool("select");
  s().setTool("m.split" as never);
  activateDrawingTool("m.split");
}
const satins = () => doc().objects.filter((o) => o.stitch.type === "satin").length;
/** What the preview draws: the strokes in the cut colour. */
function cutStrokes(): number {
  let n = 0;
  let color = "";
  const ctx = {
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
      if (color === COLORS.cut) n++;
    },
    set strokeStyle(c: string) {
      color = c;
    },
    get strokeStyle() {
      return color;
    },
    fillStyle: "",
    lineWidth: 1,
  } as unknown as CanvasRenderingContext2D;
  drawCanvasLayers(ctx, { scale: 4, ox: 0, oy: 0 }, "over");
  return n;
}
const hint = () => drawingTool("m.split")!.hint!();

void (async () => {
  // --- il.2 through the tool ----------------------------------------------------------------------------------------
  start([rect("A", 0), rect("B", 40)]);
  s().select(["A"]);
  cutAt(10);
  const before = doc();
  const steps = s().past.length;
  check(toolKey("m.split", "Enter") === true, "il.2 Enter is used");
  check(doc() === before && waiting.length === 1 && splitBusy("A"), "il.2 while the worker works the design is as it was, the shape busy");
  check(hint() === "Sto dividendo…" && cutStrokes() === 1, "il.2 «sto dividendo…» on the canvas, the shape's line still drawn");
  check(works() === 1, "il.2 the work is known to Save, Export and closing");
  // the rest of the design is usable meanwhile
  s().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === "B" ? { ...o, name: "B nuovo" } : o)) }));
  check(doc().objects.find((o) => o.id === "B")?.name === "B nuovo", "il.2 meanwhile another object can be changed");
  await answer();
  check(satins() === 2 && !doc().objects.some((o) => o.id === "A"), "il.2 the answer: the shape split in two satins");
  check(doc().objects.find((o) => o.id === "B")?.name === "B nuovo", "il.2 …and the change made meanwhile stays");
  check(s().past.length === steps + 2 && !splitBusy("A") && works() === 0, "il.2 one Undo step for the split (one for the change meanwhile), the work over");
  check(splitPlansMade() > 0, "il.2 (the plans are counted)");
  check(s().selection.length >= 2 && s().selection.join() === doc().objects.filter((o) => !before.objects.some((b) => b.id === o.id)).map((o) => o.id).join(), "il.2 what the split made selected, as today");
  s().undo();
  check(doc().objects.some((o) => o.id === "A") && satins() === 0 && doc().objects.find((o) => o.id === "B")?.name === "B nuovo", "il.2 one Annulla brings back the shape, the other change stays");

  // --- il.8 through the tool: no plan on the main thread after the answer ---
  start([rect("A", 0)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  {
    const n0 = splitPlansMade();
    await answer();
    const n1 = splitPlansMade();
    cutStrokes();
    drawingTool("m.split")!.hint!();
    const n2 = splitPlansMade();
    check(satins() === 2 && n1 - n0 === 1, `il.8 the answer: one plan, the worker's; the edit pass makes none (${n1 - n0})`);
    check(n2 === n1, `il.8 the group's preview after it makes none (${n2 - n1})`);
  }
  // the design changed meanwhile: worked out here
  start([rect("A", 0), rect("B", 40)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  s().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === "B" ? { ...o, name: "B2" } : o)) }));
  {
    const n0 = splitPlansMade();
    await answer();
    cutStrokes();
    check(satins() === 2 && splitPlansMade() - n0 > 1, "il.8 the design changed meanwhile: the pass and the preview work it out here, as today");
  }

  // --- il.3 the result thrown away ----------------------------------------------------------------------------------
  // the shape changed
  start([rect("A", 0)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  s().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === "A" ? { ...o, name: "A cambiata" } : o)) }));
  const changed = doc();
  await answer();
  check(doc() === changed && satins() === 0, "il.3 the shape changed meanwhile: nothing applied");
  check(toasts().some((x) => x.startsWith("La forma è cambiata")), "il.3 …a message says why");
  check(cutStrokes() === 1 && !splitBusy("A"), "il.3 …the lines are back, to try again");
  // the shape deleted
  start([rect("A", 0), rect("B", 40)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  s().commit((d) => ({ ...d, objects: d.objects.filter((o) => o.id !== "A") }));
  const deleted = doc();
  await answer();
  check(doc() === deleted && satins() === 0 && toasts().some((x) => x.startsWith("La forma è cambiata")), "il.3 the shape deleted meanwhile: nothing applied, a message");
  // undone: the shape was the last step
  start([rect("B", 40)]);
  s().commit((d) => ({ ...d, objects: [...d.objects, rect("A", 0)] }));
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  s().undo();
  const undone = doc();
  await answer();
  check(doc() === undone && !doc().objects.some((o) => o.id === "A") && satins() === 0, "il.3 Annulla meanwhile took the shape away: nothing applied");
  check(toasts().some((x) => x.startsWith("La forma è cambiata")), "il.3 …a message says why");

  // --- il.4 two shapes ----------------------------------------------------------------------------------------------
  start([rect("A", 0), rect("B", 40)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  // the same shape again: ignored
  s().select(["A"]);
  clearToasts();
  cutAt(5);
  check(cutStrokes() === 1, "il.4 on the busy shape no new line is drawn (only its own, frozen)");
  check(toolKey("m.split", "Enter") === false || waiting.length === 1, "il.4 a second Enter on the same shape starts nothing");
  check(waiting.length === 1 && toasts().some((x) => x.startsWith("Sto ancora dividendo")), "il.4 …and says the shape is still being split");
  s().select(["B"]);
  cutAt(50);
  const steps2 = s().past.length;
  check(toolKey("m.split", "Enter") === true && waiting.length === 2 && splitBusy("A") && splitBusy("B"), "il.4 Enter on another shape: a second work, in line");
  check(works() === 2, "il.4 both known to Save");
  await answer();
  check(satins() === 2 && doc().objects.some((o) => o.id === "B") && splitBusy("B"), "il.4 the first answer: A split, B still waiting");
  await answer();
  check(satins() === 4 && !doc().objects.some((o) => o.id === "A" || o.id === "B") && works() === 0, "il.4 the second answer: B split too");
  check(s().past.length === steps2 + 2, "il.4 one Undo step each");
  s().undo();
  check(satins() === 2 && doc().objects.some((o) => o.id === "B"), "il.4 Annulla takes back only the last split");

  // --- il.5 Save, Export, closing while it works --------------------------------------------------------------------
  const saved: StitchDocument[] = [];
  let warnedAtDialog = false;
  const fmt: ProjectFormat = {
    module: "x",
    extensions: ["nsd"],
    filterName: () => "Progetto",
    read: () => {
      throw new Error("not used");
    },
    save: async (d) => {
      warnedAtDialog = toasts().some((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito"));
      saved.push(d);
      return "/tmp/prova.nsd";
    },
  };
  let offFmt = registerProjectFormat(fmt);
  start([rect("A", 0)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  clearToasts();
  check(await saveDocument(), "il.5 Save does not wait");
  check(saved.length === 1 && saved[0].objects.length === 1 && saved[0].objects[0].id === "A", "il.5 the file has the shape whole, as before Enter");
  check(toasts().some((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito")), "il.5 a message says so when saving");
  check(s().saved === true, "il.5 the design is saved");
  check(warnedAtDialog, "il.5 the message is there when the file window opens (0: at the start of Save)");
  // Export
  const files: { name: string; bytes: Uint8Array }[] = [];
  clearToasts();
  await exportTarget("filum", {}, PICTURE_SETTINGS, "prova", false, async (name, bytes) => {
    files.push({ name, bytes });
    return `/tmp/${name}`;
  });
  const exported = JSON.parse(new TextDecoder().decode(files[0]?.bytes)) as StitchDocument;
  check(exported.objects.length === 1 && exported.objects[0].id === "A", "il.5 Export writes the shape whole");
  check(toasts().some((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito")), "il.5 a message says so when exporting");
  // the other ways a file goes out (0's list): the message at the start, whatever happens next
  for (const [name, go] of [
    ["Save, the .filum branch", async () => {
      offFmt();
      try {
        await saveDocument();
      } finally {
        offFmt = registerProjectFormat(fmt);
      }
    }],
    // the engine does not answer here: the message is at the start, before it (not awaited)
    ["Export (lib/actions exportDesign)", () => (void exportDesign("dst"), Promise.resolve())],
    ["Export ZIP", () => exportZip(["filum"], {}, PICTURE_SETTINGS, "prova")],
  ] as [string, () => Promise<unknown>][]) {
    clearToasts();
    await go().catch(() => undefined);
    check(toasts().filter((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito")).length === 1, `il.5 ${name}: the message, once (ZIP: once for the whole archive)`);
  }
  // the assistant's tools (module p): the message in the tool's result too, or the assistant does not know
  const disk = new Map<string, Uint8Array>();
  clearToasts();
  const r1 = await saveAsNewFile({ writeNew: async (p, b) => (disk.set(p, b), true), askPath: async () => "/tmp/nuovo.nsd" });
  check(String(r1.notice ?? "").startsWith("«Dividi e dirigi» non ha ancora finito"), "il.5 the assistant's save_as_new: the notice in its result");
  check(toasts().filter((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito")).length === 1, "il.5 …and the message once (saveAsNew says it, the tool does not again)");
  clearToasts();
  const r2 = await assistantExport({ format: "dst" }, { confirm: async () => true, render: async () => new Uint8Array([1]), save: async (n) => `/tmp/${n}` });
  check(String(r2.notice ?? "").startsWith("«Dividi e dirigi» non ha ancora finito"), "il.5 the assistant's export: the notice in its result");
  check(toasts().filter((x) => x.startsWith("«Dividi e dirigi» non ha ancora finito")).length === 1, "il.5 …and the message once");
  // closing: the desktop window asks even with autosave on; the browser's page holds
  let asked = "";
  check(mayClose((q) => ((asked = q), false)) === false && asked.includes("non ha ancora finito"), "il.5 the desktop window: asked first, «no» keeps it open");
  check(mayClose(() => true) === true, "il.5 …«yes» closes");
  let held = 0;
  holdUnload({ preventDefault: () => held++ });
  check(held === 1, "il.5 the browser: the page asks before leaving");
  check(!!closeQuestion() && closeQuestion()!.includes("non ha ancora finito"), "il.5 closing asks first, saying the work is not done");
  await answer();
  check(satins() === 2 && s().saved === false, "il.5 the split comes after the save: the design is to be saved again");
  check(closeQuestion() === null, "il.5 nothing at work: closing asks nothing more");
  let askedNow = false;
  held = 0;
  holdUnload({ preventDefault: () => held++ });
  check(mayClose(() => ((askedNow = true), false)) === true && !askedNow && held === 0, "il.5 nothing at work: no question, the page leaves as before");
  clearToasts();
  saved.length = 0;
  await saveDocument();
  await exportTarget("filum", {}, PICTURE_SETTINGS, "prova", false, async (n) => `/tmp/${n}`);
  const r3 = await assistantExport({ format: "dst" }, { confirm: async () => true, render: async () => new Uint8Array([1]), save: async (n) => `/tmp/${n}` });
  check(saved.length === 1 && !toasts().some((x) => x.includes("non ha ancora finito")) && r3.notice === undefined, "il.5 nothing at work: no message on Save and Export");

  // New or Open while it works: the design changes, the result is thrown away, the work is over
  start([rect("A", 0)]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  loadDoc(newDesign(), null);
  const fresh = doc();
  await answer();
  check(doc() === fresh && works() === 0 && pendingNotice() === null, "il.5 New meanwhile: nothing applied to the new design, the work over");
  offFmt();

  // a shape with no name: the message says it as the list does (type and number), never its internal id
  start([{ ...rect("A", 0), name: "" }]);
  s().select(["A"]);
  cutAt(10);
  toolKey("m.split", "Enter");
  check(pendingNotice() === "«Dividi e dirigi» non ha ancora finito su «Riempimento 1»: nel file la forma è intera, non divisa.", "il.5 a shape with no name: «Riempimento 1» in the message, not its id");
  await answer();

  // --- il.6 the worker fails ----------------------------------------------------------------------------------------
  start([rect("A", 0)]);
  s().select(["A"]);
  cutAt(10);
  const beforeFail = doc();
  toolKey("m.split", "Enter");
  await answer("out of memory");
  check(doc() === beforeFail && !splitBusy("A") && works() === 0 && pendingNotice() === null, "il.6 the worker failed: the shape as it was, the register empty");
  check(toasts().some((x) => x.startsWith("«Dividi e dirigi» non è riuscito") && x.includes("out of memory")), "il.6 …a clear message, with the reason");
  check(cutStrokes() === 1, "il.6 …the lines are back");

  offTransport();
  off();
  done("Dividi e dirigi: Invio senza programma fermo (B40)");
})();
