// Module m, B83 point 2: the start, the end and the overlap of a made «Dividi e dirigi» group changed in the worker, as
// its lines are since B64 (#588): the window always usable, «Rifaccio il gruppo…» in the hint, one Undo step, the group
// as it was if the work fails. The stitches must stay the same as today's.
//
// ce.1 the same design byte for byte (so the same stitches) as today's m.split.setEnds and m.split.setOverlap on the
//      main thread, on the bench's 18 groups: the start and the end swapped; the overlap 0.1 mm more.
// ce.2 through the tool, the start dragged: the group as it was until the answer, then in one Undo step; the work known
//      to Save; the hint says so.
// ce.3 the overlap from the group's panel, changed twice before the answer: no change lost, the last value applied,
//      one Undo step for each change.
// ce.4 the worker fails: a message that names the change, the group as it was.
// ce.5 the group changed meanwhile: nothing applied, a message.

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { activateDrawingTool, drawCanvasLayers, drawingTool, toolKey, toolPointer, type ToolPointerEvent } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { readProject } from "../format/read";
import { pendingNotice } from "../core/pendingWork";
import { installSatinTools } from "./install";
import { applySplit, setSplitCalibration, splitPlansMade, type Line } from "./split";
import { groupPlan, setGroupEnds, setGroupOverlap } from "./group";
import { overlapFor } from "./split";
import { changeGroup } from "./tools";
import { applySplitContext, answerOf, splitContext, type SplitAnswer, type SplitJob } from "./splitJob";
import { applySplitPatch, setSplitTransport, splitBusy } from "./splitRun";
import { brotherWatch } from "./fratelloWatch";
import { withGroup } from "./fratello";
import { splitLines } from "./tools";
import tribal from "./tribal.json";
import forme from "./fratello-forme.json";
import lettere from "./fratello-lettere.json";

const s = () => useStore.getState();
const doc = () => s().doc;
setLanguage("it");
const off = installSatinTools();
const works = () => (pendingNotice() ?? "").split("\n").filter(Boolean).length;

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
const idsOf = (d: StitchDocument) => new Set([...d.objects.map((o) => o.id), ...d.threads.map((t) => t.id), ...(d.nova?.splitGroups ?? []).map((g) => g.id)]);
const copied = <X>(x: X): X => structuredClone(x);

// --- the bench: the 18 groups, made -----------------------------------------------------------------------------------
type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Lines; sinistra: Lines; destra: Lines };
const fill = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const shapeOf = (id: string, paths: DesignObject["paths"]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: fill, trimAfter: false, stopAfter: false });
const docWith = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
const ring = (pts: [number, number][]) => ({ closed: true, nodes: pts.map((p) => ({ p: p as Vec2 })) });
const bench: { name: string; doc: StitchDocument }[] = [
  ...(["sua", "sinistra", "destra"] as const).map((n) => ({ name: `tribale-${n}`, doc: applySplit(docWith([shapeOf("tri", T.paths)]), { id: "tri", cuts: T[n].cuts, directions: T[n].directions }) })),
  ...["R", "L", "U", "S", "Y"].map((k) => {
    const f = (forme as unknown as Record<string, { outer: [number, number][]; holes: [number, number][][]; cuts: Line[] }>)[k];
    return { name: `forma-${k}`, doc: applySplit(docWith([shapeOf(`forma-${k}`, [ring(f.outer), ...f.holes.map(ring)])]), { id: `forma-${k}`, cuts: f.cuts, directions: [] }) };
  }),
  ...Object.entries(lettere as unknown as Record<string, StitchDocument>).map(([name, d]) => ({ name, doc: d })),
];
const ANGOLI = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco");
for (const f of readdirSync(ANGOLI).filter((f) => f.endsWith(".nsd")).sort()) {
  const d = readProject(f, readFileSync(path.join(ANGOLI, f))).doc;
  if ((d.nova?.splitGroups ?? []).length) bench.push({ name: f.replace(/\.nsd$/, ""), doc: d });
}
check(bench.length === 18, `the bench's 18 groups (${bench.length})`);


