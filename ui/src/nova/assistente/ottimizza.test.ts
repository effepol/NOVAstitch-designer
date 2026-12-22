// Module p: optimize_order (contracts rev 2033–2045), through the bridge, on module r's real commands. Strada A
// runs in a stand-in Worker (the worker's own function on Node's engine, as r's comandiA.test.ts); 0's
// confirmation answers through setConfirmWholeOpener.
//  1 without user_confirmed: refused, no window, the design as it was
//  2 optimize without design_finished: refused with the question of rev 2034
//  3 from the chat app, no answer in 2 minutes: confirmed false, «entro 2 minuti», window from "bridge", nothing done
//  4 from the program's chat, cancelled: confirmed false, window from "assistant"
//  5 confirmed: confirmed true, changed true, the new order, one Undo step, the design optimized
//  6 optimize on an optimized design: refused «optimized» with r's text, no window
//  7 unoptimize confirmed: the design before back, r's message, one Undo step
//  8 unoptimize on a design not optimized: refused «not_optimized», no window
//  9 the design changed while the window was open: refused «changed», nothing applied, «Rileggi»
// 10 no improvement (one column alone): confirmed true, changed false
// 11 unoptimize while an optimization runs: refused «running», no window
// 12 r's outcome (lastOptimizeOutcome, rev 2126, 2251): «worse» (one trim more): left as it is, why worse, r's
//    «Nessun miglioramento trovato» and no «Applica lo stesso» window any more; in 5 and 10 the message is r's

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { runCommandAsync } from "../core/commands";
import { setConfirmWholeOpener, type WholeAction, type WholeAnswer, type WholeOptions } from "../core/confirmWhole";
import { setLanguage } from "../core/i18n";
import { setAnywayOpener } from "../core/anyway";
import { neverWorse } from "../optimizer/maiPeggio";
import { installFilumCommands } from "../core/filumCommands";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "../optimizer/stradaAEngine";
import { install as installOptimizer } from "../optimizer/install";
import { designOptimized } from "../optimizer/deoptimize";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

const eng = new StitchEngine() as unknown as StradaAEngine;
let asked = 0;
let delay = 0;
let tamper: ((a: ReturnType<typeof stradaAAnswer>) => ReturnType<typeof stradaAAnswer>) | null = null;
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object }) {
    asked++;
    setTimeout(() => this.onmessage?.({ data: (tamper ?? ((a) => a))(stradaAAnswer(eng, data)) }), delay);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
useStore.setState({ toast: () => undefined } as never);
const confirms: [WholeAction, WholeOptions][] = [];
let answer: WholeAnswer = "confirmed";
let during: (() => void) | null = null;
setConfirmWholeOpener(async (action, opts) => {
  confirms.push([action, opts]);
  during?.();
  return answer;
});

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })) };
const s = () => useStore.getState();
const ids = (d: StitchDocument = s().doc) => d.objects.map((o) => o.id).join(" ");
const reset = () => {
  confirms.length = 0;
  asked = 0;
  answer = "confirmed";
  during = null;
};

