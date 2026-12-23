// Module r, rev 2304 point 2 and rev 2305 point 2: the judge of strada A against the metro, on the plan the engine
// really sews after «Ottimizza disegno», item by item: thread in sight, over not allowed, trims,
// travel. Run with scripts/r-giudice-metro.mjs <design.nsd | corpus:all> <out dir> [rounds] [tries].
// For each design it writes <out>/<name>.gm.json:
// - judge: the chosen candidate's numbers, summed over the threads (tot: sightLen, overNo mm, trims, empty), and its
//   moves (kind, mm, mm in sight and over not allowed as the judge counts them, the line it read);
// - metro: the metro's numbers on the final plan (sight, overNotAllowed + fillNotAllowed, trims, travel with thread),
//   and every stretch in sight or over not allowed, with the object that sews it (its id: «-rp» a passage, «-v» a visit).
// No fix here: the list of the differences, grouped by cause, is made from these files (codice/giudice-metro.py).
import "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import type { StitchDocument } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { measurePlan } from "./planMeasure";
import { StitchEngine, visitShape, visitStarts } from "../../wasm/pkg/filum_wasm";
import { visitShapeWith, visitStartsWith, type StradaAEngine } from "./stradaAEngine";
import type { EngineCentre } from "./postman";
import { optimizeDesignA } from "./stradaA";
import { machineOf, overMaxOf } from "./doc";
import { corpus } from "../sequence/corpus";

const [SRC, OUT, ROUNDS, TRIES] = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2);
const eng = new StitchEngine() as unknown as { satinCentre?: (doc: string, id: string) => unknown };
const centreOf = typeof eng.satinCentre === "function"
  ? (docJson: string, id: string) => { const r = eng.satinCentre!(docJson, id); return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre); }
  : undefined;
// rev 2326 point c (as the app's worker): the judge asks the engine where a visit begins and ends
const visitStartsOf = visitStartsWith(Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts }));
// cause 3c: VSH=0 measures without the visits' shapes
const visitShapeOf = (globalThis as unknown as { process: { env: Record<string, string> } }).process.env.VSH === "0" ? undefined : visitShapeWith(Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitShape }));
const designs: { name: string; doc: StitchDocument }[] = SRC === "corpus:all"
  ? corpus().map(({ name, doc }) => ({ name: `b27-${name.replace(/[^a-z0-9]+/gi, "-")}`, doc }))
  : [{ name: SRC.replace(/^.*\//, "").replace(/\.nsd$/, ""), doc: readProject(SRC, readFileSync(SRC)).doc }];
const r3 = (v: number) => Math.round(v * 1000) / 1000;
for (const { name, doc } of designs) {
  const t0 = Date.now();
  const res = optimizeDesignA(doc, { centreOf, planOf, visitStartsOf, visitShapeOf, rounds: ROUNDS ? +ROUNDS : undefined, tries: TRIES ? +TRIES : undefined });
  const ms = Date.now() - t0;
  const pl = planOf(res.doc);
  const limits = { overMax: overMaxOf(doc), sewThrough: machineOf(doc).sewThrough };
  const m = measurePlan(res.doc.objects, pl, limits);
  const sum = (k: string) => res.threads.reduce((t, th) => t + (th.tot[k] ?? 0), 0);
  const out = {
    name, ms, changed: res.doc !== doc, threads: res.threads.length,
    judge: {
      sight: r3(sum("sightLen")), overNo: r3(sum("overNo")), trims: sum("trims"), travel: r3(sum("empty")), overOk: r3(sum("overOkLen")), sparse: r3(sum("sparseLen")),
      moves: res.threads.flatMap((th) => th.moves.map((mv) => ({ thread: th.thread, kind: mv.kind, key: mv.key, w: r3(mv.w), vis: r3(mv.vis ?? 0), no: r3(mv.no ?? 0), line: (mv.line ?? [mv.a, mv.b]).map((q) => [r3(q[0]), r3(q[1])]) }))),
    },
    // B15 (23/12): the tie stitches of the final plan (FLAG.TIE = 32), to see how many mm of the differences touch them
    ties: Array.from({ length: pl.flags.length }, (_, i) => i).filter((i) => pl.flags[i] & 32).map((i) => [r3(pl.coords[2 * i]), r3(pl.coords[2 * i + 1])]),
    metro: {
      sight: r3(m.sight), overNo: r3(m.overNotAllowed + (m.fillNotAllowed ?? 0)), trims: m.trims, travel: r3(m.emptyWithThread), overOk: r3(m.overAllowed),
      // every stretch that moves the thread, its length by the object that sews it (the travel, object by object)
      travelBy: m.segments.reduce<Record<string, number>>((t, s) => { const id = s.i === undefined ? "" : res.doc.objects[pl.objects[s.i]]?.id ?? ""; t[id] = r3((t[id] ?? 0) + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])); return t; }, {}),
      emptyBy: Object.fromEntries(Object.entries(m.emptyBy ?? {}).map(([k, v]) => [k, r3(v)])),
      segs: m.segments.flatMap((s) => (s.vis ?? 0) > 1e-9 || s.no ? [{ a: [r3(s.a[0]), r3(s.a[1])], b: [r3(s.b[0]), r3(s.b[1])], vis: r3(s.vis ?? 0), on: r3(s.on ?? 0), no: !!s.no, id: s.i === undefined ? "" : res.doc.objects[pl.objects[s.i]]?.id ?? "", type: s.i === undefined ? "" : res.doc.objects[pl.objects[s.i]]?.stitch.type ?? "" }] : []),
    },
  };
  writeFileSync(`${OUT}/${name}.gm.json`, JSON.stringify(out));
  console.log(`${name}: ${ms} ms; giudice vista ${out.judge.sight.toFixed(1)} non amm. ${out.judge.overNo.toFixed(1)} rasafili ${out.judge.trims} viaggio ${out.judge.travel.toFixed(1)}; metro vista ${out.metro.sight.toFixed(1)} non amm. ${out.metro.overNo.toFixed(1)} rasafili ${out.metro.trims} viaggio ${out.metro.travel.toFixed(1)}`);
}