// --- ce.1 the same design ---------------------------------------------------------------------------------------------
let changed = 0;
for (const b of bench) {
  const g = b.doc.nova!.splitGroups![0];
  const planned = groupPlan(b.doc, g, { offers: false })?.ends;
  const ends = { start: g.start ?? planned?.start ?? null, end: g.end ?? planned?.end ?? null };
  const cases: { what: string; over: { start?: Vec2 | null; end?: Vec2 | null; overlap?: number }; today: StitchDocument }[] = [
    { what: "start and end swapped", over: { start: ends.end, end: ends.start }, today: setGroupEnds(b.doc, { group: g.id, start: ends.end, end: ends.start }) },
    { what: "overlap +0.1 mm", over: { overlap: (g.overlap ?? overlapFor(b.doc)) + 0.1 }, today: setGroupOverlap(b.doc, { group: g.id, overlap: (g.overlap ?? overlapFor(b.doc)) + 0.1 }) },
  ];
  for (const c of cases) {
    const job: SplitJob = copied({ doc: b.doc, params: { id: g.source.id, cuts: g.cuts, directions: g.rungs, ...(g.laps ? { laps: g.laps } : {}) }, ctx: splitContext(b.doc), edit: { group: g.id, over: c.over } });
    applySplitContext(job.ctx);
    const a: SplitAnswer = copied(answerOf(job));
    setSplitCalibration(null);
    if (c.today === b.doc) {
      check(a.kind === "blocked" || a.kind === "nothing", `ce.1 ${b.name}, ${c.what}: today nothing changes, nor through the worker (${a.kind})`);
      continue;
    }
    changed++;
    const now = a.kind === "made" ? applySplitPatch(b.doc, b.doc, a.patch) : null;
    const keep = idsOf(b.doc);
    check(!!now && plain(now, keep) === plain(c.today, keep), `ce.1 ${b.name}, ${c.what}: the same design byte for byte as today's (${a.kind})`);
  }
}
check(changed >= 30, `ce.1 changes that change the design today (${changed} of 36)`);

// --- a worker the test answers ------------------------------------------------------------------------------------
type Waiting = { job: SplitJob; ok: (a: SplitAnswer) => void; no: (e: Error) => void };
const waiting: Waiting[] = [];
const offTransport = setSplitTransport((job) => new Promise<SplitAnswer>((ok, no) => waiting.push({ job: copied(job), ok, no })));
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
const click = (p: Vec2, button: 0 | 2 = 0) => {
  toolPointer("m.split", ev("down", p, button));
  toolPointer("m.split", ev("up", p, button));
};
const toasts = () => s().toasts.map((x) => x.text);
const rect = (id: string, x: number): DesignObject => ({ ...shapeOf(id, [ring([[x, 0], [x + 30, 0], [x + 30, 10], [x, 10]])]), name: id });
const group = () => doc().nova?.splitGroups?.[0];
const sameLines = (a: Line[], b: Line[]) => JSON.stringify(a) === JSON.stringify(b);
const hint = () => drawingTool("m.split")!.hint!();
/** The preview drawn once (a context that draws nothing). */
function paint(): void {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 0 }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
  drawCanvasLayers(ctx, { scale: 4, ox: 0, oy: 0 }, "over");
}

/** A rectangle split by two cuts (three pieces), the group made through the worker, a piece selected in the tool. */
async function made(): Promise<void> {
  s().setDoc(docWith([rect("A", 0)]));
  s().set({ selection: [], toasts: [], activeThread: null } as never);
  activateDrawingTool("select");
  s().setTool("m.split" as never);
  activateDrawingTool("m.split");
  s().select(["A"]);
  drag([10, 0.2], [10, 9.8]);
  drag([20, 0.2], [20, 9.8]);
  toolKey("m.split", "Enter");
  await answer();
  const g = group()!;
  activateDrawingTool("select");
  s().select([g.pieceIds[0]]);
  activateDrawingTool("m.split");
  paint();
}
/** The second cut's lower end moved from x 20 to x 23 (the cut chosen with a click first, B57). */
function moveCut(): void {
  click([20, 5]);
  drag([20, 10], [23, 10]);
}


