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

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { replaceAction } from "../core/actionReplacement";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { applyAnyway, canApplyAnyway, install } from "./install";
import { neverWorse } from "./maiPeggio";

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
    setTimeout(() => this.onmessage?.({ data: fail ? { ok: false, error: "prova" } : (tamper ?? ((a) => a))(stradaAAnswer(eng, data)) }), 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
const toasts: { text: string; kind?: string }[] = [];
useStore.setState({ toast: (text: string, kind?: string) => void toasts.push({ text, kind }) } as never);
install();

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
  check(useStore.getState().doc === one && useStore.getState().past.length === past5 && /(com'è|as it is)/.test(said5), `a.5 parity: left as it is, no Undo step (${said5})`);

  // a.6 one trim more than the design as it is
  toasts.length = 0;
  useStore.getState().setDoc(doc);
  const two = useStore.getState().doc, past6 = useStore.getState().past.length;
  tamper = (a) => { const after = { ...a.report.after, trims: a.report.before.trims + 1 }; return { ...a, report: { ...a.report, after, verdict: neverWorse(a.report.before, after) } }; };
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
  done("menuA");
})();
