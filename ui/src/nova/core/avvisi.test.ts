// Notice before «Optimize design» (Signor Poletti, rev 1949, confirmed rev 1968): the calculation can
// take long; «Don't show this again» kept in the program's settings; back on in Preferences.
// n.1 at the first start the notice is shown; Cancel: nothing runs, nothing changes, no Undo step;
// n.2 «Optimize» without the box: it runs (one Undo step), the notice stays on, nothing saved;
// n.3 «Optimize» with the box ticked: it runs, saved in the settings (core.notices.hidden), not asked again;
// n.4 the settings read again at the next start: still hidden;
// n.5 turned back on (Preferences ▸ Appearance ▸ Notices): asked again, saved;
// n.6 asked again while the window is open: ignored (one window, one calculation);
// n.7 the window and the Preferences rows: texts in Italian and English, the switch shows the state;
// n.8 only the replaced action asks: Filum's optimizeOrder without a replacement, and the commands
//     (r.optimize.design for the Assistant), never show it; the calculation is untouched.
// Rev 1971:
// n.9  «Optimizing…» stays over the design while it computes (notice on or off) and closes by itself;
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
import { NOTICE_OF, PROGRESS_OF, registerActionReplacement, replaceAction } from "./actionReplacement";
import { blocked, elapsedText, setProgressOpener } from "./progress";
import { AnywayWindow, askApplyAnyway, setAnywayOpener } from "./anyway";
import { t as coreT } from "./i18n";
import { openPrefs, type PrefsStore } from "./prefs";
import { NOTICES_PREF, NoticeWindow, NoticesRows, loadNotices, noticeShown, setNoticeOpener, setNoticeShown, type NoticeId } from "./notices";
import it from "./it.json";
import en from "./en.json";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const obj = (id: string): DesignObject =>
  ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const ids = () => useStore.getState().doc.objects.map((o) => o.id).join();
useStore.setState({ toast: () => {} } as never);
const reset = () => useStore.getState().setDoc({ ...emptyDoc(), objects: [obj("a"), obj("b"), obj("c")] });

const files = new Map<string, string>();
const store: PrefsStore = {
  read: async (n) => files.get(n) ?? null,
  write: async (n, x) => void files.set(n, x),
  rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)),
  remove: async (n) => void files.delete(n),
};
const saved = () => JSON.parse(files.get("nova-prefs.json") ?? "{}").values?.[NOTICES_PREF];