void (async () => {
  // --- ce.2 the start dragged through the tool ---------------------------------------------------------------------
  await made();
  const g0 = group()!;
  const before = doc();
  const steps = s().past.length;
  const e0 = groupPlan(before, g0, { offers: false })!.ends;
  const st = g0.start ?? e0.start!;
  // the start onto the middle of the last piece
  drag(st, [25, 5]);
  check(doc() === before && waiting.length === 1 && splitBusy(g0.source.id), `ce.2 while the worker works the design is as it was, the group busy (${waiting.length})`);
  check(works() === 1, "ce.2 the work is known to Save, Export and closing");
  check(hint() === "Rifaccio il gruppo…", `ce.2 the hint says the group is being made again (${hint()})`);
  await answer();
  const g1 = group()!;
  check(g1 !== g0 && !!g1.start && Math.hypot(g1.start[0] - 25, g1.start[1] - 5) < 1e-6 && works() === 0 && !splitBusy(g0.source.id), "ce.2 the answer: the group with its new start, the work over");
  check(s().past.length === steps + 1, "ce.2 one Undo step");
  s().undo();
  check(group() === g0, "ce.2 one Annulla brings back the group as it was");

  // --- ce.3 the overlap twice ----------------------------------------------------------------------------------------
  await made();
  const h0 = group()!;
  const steps3 = s().past.length;
  const o0 = h0.overlap ?? overlapFor(doc());
  changeGroup(h0.id, { overlap: o0 + 0.1 });
  changeGroup(h0.id, { overlap: o0 + 0.2 });
  check(waiting.length === 1 && doc().nova!.splitGroups![0] === h0, `ce.3 one job at a time, the group as it was (${waiting.length})`);
  check(!toasts().some((x) => /aspetta/.test(x)), "ce.3 the second change is not refused");
  await answer();
  check(Math.abs((group()!.overlap ?? 0) - (o0 + 0.1)) < 1e-9 && waiting.length === 1, `ce.3 the first applied, the last one started after it (${group()!.overlap}, ${waiting.length})`);
  await answer();
  check(Math.abs((group()!.overlap ?? 0) - (o0 + 0.2)) < 1e-9 && waiting.length === 0 && works() === 0, `ce.3 the last value applied (${group()!.overlap})`);
  check(s().past.length === steps3 + 2, `ce.3 one Undo step for each change (${s().past.length - steps3})`);

  // --- ce.4 the worker fails ---------------------------------------------------------------------------------------
  await made();
  const f0 = group()!;
  const fd = doc();
  s().set({ toasts: [] } as never);
  changeGroup(f0.id, { overlap: (f0.overlap ?? overlapFor(fd)) + 0.3 });
  await answer("rotto");
  check(doc() === fd && group() === f0 && works() === 0, "ce.4 the worker fails: the group as it was");
  check(toasts().some((x) => x.includes("rotto") && !/linee/.test(x)), `ce.4 a message that names the change, not the lines (${toasts().join(" | ")})`);

  // --- ce.5 the group changed meanwhile --------------------------------------------------------------------------------
  await made();
  const c0 = group()!;
  s().set({ toasts: [] } as never);
  changeGroup(c0.id, { overlap: (c0.overlap ?? overlapFor(doc())) + 0.3 });
  s().commit((d) => ({ ...d, nova: { ...d.nova!, splitGroups: d.nova!.splitGroups!.map((g) => ({ ...g })) } }));
  const meanwhile = doc();
  await answer();
  check(doc() === meanwhile && toasts().some((x) => /cambiato/.test(x)), `ce.5 changed meanwhile: nothing applied, a message (${toasts().join(" | ")})`);

  offTransport();
  off();
  done("Inizio, fine e sormonto dei gruppi nel worker (B83)");
})();
