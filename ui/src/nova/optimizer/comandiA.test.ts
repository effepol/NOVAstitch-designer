// Module r: «Ottimizza disegno» and «De-ottimizza» as commands (rev 2031–2038; agreement with 0 and p). Strada A runs in a
// stand-in Worker (the worker's own function on Node's engine), 0's confirmation answers through setConfirmWholeOpener.
// - c.1 from the menu: 0's confirmation once (replaceAction's), strada A's design with its record; the bar says «De-ottimizza»;
// - c.2 «Ottimizza» on an optimized design: refused (menu: the message through 0's canRun; Assistant: CommandError "optimized"), no confirmation;
// - c.3 «De-ottimizza» from the bar: the confirmation (not edited since), Cancel changes nothing; confirmed, the design
//   before back whole as one Undo step, the message; Undo gives the optimized design back;
// - c.4 changed since (order moved): the confirmation says the changes are lost;
// - c.5 not optimized: the reason, no confirmation (menu: message; bridge: CommandError "not_optimized");
// - c.6 from the Assistant: the confirmation with from "assistant"; "expired" → CommandError, the worker not asked;
//   confirmed → strada A's design, one Undo step; lastOptimizeOutcome() (for module p): changed, the message;
// - c.7 while strada A runs: «De-ottimizza» refused with "running";
// - c.8 «mai peggio» leaves the design as it is (one column alone): no record, the design is not optimized, the bar
//   (lastOptimizeOutcome(): not changed, why, the message «Nessun miglioramento trovato», rev 2251);
//   keeps «Ottimizza»;
// - c.9 one trim more (the answer altered), rev 2251: no «Applica lo stesso» window, the design as it is, not
//   optimized, the bar says «Ottimizza»;
// - c.10 Stop in the progress window: nothing applied, not optimized;
// - c.11 (board B204) a stop on a piece that is not locked: the confirmation says so, from the menu and from the Assistant;
//   not when each stop is on a locked piece or in an
//   appliqué lettering, nor for «De-ottimizza».

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { replaceAction } from "../core/actionReplacement";
import { runCommandAsync, CommandError } from "../core/commands";
import { setConfirmWholeOpener, type WholeAction, type WholeAnswer, type WholeOptions } from "../core/confirmWhole";
import { deoptimizeFor } from "../core/optimizeButton";
import { setAnywayOpener } from "../core/anyway";
import { setProgressOpener } from "../core/progress";
import { neverWorse } from "./maiPeggio";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { install, lastOptimizeOutcome, optimizingNow } from "./install";
import { designOptimized, recordA } from "./deoptimize";
import type { DesignObject } from "../../types";
import { looseStop } from "./fermataLibera";

const eng = optimizerEngine();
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
const toasts: { text: string; kind?: string }[] = [];
useStore.setState({ toast: (text: string, kind?: string) => void toasts.push({ text, kind }) } as never);
const confirms: [WholeAction, WholeOptions][] = [];
let answer: WholeAnswer = "confirmed";
setConfirmWholeOpener(async (action, opts) => {
  confirms.push([action, opts]);
  return answer;
});
install();

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })) };
const s = () => useStore.getState();
const ids = (d: StitchDocument = s().doc) => d.objects.map((o) => o.id).join(" ");
const codeOf = async (f: () => Promise<void>): Promise<string> => {
  try {
    await f();
    return "none";
  } catch (e) {
    return e instanceof CommandError ? e.code : `other: ${(e as Error).message}`;
  }
};
const reset = () => {
  confirms.length = 0;
  toasts.length = 0;
  asked = 0;
  answer = "confirmed";
};