void (async () => {
  loadNotices(await openPrefs(store));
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
  let asked: NoticeId[] = [];
  let answer = { go: false, dontShow: false };
  setNoticeOpener(async (id) => {
    asked.push(id);
    return answer;
  });

  // n.1
  reset();
  const past = useStore.getState().past?.length ?? 0;
  check(NOTICE_OF.optimizeOrder === "optimize" && noticeShown("optimize"), "n.1 at the first start the notice is on");
  check((await replaceAction("optimizeOrder")) === true && asked.join() === "optimize", "n.1 «Optimize design»: the notice is asked first");
  check(runs === 0 && ids() === "a,b,c" && (useStore.getState().past?.length ?? 0) === past, "n.1 Cancel: nothing runs, nothing changes, no Undo step");

  // n.2
  reset();
  asked = [];
  answer = { go: true, dontShow: false };
  check((await replaceAction("optimizeOrder")) === true && runs === 1 && ids() === "c,b,a", "n.2 «Optimize»: the calculation runs and is applied");
  check(noticeShown("optimize") && saved() === undefined, "n.2 without the box: the notice stays on, nothing saved");

  // n.3
  reset();
  asked = [];
  answer = { go: true, dontShow: true };
  await replaceAction("optimizeOrder");
  check(runs === 2 && !noticeShown("optimize") && JSON.stringify(saved()) === '["optimize"]', "n.3 with the box: it runs, and core.notices.hidden = [\"optimize\"] in the settings");
  reset();
  asked = [];
  await replaceAction("optimizeOrder");
  check(runs === 3 && asked.length === 0 && ids() === "c,b,a", "n.3 next time: no notice, the calculation starts at once");

  // n.4
  loadNotices(await openPrefs(store));
  check(!noticeShown("optimize"), "n.4 the next start reads it from the settings: still hidden");

  // n.5
  await setNoticeShown("optimize", true);
  check(noticeShown("optimize") && JSON.stringify(saved()) === "[]", "n.5 turned back on: saved (none hidden)");
  reset();
  asked = [];
  answer = { go: false, dontShow: false };
  await replaceAction("optimizeOrder");
  check(asked.join() === "optimize" && runs === 3, "n.5 the notice is asked again");

  // n.6
  reset();
  asked = [];
  let release: (a: { go: boolean; dontShow: boolean }) => void = () => {};
  setNoticeOpener(async (id) => {
    asked.push(id);
    return new Promise((r) => (release = r));
  });
  const first = replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, 5));
  const second = await replaceAction("optimizeOrder");
  release({ go: true, dontShow: false });
  await first;
  check(second === true && asked.length === 1 && runs === 4, "n.6 asked again while the window is open: ignored, one calculation");

  // n.7
  const keys = ["title", "text", "go", "pref", "pref_title"].map((k) => `core.notice.optimize.${k}`).concat(["core.notice.cancel", "core.notice.dont_show", "core.notice.where", "core.notice.section", "core.notice.section_hint"]);
  const I = it as Record<string, string>;
  const E = en as Record<string, string>;
  check(keys.every((k) => I[k] && E[k]), "n.7 every text in Italian and English");
  check(I["core.notice.optimize.text"].includes("può durare a lungo") && I["core.notice.dont_show"] === "Non mostrare più questo avviso" && I["core.notice.where"].includes("Preferenze ▸ Aspetto ▸ Avvisi"), "n.7 the Italian text: long, «Non mostrare più», where to turn it back on");
  const win = renderToStaticMarkup(createElement(NoticeWindow, { id: "optimize", onAnswer: () => {} }));
  check(win.includes('type="checkbox"') && !win.includes("checked") && win.includes('data-nova-anchor="core.notice.go"') && win.includes('data-nova-anchor="core.notice.cancel"'), "n.7 the window: the box unticked, Cancel and Optimize");
  const rowOn = renderToStaticMarkup(createElement(NoticesRows));
  await setNoticeShown("optimize", false);
  const rowOff = renderToStaticMarkup(createElement(NoticesRows));
  check(rowOn.includes('aria-pressed="true"') && rowOff.includes('aria-pressed="false"'), "n.7 Preferences ▸ Appearance ▸ Notices: the switch shows whether the notice is on");
  const dialog = src("components", "SettingsDialog.tsx");
  const appearance = dialog.slice(dialog.indexOf("function Appearance()"), dialog.indexOf("function CanvasPrefs()"));
  check(/<NoticesRows \/>/.test(appearance) && /core\.notice\.section/.test(appearance), "n.7 the rows are in Preferences ▸ Appearance, section Notices");
  check(/loadNotices\(p\)/.test(src("nova", "core", "bridge.ts")), "n.7 the settings are read at start");

  // n.8
  const callers = ["lib/actions.ts", "nova/optimizer/install.ts", "nova/optimizer/commands.ts", "nova/core/commands.ts"].filter((f) => /askNotice/.test(src(...f.split("/"))));
  check(callers.length === 0 && /askNotice\(notice\)/.test(src("nova", "core", "actionReplacement.ts")), "n.8 only the replaced action asks; commands and the calculation are untouched");

  // n.9
  offFirst();
  await setNoticeShown("optimize", false);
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
  check(PROGRESS_OF.optimizeOrder === "core.progress.optimize.title" && windows.length === 1 && windows[0].title === coreT("core.progress.optimize.title") && !windows[0].closed, "n.9 with the notice off too: «Ottimizzazione in corso…» / «Optimizing…» is open while it computes");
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
    I["core.notice.optimize.text"] === "Il programma ricalcola l'ordine di cucitura di tutto il disegno. Il calcolo può durare a lungo, anche alcuni minuti su un disegno grande. Durante il calcolo il disegno non si può modificare; puoi interromperlo in qualsiasi momento." &&
      E["core.notice.optimize.text"] === "The program works out the stitch order of the whole design again. The calculation can take a long time, even a few minutes on a large design. While it runs the design cannot be changed; you can stop it at any time.",
    "n.12 the notice's text as decided (rev 1971)",
  );
  check(I["core.progress.optimize.title"] === "Ottimizzazione in corso…" && E["core.progress.optimize.title"] === "Optimising…" && I["core.progress.stop"] === "Interrompi" && E["core.progress.stop"] === "Stop", "n.12 «Ottimizzazione in corso…» / «Optimising…», «Interrompi» / «Stop»");
  check(/optimizeDesignAInWorker\(doc, \{ rounds: 150, tries: 400 \}, ctx\?\.signal\)/.test(src("nova", "optimizer", "install.ts")) && /signal\?\.addEventListener\("abort"/.test(src("nova", "optimizer", "stradaAClient.ts")) && /\.finally\(\(\) => w\.terminate\(\)\)/.test(src("nova", "optimizer", "stradaAClient.ts")), "n.12 r's worker gets the signal and is ended on Stop; its calculation unchanged");

  // n.13
  const outside = ["keydown:Delete", "keydown:z", "keydown:ArrowLeft", "keydown:Enter", "paste:", "drop:", "wheel:", "pointerdown:", "mousedown:", "contextmenu:"];
  check(outside.every((x) => blocked(x.split(":")[0], "outside", x.split(":")[1])), "n.13 outside the window: keys, paste, drops, wheel, clicks on the canvas and the menus go nowhere");
  check(blocked("pointerdown", "beside") && blocked("mousedown", "beside"), "n.13 a click beside the window does not close it (nor stop)");
  check(["Delete", "Backspace", "z", "a", "ArrowLeft", "+"].every((k) => blocked("keydown", "dialog", k)), "n.13 with Stop focused: Delete, Ctrl+Z, Ctrl+A, arrows… go nowhere");
  check(["Tab", "Enter", " ", "Escape"].every((k) => !blocked("keydown", "dialog", k)) && !blocked("pointerdown", "dialog") && !blocked("click", "dialog") && blocked("paste", "dialog"), "n.13 inside the window: Tab, Enter, Space, Esc (= Stop) and clicks");

  // n.14
  check(
    E["core.notice.optimize.title"] === "Optimise design" && E["core.notice.optimize.go"] === "Optimise" && E["core.notice.optimize.pref"] === "Before «Optimise design»" && E["core.progress.stopped"] === "Optimisation stopped: the design has not changed." && E["core.machine.optimizer"] === "Path optimiser",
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
  check(inst.includes('if (aside.red) useStore.getState().toast(stradaAText(report), "info");') && inst.includes("else void askApplyAnyway(stradaAText(report)).then((yes) => yes && applyAnyway());"), "n.15 r: the window only when left as it is without a red; «Apply anyway» is r's applyAnyway (one Undo step)");

  done("avviso prima di «Ottimizza disegno» (rev 1949/1968/1971)");
})();
