// «Ottimizzazione in corso…» with the phases (module 0, rev 2208 f, proposal approved; callback agreed with r, rev 2209):
// p.1 the five phases, their names; a phase is done, at work, or still to come, from r's report
// p.2 the bar: the fraction of the whole work, never going back
// p.3 the time left: «estimating» until 10 % of the work, then about elapsed × (1 − f) / f
// p.4 the window takes r's reports through the replacement's ctx.progress; module 0 reports «apply» before closing
// p.5 at the end, applied: «Ottimizzato in 0:42» (the time the window was open)
// p.6 nothing improved: «Nessun miglioramento trovato · 0:42»
// p.7 the window: phases with a tick, the thread at work, the bar, the time gone by and left, Stop as before

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DesignObject } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { registerActionReplacement, replaceAction } from "./actionReplacement";
import { PHASES, ProgressWindow, phaseStates, remainingMs, setProgressOpener, type ProgressStep } from "./progress";
import { tellNoImprovement } from "./anyway";
import { setConfirmWholeOpener } from "./confirmWhole";
import { setLanguage, t } from "./i18n";
import it from "./it.json";
import en from "./en.json";

setLanguage("it");
const I = it as Record<string, string>;
const E = en as Record<string, string>;
const obj = (id: string): DesignObject =>
  ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const reset = () => useStore.getState().setDoc({ ...emptyDoc(), objects: [obj("a"), obj("b"), obj("c")] });

void (async () => {
  // p.1
  check(PHASES.join() === "read,order,links,check,apply", "p.1 the five phases of r's report, in order");
  check(
    I["core.progress.phase.read"] === "Lettura del disegno" &&
      I["core.progress.phase.order"] === "Ordine dei pezzi" &&
      I["core.progress.phase.links"] === "Collegamenti e salti" &&
      I["core.progress.phase.check"] === "Controllo" &&
      I["core.progress.phase.apply"] === "Applicazione" &&
      PHASES.every((p) => !!E[`core.progress.phase.${p}`]),
    "p.1 their names, as in the proposal (it and en)",
  );
  const at = (phase: ProgressStep["phase"], total: number): ProgressStep => ({ phase, done: 0.5, total });
  check(phaseStates(null).every((s) => s === "todo"), "p.1 nothing reported yet: every phase still to come");
  check(phaseStates(at("links", 0.8)).join() === "done,done,now,todo,todo", "p.1 at «links»: read and order done, links at work");
  check(phaseStates(at("apply", 0.98)).join() === "done,done,done,done,now", "p.1 at «apply»: the four before it done");

  // p.3
  check(remainingMs(5000, 0) === null && remainingMs(5000, 0.09) === null, "p.3 under 10 %: no estimate yet");
  check(remainingMs(10000, 0.5) === 10000 && remainingMs(12000, 0.25) === 36000, "p.3 then elapsed × (1 − f) / f");

  // p.4, p.5
  let confirm: "confirmed" | "cancelled" = "confirmed";
  setConfirmWholeOpener(async () => confirm);
  let gate: () => void = () => {};
  const off = registerActionReplacement({
    id: "r.optimize.progress",
    module: "r",
    action: "optimizeOrder",
    run: (d, ctx) =>
      new Promise((res) => {
        ctx?.progress?.({ phase: "read", done: 1, total: 0.05 });
        ctx?.progress?.({ phase: "order", done: 0.5, total: 0.4, thread: { index: 2, of: 3 } });
        ctx?.progress?.({ phase: "order", done: 0.4, total: 0.3 });
        ctx?.progress?.({ phase: "check", done: 1, total: 0.98 });
        gate = () => res({ ...d, objects: [...d.objects].reverse() });
      }),
  });
  const reports: ProgressStep[] = [];
  let closed = false;
  setProgressOpener(() => ({ close: () => void (closed = true), stopped: new Promise<void>(() => {}), report: (p) => void reports.push(p) }));
  const toasts: string[] = [];
  useStore.setState({ toast: (x: string) => void toasts.push(x) } as never);
  reset();
  const job = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  check(reports.length === 4 && reports[1].thread?.index === 2, `p.4 r's reports reach the window (${reports.length})`);
  check(reports[2].total === 0.4, "p.2 the fraction of the whole work never goes back (0.3 after 0.4 is shown as 0.4)");
  gate();
  await job;
  const last = reports[reports.length - 1];
  check(last.phase === "apply" && last.total >= 0.98 && closed, "p.4 module 0 reports «apply» before the window closes");
  check(toasts.some((x) => x.startsWith("Ottimizzato in ")), `p.5 applied: «Ottimizzato in …» (${toasts.join(" | ")})`);
  off();
  setProgressOpener(null);

  // p.6
  toasts.length = 0;
  await tellNoImprovement();
  check(toasts.length === 1 && /^Nessun miglioramento trovato · \d+:\d\d$/.test(toasts[0]), `p.6 nothing improved: the time after the notice (${toasts.join()})`);

  // p.7
  const html = renderToStaticMarkup(
    createElement(ProgressWindow, { title: t("core.progress.optimize.title"), started: Date.now() - 20000, onStop: () => {}, step: { phase: "order", done: 0.5, total: 0.5, thread: { index: 2, of: 3 } } }),
  );
  check(PHASES.every((p) => html.includes(t(`core.progress.phase.${p}`))), "p.7 the window lists the five phases");
  check(html.includes("✓") && html.includes(t("core.progress.thread", { index: 2, of: 3 })), "p.7 a tick on the phases done, the thread at work");
  check(html.includes("<progress") && html.includes(t("core.progress.stop")), "p.7 the bar, and Stop as before");
  check(html.includes(t("core.progress.remaining", { time: "0:20" })), `p.7 the time left (20 s gone by at 50 %: about 0:20)`);
  const plain = renderToStaticMarkup(createElement(ProgressWindow, { title: "x", started: Date.now(), onStop: () => {} }));
  check(!plain.includes("<progress") && plain.replace(/&#x27;/g, "'").includes(t("core.progress.text")), "p.7 without reports (other actions): the window as before");
  done("progress window: p");
})();
