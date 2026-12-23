// Module r: «Ottimizza disegno» on strada A (stradaA.ts) run on a bench design, the result planned by the engine
// and measured with the bench's measure; the time and the engine's calls printed.
// node scripts/r-strada-a.mjs <design.nsd> <out folder> [rounds] [tries]
// Writes <out>/<name>.json = { before, after } (for module b's PNG) and <out>/<name>-tratti.json (the objects).
import "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import type { StitchDocument } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { overLines } from "./lettersOnEngine";
import { benchNumbers, emptyNumbers, measurePlan, unsewn } from "./planMeasure";
import { StitchEngine, visitShape, visitStarts } from "../../wasm/pkg/filum_wasm";
import { visitShapeWith, visitStartsWith, type StradaAEngine } from "./stradaAEngine";
import type { EngineCentre } from "./postman";
import { optimizeDesignA } from "./stradaA";
import { machineOf, overMaxOf } from "./doc";
import { fromRecipe, withGroupRecords } from "./ricetta";
import { netSide, neverWorse } from "./maiPeggio";
import { stradaAText, type StradaAReport } from "./stradaAClient";
import { setLanguage } from "../core/i18n";

const [NSD, OUT, ROUNDS, TRIES] = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2);
const name = NSD.replace(/^.*\//, "").replace(/\.nsd$/, "");
const doc = readProject(NSD, readFileSync(NSD)).doc;
const eng = new StitchEngine() as unknown as { satinCentre?: (doc: string, id: string) => unknown };
const centreOf = typeof eng.satinCentre === "function"
  ? (docJson: string, id: string) => { const r = eng.satinCentre!(docJson, id); return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre); }
  : undefined;
