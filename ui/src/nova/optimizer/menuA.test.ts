// Module r: «Ottimizza disegno» of the menu on strada A (Signor Poletti, rev 1947). Filum's optimizeOrder asks 0's
// replacement; r's runs strada A in its worker (here a stand-in Worker answering with the worker's own function on
// Node's engine) and the result is applied as one Undo step, with the message before → after.
// - a.1 the menu's action gives strada A's design (visits of the columns), the same as the worker's function;
// - a.2 one Undo step: Undo gives the design back as it was;
// - a.3 the message (rev 1970): what it did, before → after for every measure that changes;
// - a.4 a worker that fails: nothing applied, an error message;
// «mai peggio di oggi» (rev 1970):
// - a.5 exact parity (one column alone): left as it is, no Undo step, the message says so;
// - a.6 one trim more (the worker's answer altered): left as it is, why in the message; «Applica lo stesso» applies
//   strada A's design as one Undo step;
// - a.7 a red: left as it is, «Applica lo stesso» not offered.
// technical report (rev 2018–2019):
// - a.8 one report in each case (applied, left as it is, red), none when the worker fails; 0's names, r's numbers.

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { replaceAction } from "../core/actionReplacement";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { applyAnyway, canApplyAnyway, install } from "./install";
import { neverWorse } from "./maiPeggio";
import { setTechReportOpener, type NovaTechReport } from "../core/techReport";

const eng = new StitchEngine() as unknown as StradaAEngine;
let fail = false;
// alters the worker's answer (a.6, a.7)
let tamper: ((a: ReturnType<typeof stradaAAnswer>) => ReturnType<typeof stradaAAnswer>) | null = null;
const posted: unknown[] = [];
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object }) {
    posted.push(data.params);
    // an altered verdict (a.6, a.7) is the technical report's too, as in the worker, which makes both from one verdict
    const answer = () => { const a = (tamper ?? ((x) => x))(stradaAAnswer(eng, data)); const v = a.report.verdict; return { ...a, report: { ...a.report, tech: { ...a.report.tech, verdict: { ...v, winner: v.keep === "after" ? "stradaA" : "net" } } } }; };
    setTimeout(() => this.onmessage?.({ data: fail ? { ok: false, error: "prova" } : answer() }), 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
const toasts: { text: string; kind?: string }[] = [];
useStore.setState({ toast: (text: string, kind?: string) => void toasts.push({ text, kind }) } as never);
install();
const reports: NovaTechReport[] = [];
setTechReportOpener((r) => void reports.push(r));

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
// three columns as drawn, a trim between B and C: strada A sews them in one go (trims 2 → 1)
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })) };

