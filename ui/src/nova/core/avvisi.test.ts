// The confirmation before «Optimise design» and «De-optimise» (the human decision-maker, rev 2031/2034; with r and p rev
// 2037–2038), in place of the notice with «Don't show this again» of rev 1949/1968.
// n.1 «Optimise design» from the menu asks confirmWholeDesign("optimize", { from: "menu" }) first; Cancel: nothing
//     runs, nothing changes, no Undo step;
// n.2 confirmed: it runs and is applied (one Undo step);
// n.3 asked every time: there is no «Don't show this again» any more;
// n.4 "expired" or "cancelled": nothing runs;
// n.5 the notice is gone: no Preferences ▸ Appearance ▸ Notices, nothing read at start, no core.notice.* texts;
// n.6 asked again while the window is open: ignored (one window, one calculation);
// n.7 the window: the band «⚠ Cambia tutto il disegno», the text, the time it can take (Optimise only), «Procedere?»;
//     «De-optimise» after changes: the band says they are lost and Cancel is the button Enter chooses; it/en;
// n.8 from the menu no time limit; from the Assistant or the bridge 2 minutes; one window at a time; «De-optimise»
//     on the bar: r's registerDeoptimize, refused twice, the button only on an optimised design.
// Rev 1971:
// n.9  «Optimizing…» stays over the design while it computes (once confirmed) and closes by itself;
//      the result is applied in one Undo step;
// n.10 Stop: the calculation is aborted (its signal; r's worker ended), the design stays identical, no Undo
//      step, a message; what the calculation returns later is ignored;
// n.11 a calculation that fails: the window closes, nothing applied;
// n.12 the texts decided at rev 1971 (notice, window, Stop);
// n.13 what the window lets through: nothing outside it or beside it; inside, only its own keys and clicks.
// Rev 1987:
// n.14 British English: «Optimise design», «Optimise», «Optimising…», «Optimisation stopped…»;
// n.15 «Apply anyway»: r's message in a window once «Optimising…» has closed, «Leave as it is» / «Apply anyway»
//      (Esc and × = leave); r opens it only when the design is left as it is without a red.
// The real window, the keys, the menus and the canvas during the calculation: avvisiApp.mjs (Chromium).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DesignObject } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { existsSync } from "node:fs";
import { CONFIRM_OF, PROGRESS_OF, registerActionReplacement, replaceAction } from "./actionReplacement";
import { blocked, elapsedText, setProgressOpener } from "./progress";
import { AnywayWindow, askApplyAnyway, setAnywayOpener, tellNoImprovement } from "./anyway";
import { t as coreT } from "./i18n";
import { ConfirmWholeWindow, EXPIRE_AFTER, expiryOf, setConfirmWholeOpener, wholeTexts, type WholeAction, type WholeAnswer, type WholeOptions } from "./confirmWhole";
import { deoptimizeFor, registerDeoptimize } from "./optimizeButton";
import { OptimiseBarButton } from "./OptimiseBarButton";
import it from "./it.json";
import en from "./en.json";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const obj = (id: string): DesignObject =>
  ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const ids = () => useStore.getState().doc.objects.map((o) => o.id).join();
useStore.setState({ toast: () => {} } as never);
const reset = () => useStore.getState().setDoc({ ...emptyDoc(), objects: [obj("a"), obj("b"), obj("c")] });