void (async () => {
  setLanguage("it");
  installFilumCommands();
  installOptimizer();
  installTools();
  const app: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  const chat: Gate = { ...app, inProgram: true };
  let n = 0;
  const call = (gate: Gate, args: Record<string, unknown>) => handleRequest({ id: ++n, tool: "optimize_order", args }, gate);
  const res = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const why = (r: WindowReply) => (r.ok ? "ok" : `${r.code}: ${r.reason}`);
  const yes = { action: "optimize", user_confirmed: true, design_finished: true };

  // 1
  s().setDoc(doc);
  reset();
  let r = await call(chat, { action: "optimize", user_confirmed: false, design_finished: true });
  check(!r.ok && r.code === "needs_confirmation" && r.field === "user_confirmed" && confirms.length === 0 && s().doc === doc, `1 without the user's yes: refused, no window (${why(r)})`);
  r = await call(chat, { action: "unoptimize" });
  check(!r.ok && r.code === "bad_argument" && confirms.length === 0, `  user_confirmed left out: refused by the schema (${why(r)})`);

  // 2
  r = await call(chat, { action: "optimize", user_confirmed: true });
  check(!r.ok && r.code === "design_not_finished" && /Hai finito il disegno\? Ottimizza va fatto a disegno finito/.test(r.reason) && confirms.length === 0 && asked === 0, `2 design not said finished: the question of rev 2034 (${why(r)})`);

  // 3
  reset();
  answer = "expired";
  r = await call(app, yes);
  let o = res(r);
  check(o?.confirmed === false && o?.changed === false && /entro 2 minuti: annullato/.test(o?.message) && s().doc === doc && asked === 0, `3 no answer: confirmed false, nothing done (${JSON.stringify(o)})`);
  check(confirms.length === 1 && confirms[0][0] === "optimize" && confirms[0][1].from === "bridge", `  the window from the chat app: "bridge" (${JSON.stringify(confirms)})`);

  // 4
  reset();
  answer = "cancelled";
  o = res(await call(chat, yes));
  check(o?.confirmed === false && o?.changed === false && /annullato/.test(o?.message) && /chiedi all'utente/.test(o?.message) && s().doc === doc && confirms[0]?.[1].from === "assistant", `4 cancelled in the program's chat: confirmed false, window from "assistant" (${JSON.stringify(o)})`);

  // 5
  reset();
  const past = s().past.length;
  o = res(await call(chat, yes));
  const opt = s().doc;
  check(o?.confirmed === true && o?.changed === true && designOptimized(opt) && s().past.length === past + 1 && o?.can_undo === true, `5 confirmed: optimized, one Undo step (${ids()}; ${o?.message})`);
  check(/^Ottimizza disegno: .* da \d+(\.\d+)? a \d+.*Un passo di Annulla\.$/.test(o?.message) && o?.why === undefined, `  the message is r's, before → after (${o?.message})`);
  check(Array.isArray(o?.order) && o!.order.map((x: any) => x.id).join(" ") === ids() && o!.order[0].place === 1, "  the answer has the new order");

  // 6
  reset();
  r = await call(chat, yes);
  check(!r.ok && r.code === "optimized" && /prima De-ottimizza/.test(r.reason) && confirms.length === 0 && asked === 0 && s().doc === opt, `6 already optimized: refused before the window (${why(r)})`);

  // 7
  reset();
  o = res(await call(app, { action: "unoptimize", user_confirmed: true }));
  check(o?.confirmed === true && o?.changed === true && ids() === "A B C" && !designOptimized(s().doc) && /tornato il disegno di prima/.test(o?.message) && confirms[0]?.[0] === "deoptimize" && confirms[0]?.[1].from === "bridge", `7 unoptimize: the design before back (${ids()}; ${o?.message})`);
  s().undo();
  check(s().doc === opt, "  one Undo step: the optimized design again");

  // 8
  s().setDoc(doc);
  reset();
  r = await call(chat, { action: "unoptimize", user_confirmed: true });
  check(!r.ok && r.code === "not_optimized" && confirms.length === 0 && s().doc === doc, `8 not optimized: refused, no window (${why(r)})`);

  // 9
  reset();
  during = () => s().commit((d) => ({ ...d, objects: [...d.objects].reverse() }));
  r = await call(chat, yes);
  const edited = s().doc;
  check(!r.ok && r.code === "changed" && /Rileggi il disegno/.test(r.reason) && ids(edited) === "C B A" && !designOptimized(edited), `9 changed while the window was open: refused, the user's change kept, nothing applied (${why(r)})`);

  // 10
  s().setDoc({ ...doc, objects: doc.objects.slice(0, 1) });
  reset();
  const one = s().doc;
  o = res(await call(chat, yes));
  check(o?.confirmed === true && o?.changed === false && s().doc === one && !designOptimized(one) && o?.why === "same", `10 no improvement: confirmed true, changed false, why same (${JSON.stringify(o)})`);
  check(o?.message === "Nessun miglioramento trovato. Il disegno è rimasto com'è: l'ottimizzato non migliorava nessuna voce.", `  r's text, the why in words, no «Applica lo stesso» (${o?.message})`);

  // 11
  s().setDoc(doc);
  reset();
  delay = 30;
  const running = runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  await new Promise((x) => setTimeout(x, 5));
  const confirmsBefore = confirms.length;
  r = await call(chat, { action: "unoptimize", user_confirmed: true });
  await running;
  check(!r.ok && r.code === "running" && confirms.length === confirmsBefore, `11 while an optimization runs: refused «running», no window (${why(r)})`);

  // 12
  delay = 0;
  s().setDoc(doc);
  reset();
  let asked12 = false;
  setAnywayOpener(async () => ((asked12 = true), false));
  tamper = (a) => {
    const after = { ...a.report.before, trims: a.report.before.trims + 1 };
    return { ...a, report: { ...a.report, after, verdict: neverWorse(a.report.before, after) } };
  };
  o = res(await call(app, yes));
  await new Promise((x) => setTimeout(x, 0));
  check(o?.confirmed === true && o?.changed === false && o?.why === "worse" && s().doc === doc && !asked12, `12 worse: left as it is, why worse, no «Applica lo stesso» window (rev 2251) (${JSON.stringify(o)})`);
  check(/^Nessun miglioramento trovato\. .*avrebbe peggiorato/.test(o?.message) && !/Applica lo stesso/.test(o?.message), `  r's text, why worse in words (${o?.message})`);
  tamper = null;
  setAnywayOpener(null);

  done("assistente/ottimizza");
})();