void (async () => {
  useStore.getState().setDoc(doc);
  const start = useStore.getState().doc;
  const past = useStore.getState().past.length;
  const ran = await replaceAction("optimizeOrder");
  const now = useStore.getState().doc;
  const want = stradaAAnswer(eng, { doc: start, params: { rounds: 150, tries: 400 } }).doc;
  check(ran && JSON.stringify(now.objects) === JSON.stringify(want.objects) && now.objects.some((o) => (o as { visitOf?: string }).visitOf), `a.1 the menu gives strada A's design (${now.objects.map((o) => o.id).join(" ")}; worker asked with ${JSON.stringify(posted[0])})`);
  check(useStore.getState().past.length === past + 1, "a.2 one Undo step");
  useStore.getState().undo();
  check(useStore.getState().doc.objects.map((o) => o.id).join() === "A,B,C", "a.2 Undo: the design as it was");
  const msg = toasts.find((x) => x.kind === "info" && /(da|from) \d+ (a|to) \d+/.test(x.text));
  check(!!msg && !/(com'è|as it is)/.test(msg.text), `a.3 the message before → after (${msg?.text})`);
  fail = true;
  toasts.length = 0;
  const before = useStore.getState().doc;
  await replaceAction("optimizeOrder");
  check(useStore.getState().doc === before && toasts.some((x) => x.kind === "error"), `a.4 a worker that fails: nothing applied, an error message (${toasts.map((x) => x.text).join(" | ")})`);
  fail = false;

  // a.5 one column alone: strada A cannot do better than the design as it is
  toasts.length = 0;
  useStore.getState().setDoc({ ...doc, objects: doc.objects.slice(0, 1) });
  const one = useStore.getState().doc, past5 = useStore.getState().past.length;
  await replaceAction("optimizeOrder");
  const said5 = toasts.map((x) => x.text).join(" | ");
  // NOVAstitch (module 0, contract rev 2197): nothing improved: the notice «Nessun miglioramento trovato»
  check(useStore.getState().doc === one && useStore.getState().past.length === past5 && /(Nessun miglioramento trovato|No improvement found)/.test(said5), `a.5 parity: left as it is, no Undo step (${said5})`);

  // a.6 one trim more than the design as it is
  toasts.length = 0;
  useStore.getState().setDoc(doc);
  const two = useStore.getState().doc, past6 = useStore.getState().past.length;
  // rev 2066 A: the design before has a connection of its own measured (1.1 mm over the column it leaves), so the
  // altered answer is the design before with one trim more
  tamper = (a) => { const after = { ...a.report.before, trims: a.report.before.trims + 1 }; return { ...a, report: { ...a.report, after, verdict: neverWorse(a.report.before, after) } }; };
  await replaceAction("optimizeOrder");
  const said6 = toasts.map((x) => x.text).join(" | ");
  const kept6 = useStore.getState().doc === two && useStore.getState().past.length === past6;
  const offered = canApplyAnyway();
  const applied = applyAnyway();
  const now6 = useStore.getState().doc;
  check(kept6 && /(com'è|as it is)/.test(said6) && /(rasafili|trims)/.test(said6) && offered && applied && now6 !== two && now6.objects.some((o) => (o as { visitOf?: string }).visitOf) && useStore.getState().past.length === past6 + 1, `a.6 one trim more: left as it is (${said6}); «Applica lo stesso» applies it, one Undo step (${offered}, ${applied})`);

  // a.7 a red in strada A's design
  toasts.length = 0;
  useStore.getState().setDoc(doc);
  const three = useStore.getState().doc;
  tamper = (a) => ({ ...a, report: { ...a.report, verdict: neverWorse(a.report.before, a.report.after, ["B"]) } });
  await replaceAction("optimizeOrder");
  const said7 = toasts.map((x) => x.text).join(" | ");
  check(useStore.getState().doc === three && /(scucita|unsewn)/.test(said7) && !canApplyAnyway() && !applyAnyway(), `a.7 a red: left as it is, «Applica lo stesso» not offered (${said7})`);
  tamper = null;

  // a.8 the technical report: a.1, a.5, a.6 and a.7 (not a.4, the worker failed)
  await new Promise((r) => setTimeout(r, 0));
  const [r1] = reports;
  const names = ["v", "machine", "build", "design", "params", "timing", "before", "after", "verdict"];
  check(
    reports.length === 4 &&
      names.every((k) => k in r1) &&
      r1.design.objects === 3 && r1.design.columns === 3 && r1.design.threads === 1 && r1.design.stitchesBefore > 0 && r1.design.stitchesAfter > 0 &&
      r1.params.rounds === 150 && r1.params.tries === 400 && r1.params.stall === 20 && r1.params.candidates === 12 && r1.params.sewThrough > 0 && r1.params.trimOver > 0 && r1.params.thresholds.overMax === 1 &&
      r1.timing.totalMs >= r1.timing.planMeasureMs && r1.timing.rounds >= 1 && r1.timing.bestRound >= 1 && r1.machine.usedCores === 1 &&
      r1.verdict.winner === "stradaA" && reports.slice(1).every((r) => r.verdict.winner === "net") &&
      reports[3].after.reds === 0 && r1.before.reds === 0 && r1.before.yellows === 0,
    `a.8 one technical report per case (${reports.length}: ${reports.map((r) => r.verdict.winner).join(", ")}); design ${JSON.stringify(r1?.design)}, params ${JSON.stringify(r1?.params)}, rounds ${r1?.timing.rounds}/${r1?.timing.bestRound}`,
  );
  // a.9 «Applica lo stesso» writes the fabric the design was made for in its entry of nova.optimizations, in the same
  // Undo step (module 0's withFabricRecord, rev 2222/2225): a fabric with its preset; a preset not valid → null; no
  // preset → null. A fabric the standard does not know does not get here (the engine refuses the document): 0's
  // tessutoOttimizza.test has it
  type Opt = { algorithm?: string; fabric?: unknown };
  const optsOf = (d: StitchDocument) => ((d.nova as { optimizations?: Opt[] } | undefined)?.optimizations ?? []);
  const anyway = async (fabric: string, preset: unknown) => {
    tamper = (a) => { const after = { ...a.report.before, trims: a.report.before.trims + 1 }; return { ...a, report: { ...a.report, after, verdict: neverWorse(a.report.before, after) } }; };
    useStore.getState().setDoc({ ...doc, fabric, nova: { ...doc.nova, fabricPreset: preset } } as StitchDocument);
    const start = useStore.getState().doc, past = useStore.getState().past.length;
    await replaceAction("optimizeOrder");
    const applied = applyAnyway();
    const now = useStore.getState().doc;
    const entry = optsOf(now).filter((x) => x.algorithm === "r/A").at(-1);
    const step = useStore.getState().past.length === past + 1;
    useStore.getState().undo();
    const back = useStore.getState().doc === start;
    tamper = null;
    return { applied, entry, step, back };
  };
  const k = await anyway("denim", { id: "jeans", rev: 3 });
  check(k.applied && k.step && k.back && JSON.stringify(k.entry?.fabric) === JSON.stringify({ fabric: "denim", preset: { id: "jeans", rev: 3 } }), `a.9 known fabric with preset: the block in the entry, one Undo step, Undo takes it away (${JSON.stringify(k.entry?.fabric)})`);
  const n = await anyway("knit", { id: "maglia", rev: -1 });
  check(n.applied && n.step && JSON.stringify(n.entry?.fabric) === JSON.stringify({ fabric: "knit", preset: null }), `a.9 preset not valid: preset null (${JSON.stringify(n.entry?.fabric)})`);
  const u = await anyway("cotton", undefined);
  check(u.applied && u.step && u.back && JSON.stringify(u.entry?.fabric) === JSON.stringify({ fabric: "cotton", preset: null }), `a.9 no preset: preset null (${JSON.stringify(u.entry?.fabric)})`);

  setTechReportOpener(null);
  done("menuA");
})();