void (async () => {
  let runs = 0;
  const offFirst = registerActionReplacement({
    id: "r.optimize.design",
    module: "r",
    action: "optimizeOrder",
    run: (d) => {
      runs++;
      return { ...d, objects: [...d.objects].reverse() };
    },
  });
  let asked: [WholeAction, WholeOptions][] = [];
  let answer: WholeAnswer = "cancelled";
  setConfirmWholeOpener(async (action, opts) => {
    asked.push([action, opts]);
    return answer;
  });
  const I = it as Record<string, string>;
  const E = en as Record<string, string>;

  // n.1
  reset();
  const past = useStore.getState().past?.length ?? 0;
  check(CONFIRM_OF.optimizeOrder === "optimize", "n.1 «Optimise design» has the confirmation");
  check((await replaceAction("optimizeOrder")) === true && JSON.stringify(asked) === '[["optimize",{"from":"menu"}]]', "n.1 asked first: confirmWholeDesign(\"optimize\", { from: \"menu\" })");
  check(runs === 0 && ids() === "a,b,c" && (useStore.getState().past?.length ?? 0) === past, "n.1 Cancel: nothing runs, nothing changes, no Undo step");

  // n.2
  reset();
  asked = [];
  answer = "confirmed";
  check((await replaceAction("optimizeOrder")) === true && runs === 1 && ids() === "c,b,a" && (useStore.getState().past?.length ?? 0) === past + 2, "n.2 confirmed: the calculation runs and is applied (one Undo step)");

  // n.3
  reset();
  asked = [];
  await replaceAction("optimizeOrder");
  await replaceAction("optimizeOrder");
  check(asked.length === 2 && runs === 3, "n.3 asked every time");

  // n.4
  for (const a of ["expired", "cancelled"] as const) {
    reset();
    answer = a;
    await replaceAction("optimizeOrder");
    check(runs === 3 && ids() === "a,b,c", `n.4 "${a}": nothing runs`);
  }

  // n.5
  const dialog = src("components", "SettingsDialog.tsx");
  check(!/NoticesRows|core\.notice\./.test(dialog) && !/loadNotices/.test(src("nova", "core", "bridge.ts")) && !existsSync(path.join(process.cwd(), "src", "nova", "core", "notices.tsx")), "n.5 no Notices section in Preferences, nothing read at start, notices.tsx gone");
  check(!Object.keys(I).some((k) => k.startsWith("core.notice.")) && !Object.keys(E).some((k) => k.startsWith("core.notice.")), "n.5 no core.notice.* texts (no «Non mostrare più»)");

  // n.6
  reset();
  asked = [];
  let release: (a: WholeAnswer) => void = () => {};
  setConfirmWholeOpener(async (action, opts) => {
    asked.push([action, opts]);
    return new Promise((r) => (release = r));
  });
  const first = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  const second = await replaceAction("optimizeOrder");
  release("confirmed");
  await first;
  check(second === true && asked.length === 1 && runs === 4, "n.6 asked again while the window is open: ignored, one calculation");

  // n.7
  const keys = Object.keys(I).filter((k) => k.startsWith("core.confirm.") || k.startsWith("core.deoptimize."));
  check(keys.length === 14 && keys.every((k) => I[k] && E[k]) && Object.keys(E).filter((k) => k.startsWith("core.confirm.") || k.startsWith("core.deoptimize.")).length === 14, "n.7 every text in Italian and English");
  check(
    I["core.confirm.band"] === "Cambia tutto il disegno" &&
      I["core.confirm.optimize.text"] === "Ottimizza riordina e cambia tutto il disegno. Si può tornare indietro con De-ottimizza o Annulla." &&
      I["core.confirm.deoptimize.text"] === "Il disegno torna com'era prima dell'ottimizzazione. Si può tornare indietro con Annulla." &&
      I["core.confirm.band_lost"] === "Le modifiche dopo l'ottimizzazione si perdono" &&
      I["core.confirm.deoptimize.text_lost"] === "Si torna al disegno di prima dell'ottimizzazione: le modifiche fatte dopo si perdono (Annulla le riporta)." &&
      I["core.confirm.ask"] === "Procedere?" &&
      I["core.confirm.optimize.time"].startsWith("Il calcolo può durare a lungo"),
    "n.7 the Italian texts of the mockups (contenuti c449bdc), and the time sentence",
  );
  const winOpt = renderToStaticMarkup(createElement(ConfirmWholeWindow, { action: "optimize", onAnswer: () => {} }));
  const bandAt = winOpt.indexOf("⚠"), textAt = winOpt.indexOf(coreT("core.confirm.optimize.text")), timeAt = winOpt.indexOf(coreT("core.confirm.optimize.time")), askAt = winOpt.indexOf(coreT("core.confirm.ask"));
  check(bandAt > 0 && bandAt < textAt && textAt < timeAt && timeAt < askAt && winOpt.includes(coreT("core.confirm.band")) && !winOpt.includes('type="checkbox"'), "n.7 «Optimise»: band, text, the time it can take, «Procedere?»; no box");
  check(/class="btn primary" data-nova-anchor="core\.confirm\.optimize\.go"/.test(winOpt) && /class="btn" data-nova-anchor="core\.confirm\.cancel"/.test(winOpt), "n.7 «Optimise» is the main button");
  const winDe = renderToStaticMarkup(createElement(ConfirmWholeWindow, { action: "deoptimize", onAnswer: () => {} }));
  check(winDe.includes(coreT("core.confirm.band")) && winDe.includes(coreT("core.confirm.deoptimize.text")) && !winDe.includes(coreT("core.confirm.optimize.time")) && /class="btn primary" data-nova-anchor="core\.confirm\.deoptimize\.go"/.test(winDe), "n.7 «De-optimise»: band, its text, no time sentence");
  const winLost = renderToStaticMarkup(createElement(ConfirmWholeWindow, { action: "deoptimize", opts: { editedSince: true }, onAnswer: () => {} }));
  check(winLost.includes(coreT("core.confirm.band_lost")) && winLost.includes(coreT("core.confirm.deoptimize.text_lost")) && /class="btn primary" data-nova-anchor="core\.confirm\.cancel"/.test(winLost) && wholeTexts("deoptimize", { editedSince: true }).safe && !wholeTexts("optimize", { editedSince: true }).safe, "n.7 «De-optimise» after changes: they are lost, Cancel is the main button");
  check(E["core.confirm.optimize.title"] === "Optimise design" && E["core.confirm.deoptimize.go"] === "De-optimise" && E["core.confirm.cancel"] === "Cancel" && E["core.confirm.ask"] === "Continue?", "n.7 British English: Optimise / De-optimise / Cancel / Continue?");

  // n.8
  check(expiryOf(undefined) === null && expiryOf("menu") === null && expiryOf("assistant") === EXPIRE_AFTER && expiryOf("bridge") === EXPIRE_AFTER && EXPIRE_AFTER === 120000, "n.8 from the menu no time limit; from the Assistant and the bridge 2 minutes");
  setConfirmWholeOpener(null);
  let optimised = false;
  const deRuns: string[] = [];
  const offDe = registerDeoptimize({ isOptimized: () => optimised, run: async () => void deRuns.push("run") });
  let twice = false;
  try {
    registerDeoptimize({ isOptimized: () => true, run: async () => {} });
  } catch {
    twice = true;
  }
  check(twice, "n.8 registerDeoptimize: a second registration is refused");
  const filum = createElement("button", { id: "filum-optimise" }, "Optimise");
  const barPlain = renderToStaticMarkup(createElement(OptimiseBarButton, null, filum));
  optimised = true;
  const barDe = renderToStaticMarkup(createElement(OptimiseBarButton, null, filum));
  check(barPlain === '<button id="filum-optimise">Optimise</button>' && !barDe.includes("filum-optimise") && barDe.includes('data-nova-anchor="core.deoptimize.button"') && barDe.includes(coreT("core.deoptimize.button")) && barDe.includes("var(--warning-text)") && deoptimizeFor(useStore.getState().doc) !== null, "n.8 the bar: «Optimise» as before, «De-optimise» in another colour on an optimised design");
  offDe();
  check(deoptimizeFor(useStore.getState().doc) === null && /<OptimiseBarButton>\s*<button className="btn ghost" onClick=\{optimizeOrder\}/.test(src("components", "Bars.tsx")), "n.8 nothing registered: «Optimise»; the button is in the bar");

  // n.9
  offFirst();
  let gate: (d: unknown) => void = () => {};
  let signal: AbortSignal | undefined;
  let mode: "ok" | "fail" = "ok";
  registerActionReplacement({
    id: "r.optimize.slow",
    module: "r",
    action: "optimizeOrder",
    run: (d, ctx) => {
      signal = ctx?.signal;
      return new Promise((res, rej) => (gate = () => (mode === "ok" ? res({ ...d, objects: [...d.objects].reverse() }) : rej(new Error("worker stopped")))));
    },
  });
  const windows: { title: string; closed: boolean; stop: () => void }[] = [];
  setProgressOpener((title) => {
    let stop: () => void = () => {};
    const w = { title, closed: false, stop: () => stop() };
    windows.push(w);
    return { close: () => void (w.closed = true), stopped: new Promise<void>((r) => (stop = r)) };
  });
  const toasts: string[] = [];
  useStore.setState({ toast: (x: string) => void toasts.push(x) } as never);
  reset();
  let past9 = useStore.getState().past?.length ?? 0;
  let job = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  check(PROGRESS_OF.optimizeOrder === "core.progress.optimize.title" && windows.length === 1 && windows[0].title === coreT("core.progress.optimize.title") && !windows[0].closed, "n.9 once confirmed: «Ottimizzazione in corso…» / «Optimizing…» is open while it computes");
  gate(null);
  await job;
  check(windows[0].closed && ids() === "c,b,a" && (useStore.getState().past?.length ?? 0) === past9 + 1, "n.9 at the end the window closes by itself and the result is applied (one Undo step)");
  check(elapsedText(0) === "0:00" && elapsedText(7400) === "0:07" && elapsedText(125000) === "2:05", "n.9 the time gone by as m:ss");

  // n.10
  reset();
  const before10 = useStore.getState().doc;
  past9 = useStore.getState().past?.length ?? 0;
  toasts.length = 0;
  job = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  windows[1].stop();
  await job;
  check(signal?.aborted === true, "n.10 Stop aborts the calculation (its signal)");
  check(useStore.getState().doc === before10 && (useStore.getState().past?.length ?? 0) === past9 && windows[1].closed, "n.10 the design stays identical, no Undo step, the window closed");
  check(toasts.join() === coreT("core.progress.stopped"), `n.10 a message says so (${toasts.join()})`);
  gate(null);
  await new Promise((r) => setTimeout(r, 5));
  check(useStore.getState().doc === before10, "n.10 what the calculation returns after Stop is ignored");

  // n.11
  reset();
  const before11 = useStore.getState().doc;
  mode = "fail";
  job = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  gate(null);
  await job;
  check(windows[2].closed && useStore.getState().doc === before11, "n.11 a calculation that fails: the window closes, nothing applied");
  setProgressOpener(null);

  // n.12
  check(
    I["core.confirm.optimize.time"] === "Il calcolo può durare a lungo, anche alcuni minuti su un disegno grande. Durante il calcolo il disegno non si può modificare; puoi interromperlo in qualsiasi momento." &&
      E["core.confirm.optimize.time"] === "The calculation can take a long time, even a few minutes on a large design. While it runs the design cannot be changed; you can stop it at any time.",
    "n.12 the time sentence as decided (rev 1971), now in the confirmation (rev 2034)",
  );
  check(I["core.progress.optimize.title"] === "Ottimizzazione in corso…" && E["core.progress.optimize.title"] === "Optimising…" && I["core.progress.stop"] === "Interrompi" && E["core.progress.stop"] === "Stop", "n.12 «Ottimizzazione in corso…» / «Optimising…», «Interrompi» / «Stop»");
  check(/optimizeDesignAInWorker\(doc, PROGRAM_SEARCH, ctx\?\.signal(, ctx\?\.progress)?\)/.test(src("nova", "optimizer", "install.ts")) && /PROGRAM_SEARCH = \{ rounds: 150, tries: 400 \}/.test(src("nova", "optimizer", "params.ts")) && /signal\?\.addEventListener\("abort"/.test(src("nova", "optimizer", "stradaAClient.ts")) && /\.finally\(\(\) => w\.terminate\(\)\)/.test(src("nova", "optimizer", "stradaAClient.ts")), "n.12 r's worker gets the signal and is ended on Stop; its calculation unchanged");

  // n.13
  const outside = ["keydown:Delete", "keydown:z", "keydown:ArrowLeft", "keydown:Enter", "paste:", "drop:", "wheel:", "pointerdown:", "mousedown:", "contextmenu:"];
  check(outside.every((x) => blocked(x.split(":")[0], "outside", x.split(":")[1])), "n.13 outside the window: keys, paste, drops, wheel, clicks on the canvas and the menus go nowhere");
  check(blocked("pointerdown", "beside") && blocked("mousedown", "beside"), "n.13 a click beside the window does not close it (nor stop)");
  check(["Delete", "Backspace", "z", "a", "ArrowLeft", "+"].every((k) => blocked("keydown", "dialog", k)), "n.13 with Stop focused: Delete, Ctrl+Z, Ctrl+A, arrows… go nowhere");
  check(["Tab", "Enter", " ", "Escape"].every((k) => !blocked("keydown", "dialog", k)) && !blocked("pointerdown", "dialog") && !blocked("click", "dialog") && blocked("paste", "dialog"), "n.13 inside the window: Tab, Enter, Space, Esc (= Stop) and clicks");

  // n.14
  check(
    E["core.confirm.optimize.title"] === "Optimise design" && E["core.confirm.optimize.go"] === "Optimise" && E["core.progress.stopped"] === "Optimisation stopped: the design has not changed." && E["core.machine.optimizer"] === "Path optimiser",
    "n.14 British English in module 0's texts",
  );
  check(!Object.values(E).some((x) => /optimiz/i.test(x)), "n.14 no «optimiz…» left in module 0's English");

  // n.15
  check(I["core.anyway.apply"] === "Applica lo stesso" && E["core.anyway.apply"] === "Apply anyway" && I["core.anyway.leave"] === "Lascia com'è" && E["core.anyway.leave"] === "Leave as it is", "n.15 «Applica lo stesso» / «Apply anyway», «Lascia com'è» / «Leave as it is»");
  const win15 = renderToStaticMarkup(createElement(AnywayWindow, { text: "MSG", onAnswer: () => {} }));
  check(win15.includes("MSG") && win15.includes('data-nova-anchor="core.anyway.apply"') && win15.includes('data-nova-anchor="core.anyway.leave"') && win15.includes(coreT("core.anyway.title")), "n.15 the window: r's message and the two buttons");
  const asked15: string[] = [];
  setAnywayOpener(async (text) => (asked15.push(text), true));
  let closeP!: () => void;
  setProgressOpener(() => ({ close: () => {}, stopped: new Promise(() => {}) }));
  const { openProgress } = await import("./progress");
  const h15 = openProgress("x")!;
  closeP = h15.close;
  const ans = askApplyAnyway("M15");
  await new Promise((r) => setTimeout(r, 5));
  check(asked15.length === 0, "n.15 not while «Optimising…» is open");
  closeP();
  check((await ans) === true && asked15.join() === "M15", "n.15 once it has closed, the window with r's message");
  setAnywayOpener(null);
  setProgressOpener(null);
  const toasts15: string[] = [];
  const keepToast = useStore.getState().toast;
  useStore.setState({ toast: (x: string) => void toasts15.push(x) } as never);
  check((await askApplyAnyway("no window")) === false && toasts15.join() === "no window", "n.15 with no window to show it in: r's message as a toast, «Leave as it is»");
  useStore.setState({ toast: keepToast } as never);
  const inst = src("nova", "optimizer", "install.ts");
  // rev 2251 (the human decision-maker): r no longer opens the window: left as it is, always «Nessun miglioramento trovato»
  check(!inst.includes("askApplyAnyway(") && !inst.includes("applyAnyway"), "n.15 r (rev 2251): no «Apply anyway» window from r any more");

  // n.16 (contract rev 2197): it improves nothing («same»): no «Apply anyway» window, a plain notice
  check(I["core.anyway.none"] === "Nessun miglioramento trovato" && E["core.anyway.none"] === "No improvement found", "n.16 «Nessun miglioramento trovato» / «No improvement found»");
  const toasts16: string[] = [];
  const asked16: string[] = [];
  setAnywayOpener(async (text) => (asked16.push(text), true));
  useStore.setState({ toast: (x: string) => void toasts16.push(x) } as never);
  setProgressOpener(() => ({ close: () => {}, stopped: new Promise(() => {}) }));
  const h16 = openProgress("x")!;
  const told = tellNoImprovement();
  await new Promise((r) => setTimeout(r, 5));
  check(toasts16.length === 0, "n.16 not while «Optimising…» is open");
  h16.close();
  await told;
  // NOVAstitch (PR 4): after a window, the time it took after the notice
  check((toasts16.join() === coreT("core.anyway.none") || new RegExp(`^${coreT("core.anyway.none")} · \\d+:\\d\\d$`).test(toasts16.join())) && asked16.length === 0, `n.16 once it has closed, the notice and no window (${toasts16.join()})`);
  useStore.setState({ toast: keepToast } as never);
  setAnywayOpener(null);
  setProgressOpener(null);
  check(inst.includes("void tellNoImprovement();") && !inst.includes('report.verdict.why === "same"'), "n.16 r (rev 2251): left as it is for any reason («same», worse, red) goes to the notice");

  done("avviso prima di «Ottimizza disegno» (rev 1949/1968/1971)");
})();
