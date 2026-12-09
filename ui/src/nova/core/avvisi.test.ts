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

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { DesignObject } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { NOTICE_OF, registerActionReplacement, replaceAction } from "./actionReplacement";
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
  registerActionReplacement({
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

  done("avviso prima di «Ottimizza disegno» (rev 1949/1968)");
})();
