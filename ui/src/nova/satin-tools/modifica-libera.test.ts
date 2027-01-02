// Module m, B52 and B64 (m.split.edit, first PR: the lines only): a line of a made group changed («Dividi e dirigi»,
// a cut or a direction moved, added or taken away) without the program stopped. Measured in the real window (B63
// follow-up): one change of a tribal stopped the window 23–42 s, the same plan made about five times on the main
// thread (the command, the edit pass of the starts and ends, the warning of the links uncovered, the preview's start,
// end and T's offered). Now the plan is made once, in the worker, as for Enter (B40); the group stays as it was, its
// new lines drawn and «rifaccio il gruppo…» in the hint, until the answer, which comes in one Undo step.
//
// me.1 the same design byte for byte as today's m.split.edit (editGroup on the main thread), on the bench's 18 groups
//      with one line taken away (the last direction, else a cut; the same lines where that makes a piece no column),
//      the job's message and answer copied as a worker copies them.
// me.2 through the tool, with a worker that answers when the test says: the group as it was until the answer, then
//      made again in one Undo step, its new pieces selected; the work known to Save.
// me.3 after the answer, the design unchanged meanwhile: the main thread makes no plan (the edit pass, the warning,
//      the preview take the worker's).
// me.4 while the group is remade: no line drawn or moved on it, no line deleted, no second job; the hint says so.
// me.5 the group changed meanwhile (Annulla): nothing applied, a message, the group's lines back.
// me.6 the worker fails: a clear message, the group and its lines as they were.
// me.7 the brother's route that follows (fratelloWatch: the same record, only its objects' ids new): the preview
//      makes no plan either (measured in the real window: 11 s after the change, the start, end and T's again).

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
import { editGroup } from "./group";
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