// rev 2251 (strada R): a group made by the «fratello minore» goes in as its columns, from the recipe (as in the app's
// worker, stradaAAnswer); before = the design as it is, the check of the sewing on those columns
const src = fromRecipe(doc);
// rev 2326 point c (as the app's worker, stradaA.worker.ts): the judge asks the engine where a visit begins and ends
const visitStartsOf = visitStartsWith(Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts }));
const visitShapeOf = visitShapeWith(Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitShape }));
const res0 = optimizeDesignA(src, { centreOf, planOf, visitStartsOf, visitShapeOf, rounds: ROUNDS ? +ROUNDS : undefined, tries: TRIES ? +TRIES : undefined });
const res = { ...res0, doc: withGroupRecords(res0.doc) };
const dump = (d: StitchDocument) => {
  const t = Date.now();
  const p = planOf(d);
  return {
    ms: Date.now() - t,
    out: {
      objects: d.objects.map((o) => ({ id: o.id, type: o.stitch.type, group: o.group ?? (o.text as { group?: string } | undefined)?.group ?? null, text: !!o.text, paths: o.paths.map((sp) => ({ closed: sp.closed, nodes: sp.nodes.map((n) => n.p) })) })),
      plan: { coords: Array.from(p.coords), flags: Array.from(p.flags), objects: Array.from(p.objects), stats: p.stats },
    },
    p,
  };
};
const b = dump(doc), a = dump(res.doc);
// the design's limit over the sewing (thresholds.overMax, rev 1989; none: 1), as «Ottimizza disegno» judges with it
const limits = { overMax: overMaxOf(doc), sewThrough: machineOf(doc).sewThrough };
const m0 = measurePlan(doc.objects, b.p, limits), m1 = measurePlan(res.doc.objects, a.p, limits);
console.log(`${name}: «Ottimizza disegno» strada A in ${res.ms} ms, chiamate al motore ${res.engineCalls} (satinCentre); piano del motore ${a.ms} ms`);
console.log(`  contatti di spigolo: usati ${res.corners.used.length} (${res.corners.used.join("; ")}), vietati dal piano vero ${res.corners.banned.length} (${res.corners.banned.join("; ")}), controlli ${res.corners.checks}`);
// for s (velocità): outside the route, and where each thread's best walk was found
console.log(`  fuori dalla strada A: ${Object.entries(res.outside).map(([k, v]) => `${k} ${v.n} volte ${v.ms} ms`).join("; ")}`);
for (const th of res.threads) console.log(`  filo ${th.thread}: migliore al giro ${th.timing.bestRound} tentativo ${th.timing.bestTry} (giri ${th.timing.rounds}); giri: ${(th.roundsLog ?? []).map((g) => `${g.round}/${g.try}${g.best ? "*" : ""}`).join(" ")}`);
for (const th of res.threads) console.log(`  filo ${th.thread}: ${th.columns} colonne, ${th.nodes} nodi; tempi ${JSON.stringify(th.timing)}; modello ${JSON.stringify(th.tot, (_k, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}`);
console.log("  prima (il disegno com'è):", JSON.stringify(benchNumbers(m0)));
console.log("  dopo (piano vero):       ", JSON.stringify(benchNumbers(m1)));
console.log("  strada a vuoto, prima / dopo:", JSON.stringify(emptyNumbers(m0)), "/", JSON.stringify(emptyNumbers(m1)));
console.log("  linee sopra colonne già cucite (mm):", overLines(m1).map((l) => l.length).sort((x, y) => y - x).slice(0, 12).map((v) => v.toFixed(2)).join(" "));
const vis = res.doc.objects.filter((o) => /-v\d+$/.test(o.id));
const sewn = new Set<number>(); for (let i = 0; i < a.p.flags.length; i++) if (!(a.p.flags[i] & (31 | 64 | 128))) sewn.add(a.p.objects[i]);
console.log(`  visite ${vis.length}, senza punti ${res.doc.objects.filter((o, k) => /-v\d+$/.test(o.id) && !sewn.has(k)).length}; passaggi ${res.doc.objects.filter((o) => /-rp\d+$/.test(o.id)).length}; oggetti ${res.doc.objects.length}`);
// what is missing (b's check, rev 1965/1966): objects with no stitches after, columns with 2 points or more not found
// again within 0.6 mm (red); a column with 1 point not found is yellow
const pSrc = src === doc ? b.p : planOf(src);
const check = unsewn({ objects: src.objects, plan: pSrc }, { objects: res.doc.objects, plan: a.p });
const miss = check.filter((m) => m.missing), one = check.filter((m) => !m.missing); // rev 1966: red from 2 points, 1 is yellow
const cols = src.objects.filter((o) => o.stitch.type === "satin" && o.visible !== false);
const r2 = (v: number) => v.toFixed(2);
console.log(`  colonne cucite del tutto: ${cols.filter((o) => !miss.some((m) => m.id === o.id)).length} su ${cols.length}${miss.length ? "; MANCA: " + miss.map((m) => `${m.name} (${m.id}) visite ${m.visits}, punti non ritrovati ${m.lost.length}/${m.points}: ${m.lost.slice(0, 6).map((q) => `${r2(q[0])};${r2(q[1])}`).join(" ")}`).join("; ") : ""}${one.length ? "; un punto non ritrovato (giallo): " + one.map((m) => `${m.name} ${r2(m.lost[0][0])};${r2(m.lost[0][1])}`).join(", ") : ""}`);
// «mai peggio di oggi» (rev 1970): the net's verdict and the message as the program writes it
{
  // the net's own cost in the program (stradaAAnswer): the two plans, the two measures and the sewing check again
  const tn = Date.now();
  const p0 = planOf(doc), p1 = planOf(res.doc);
  const again = unsewn({ objects: src.objects, plan: src === doc ? p0 : planOf(src) }, { objects: res.doc.objects, plan: p1 }).filter((m) => m.missing);
  const before = netSide(measurePlan(doc.objects, p0, limits)), after = netSide(measurePlan(res.doc.objects, p1, limits)), verdict = neverWorse(before, after, again.map((m) => m.name));
  const netMs = Date.now() - tn;
  setLanguage("it");
  console.log(`  rete «mai peggio di oggi» (${netMs} ms): tiene ${verdict.keep === "after" ? "il dopo" : "il prima"}${verdict.by ? ` (decide ${verdict.by})` : verdict.why ? ` (${verdict.why})` : ""}`);
  console.log(`  messaggio: ${stradaAText({ before, after, verdict, overMax: limits.overMax } as StradaAReport)}`);
}
writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ before: b.out, after: a.out }));
writeFileSync(`${OUT}/${name}-tratti.json`, JSON.stringify({ objects: res.doc.objects, report: { ms: res.ms, engineCalls: res.engineCalls, corners: res.corners, unsewn: check, threads: res.threads } }));