void (async () => {
  // c.1
  s().setDoc(doc);
  reset();
  await replaceAction("optimizeOrder");
  const opt = s().doc;
  check(confirms.length === 1 && confirms[0][0] === "optimize" && confirms[0][1].from === "menu", `c.1 from the menu one confirmation (${JSON.stringify(confirms)})`);
  check(designOptimized(opt) && !!recordA(opt)?.before && ids({ ...opt, objects: recordA(opt)!.before!.objects }) === "A B C", `c.1 strada A's design with its record (${ids(opt)})`);
  check(!!deoptimizeFor(opt) && !deoptimizeFor(doc), "c.1 the bar: «De-ottimizza» on the optimized design only");

  // c.2
  reset();
  await replaceAction("optimizeOrder");
  check(s().doc === opt && asked === 0 && confirms.length === 0 && toasts.some((x) => /già ottimizzato|already optimised/.test(x.text)), `c.2 menu on an optimized design: refused with the message before any confirmation (${toasts.map((x) => x.text).join(" | ")}; ${JSON.stringify(confirms)})`);
  reset();
  const c2 = await codeOf(() => runCommandAsync("r.optimize.design", {}, { source: "assistant" }));
  check(c2 === "optimized" && confirms.length === 0 && asked === 0 && s().doc === opt, `c.2 Assistant on an optimized design: CommandError ${c2}, no confirmation`);

  // c.3
  reset();
  answer = "cancelled";
  const past = s().past.length;
  await deoptimizeFor(s().doc)!.run();
  check(s().doc === opt && confirms.length === 1 && confirms[0][0] === "deoptimize" && confirms[0][1].editedSince === false && confirms[0][1].from === "menu", `c.3 Cancel: nothing changes (${JSON.stringify(confirms)})`);
  reset();
  await deoptimizeFor(s().doc)!.run();
  check(ids() === "A B C" && JSON.stringify(s().doc.objects) === JSON.stringify(doc.objects) && !designOptimized(s().doc), `c.3 confirmed: the design before back whole (${ids()})`);
  check(s().past.length === past + 1 && toasts.some((x) => /tornato il disegno|design before is back/.test(x.text)), `c.3 one Undo step and the message (${toasts.map((x) => x.text).join(" | ")})`);
  s().undo();
  check(s().doc === opt, "c.3 Undo: the optimized design again");

  // c.4
  reset();
  answer = "cancelled";
  // B137 (rev 2935): the window no longer changes the order of an optimized design; one changed by a version before,
  // saved and opened again
  s().setDoc(structuredClone({ ...s().doc, objects: [...s().doc.objects].reverse() }));
  await deoptimizeFor(s().doc)!.run();
  check(confirms[0]?.[1].editedSince === true, `c.4 changed since: the confirmation says what is lost (${JSON.stringify(confirms)})`);

  // c.5
  s().setDoc(doc);
  reset();
  await runCommandAsync("r.deoptimize.design", {});
  check(s().doc === doc && confirms.length === 0 && toasts.some((x) => /non è ottimizzato|not optimised/.test(x.text)), `c.5 menu, not optimized: the reason (${toasts.map((x) => x.text).join(" | ")})`);
  reset();
  const c5 = await codeOf(() => runCommandAsync("r.deoptimize.design", {}, { source: "bridge" }));
  check(c5 === "not_optimized" && confirms.length === 0, `c.5 bridge, not optimized: CommandError ${c5}`);

  // c.6
  reset();
  answer = "expired";
  const c6 = await codeOf(() => runCommandAsync("r.optimize.design", {}, { source: "assistant" }));
  check(c6 === "expired" && asked === 0 && s().doc === doc && confirms[0]?.[1].from === "assistant", `c.6 Assistant, no answer: CommandError ${c6}, worker not asked`);
  reset();
  const past6 = s().past.length;
  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  check(JSON.stringify(s().doc.objects) === JSON.stringify(opt.objects) && s().past.length === past6 + 1 && confirms.length === 1, `c.6 Assistant, confirmed: strada A's design, one Undo step (${ids()})`);
  const o6 = lastOptimizeOutcome();
  check(o6?.changed === true && o6.why === undefined && /^Ottimizza disegno: |^Optimi[sz]e design: /.test(o6.text), `c.6 lastOptimizeOutcome: changed, the message (${JSON.stringify(o6)})`);

  // c.7
  s().setDoc(doc);
  reset();
  delay = 30;
  const running = runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  await new Promise((r) => setTimeout(r, 5));
  const c7 = await codeOf(() => runCommandAsync("r.deoptimize.design", {}, { source: "assistant" }));
  await running;
  check(c7 === "running" && !optimizingNow() && designOptimized(s().doc), `c.7 while strada A runs: «De-ottimizza» refused (${c7})`);

  // c.8
  delay = 0;
  s().setDoc({ ...doc, objects: doc.objects.slice(0, 1) });
  reset();
  const one = s().doc;
  await replaceAction("optimizeOrder");
  check(s().doc === one && !designOptimized(s().doc) && !deoptimizeFor(s().doc) && !recordA(s().doc), `c.8 «mai peggio», left as it is: not optimized, the bar says «Ottimizza» (${toasts.map((x) => x.text).join(" | ")})`);
  reset();
  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  check(s().doc === one && !designOptimized(s().doc) && !deoptimizeFor(s().doc), "c.8 the same from the Assistant");
  const o8 = lastOptimizeOutcome();
  check(o8?.changed === false && !!o8.why && /Nessun miglioramento trovato|No improvement found/.test(o8.text), `c.8 lastOptimizeOutcome: not changed, why and the message for module p (${JSON.stringify(o8)})`);

  // c.9
  // rev 2066 A: the design before has a connection of its own measured (A → B, 1.13 mm over A), so the altered answer
  // is the design before with one trim more
  tamper = (a) => { const after = { ...a.report.before, trims: a.report.before.trims + 1 }; return { ...a, report: { ...a.report, after, verdict: neverWorse(a.report.before, after) } }; };
  {
    s().setDoc(doc);
    reset();
    let asked9 = false;
    setAnywayOpener(async () => ((asked9 = true), true));
    await replaceAction("optimizeOrder");
    await new Promise((r) => setTimeout(r, 0));
    const d9 = s().doc;
    check(!asked9 && d9 === doc && !designOptimized(d9) && !deoptimizeFor(d9), "c.9 one trim more: no «Applica lo stesso» window, not optimized, the bar says «Ottimizza»");
  }
  setAnywayOpener(null);
  tamper = null;

  // c.10
  s().setDoc(doc);
  reset();
  delay = 30;
  setProgressOpener(() => ({ close: () => {}, stopped: new Promise((r) => setTimeout(r, 5)) }));
  await replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 40));
  check(s().doc === doc && !designOptimized(s().doc) && !deoptimizeFor(s().doc), `c.10 Stop: nothing applied, not optimized (${toasts.map((x) => x.text).join(" | ")})`);
  setProgressOpener(null);

  // c.11
  answer = "cancelled";
  const noted = async (stop: object, ask: () => Promise<unknown>) => {
    s().setDoc({ ...doc, objects: doc.objects.map((o) => (o.id === "B" ? { ...o, ...stop } : o)) });
    reset();
    await ask().catch(() => {});
    return `${confirms.length} ${confirms[0]?.[1].note ?? "none"}`;
  };
  const menu = () => replaceAction("optimizeOrder"), assistant = () => runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  const [says, locked, none] = [{ stopAfter: true }, { stopAfter: true, locked: true }, {}];
  const line = `1 ${looseStop({ ...doc, objects: doc.objects.map((o) => ({ ...o, stopAfter: true })) })}`;
  const got = [await noted(says, menu), await noted(says, assistant), await noted(locked, menu), await noted(locked, assistant), await noted(none, menu)];
  check(line.length > 20 && got.join("|") === [line, line, "1 none", "1 none", "1 none"].join("|"), `c.11 a stop on a free piece is said before «Optimise» (${got.join(" | ")})`);
  const applique = doc.objects.map((o, i) => ({ ...o, stopAfter: true, text: { group: "g", letter: 0, glyph: "A" }, stitch: i ? o.stitch : { type: "running", length: 2.5 } }) as unknown as DesignObject);
  check(looseStop({ ...doc, objects: applique }) === null, "c.11 not for the stops of an appliqué lettering, which «Optimise» holds");
  answer = "confirmed";
  s().setDoc({ ...doc, objects: doc.objects.map((o) => (o.id === "B" ? { ...o, stopAfter: true } : o)) });
  await replaceAction("optimizeOrder");
  reset();
  await deoptimizeFor(s().doc)!.run();
  check(confirms.length === 1 && confirms[0][0] === "deoptimize" && confirms[0][1].note === undefined, `c.11 not for «De-ottimizza» (${JSON.stringify(confirms)})`);

  done("comandiA");
})();