// --- me.1 the same design ---------------------------------------------------------------------------------------------
for (const b of bench) {
  const g = b.doc.nova!.splitGroups![0];
  // the first of these that changes the design today: the last direction away, the last cut, the first cut, the same lines
  const tries = [
    ...(g.rungs.length ? [{ group: g.id, cuts: g.cuts, rungs: g.rungs.slice(0, -1) }] : []),
    { group: g.id, cuts: g.cuts.slice(0, -1), rungs: g.rungs },
    { group: g.id, cuts: g.cuts.slice(1), rungs: g.rungs },
    { group: g.id, cuts: g.cuts, rungs: g.rungs },
  ];
  let edit = tries[0];
  let today = b.doc;
  for (const x of tries) {
    edit = x;
    today = editGroup(b.doc, x);
    if (today !== b.doc) break;
  }
  const job: SplitJob = copied({ doc: b.doc, params: { id: g.source.id, cuts: edit.cuts, directions: edit.rungs }, ctx: splitContext(b.doc), edit: { group: g.id } });
  applySplitContext(job.ctx);
  const a: SplitAnswer = copied(answerOf(job));
  setSplitCalibration(null);
  if (today === b.doc) {
    check(a.kind === "blocked" || a.kind === "nothing", `me.1 ${b.name}: today nothing changes, nor through the worker (${a.kind})`);
    continue;
  }
  check(a.kind === "made", `me.1 ${b.name}: the worker makes the group again (${a.kind})`);
  if (a.kind !== "made") continue;
  const now = applySplitPatch(b.doc, b.doc, a.patch);
  const keep = idsOf(b.doc);
  check(!!now && plain(now, keep) === plain(today, keep), `me.1 ${b.name}: the same design byte for byte as today's change`);
}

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
  // --- me.2 through the tool ----------------------------------------------------------------------------------------
  await made();
  const g0 = group()!;
  const before = doc();
  const steps = s().past.length;
  moveCut();
  const drawn = splitLines().filter((l) => l.kind === "cut").map((l) => l.line);
  check(drawn.length === 2 && Math.abs(drawn[1][1][0] - 23) < 1e-6, "me.2 the new line is drawn at once");
  check(doc() === before && waiting.length === 1 && splitBusy(g0.source.id), "me.2 while the worker works the design is as it was, the group busy");
  check(works() === 1, "me.2 the work is known to Save, Export and closing");
  check(hint() === "Rifaccio il gruppo…", `me.4 the hint says the group is being made again (${hint()})`);
  // me.4 meanwhile: no line drawn, moved or deleted, no second job
  drag([5, 0.2], [5, 9.8]);
  click([10, 5]);
  drag([10, 10], [12, 10]);
  toolKey("m.split", "Delete");
  toolKey("m.split", "Backspace");
  check(sameLines(splitLines().filter((l) => l.kind === "cut").map((l) => l.line), drawn) && waiting.length === 1, "me.4 meanwhile no line is drawn, moved or deleted, no second job");
  const n0 = splitPlansMade();
  await answer();
  const n1 = splitPlansMade();
  const g1 = group()!;
  check(g1 !== g0 && sameLines(g1.cuts, drawn) && !splitBusy(g0.source.id) && works() === 0, "me.2 the answer: the group made again with the new line, the work over");
  check(s().past.length === steps + 1, "me.2 one Undo step");
  check(s().selection.length > 0 && s().selection.every((id) => g1.pieceIds.includes(id) || g1.linkIds.includes(id)) && s().selection.every((id) => !before.objects.some((o) => o.id === id)), "me.2 the new pieces selected, as today");
  // me.3 no plan here after the answer
  paint();
  hint();
  const n2 = splitPlansMade();
  check(n1 - n0 === 1, `me.3 the answer: one plan, the worker's; the edit pass and the warning make none (${n1 - n0})`);
  check(n2 === n1, `me.3 the group's preview after it makes none (${n2 - n1})`);
  s().undo();
  check(group() === g0, "me.2 one Annulla brings back the group as it was");

  // --- me.5 the group changed meanwhile -----------------------------------------------------------------------------
  await made();
  // a step before the change of the lines, to undo meanwhile: the group's record replaced by a copy
  s().commit((d) => ({ ...d, nova: { ...d.nova!, splitGroups: d.nova!.splitGroups!.map((g) => ({ ...g })) } }));
  const g5b = group()!;
  paint();
  moveCut();
  s().undo();
  const undone = doc();
  await answer();
  check(doc() === undone, "me.5 the group changed meanwhile (Annulla): nothing applied");
  check(toasts().some((x) => x.startsWith("Il gruppo è cambiato")), `me.5 …a message says why (${toasts().join(" | ")})`);
  paint();
  check(group() !== g5b && sameLines(splitLines().filter((l) => l.kind === "cut").map((l) => l.line), group()!.cuts), "me.5 …the group's lines are back");

  // --- me.6 the worker fails ----------------------------------------------------------------------------------------
  await made();
  const g6 = group()!;
  const before6 = doc();
  moveCut();
  await answer("out of memory");
  check(doc() === before6 && group() === g6 && !splitBusy(g6.source.id) && works() === 0, "me.6 the worker failed: the group as it was, the register empty");
  check(toasts().some((x) => x.startsWith("La modifica delle linee non è riuscita") && x.includes("out of memory")), `me.6 …a clear message, with the reason (${toasts().join(" | ")})`);
  paint();
  check(sameLines(splitLines().filter((l) => l.kind === "cut").map((l) => l.line), g6.cuts), "me.6 …the group's lines are back");

  // --- me.7 the brother's route after it ---------------------------------------------------------------------------
  {
    // a brother that gives the group's objects new ids (as every route does), the record otherwise the same
    const waits: Promise<void>[] = [];
    const renamed = (ids: string[]) => ids.map((x) => `${x}b`);
    const stop = brotherWatch(
      (d, id) => {
        const g = d.nova!.splitGroups!.find((x) => x.id === id)!;
        const objs = d.objects.filter((o) => o.group === id).map((o) => ({ ...o, id: `${o.id}b` }));
        const rec = { ...g, pieceIds: renamed(g.pieceIds), linkIds: renamed(g.linkIds), ...(g.contourUnderlayIds ? { contourUnderlayIds: renamed(g.contourUnderlayIds) } : {}) };
        return Promise.resolve(withGroup(d, rec, objs));
      },
      (p) => waits.push(p),
    );
    const settle = async () => {
      await Promise.all(waits.splice(0));
      await new Promise((r) => setTimeout(r, 0));
    };
    await made();
    await settle();
    // the brother's pieces: the group selected again by its first one
    activateDrawingTool("select");
    s().select([group()!.pieceIds[0]]);
    activateDrawingTool("m.split");
    paint();
    check(group()!.pieceIds.every((x) => x.endsWith("b")) && waiting.length === 0, "me.7 (the brother's route after Enter)");
    moveCut();
    await answer();
    await settle();
    const g7 = group()!;
    check(g7.pieceIds.every((x) => x.endsWith("b")) && sameLines(g7.cuts, splitLines().filter((l) => l.kind === "cut").map((l) => l.line)), "me.7 the brother's route came, after the change");
    const n = splitPlansMade();
    paint();
    hint();
    check(splitPlansMade() === n, `me.7 …the group's preview after it makes no plan (${splitPlansMade() - n})`);
    stop();
  }

  offTransport();
  off();
  done("Dividi e dirigi: modifica delle linee senza programma fermo (B52, B64)");
})();
