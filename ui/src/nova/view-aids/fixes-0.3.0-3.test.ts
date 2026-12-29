// Module c, corrections 6 and 7 of build 0.3.0-3 (the human decision-maker, 03/12).
// 6) A grid step chosen from Filum's menu (View ▸ Show ▸ Grid spacing: automatic,
//    1, 2, 2.5, 5, 10 mm) becomes module c's saved setting: the bar button shows it
//    and it is still there at the next start. Cross-stitch cells do not change it.
// 7) The calibration: a positive measure that gives an impossible screen has its
//    own message; 0 still says «greater than zero».

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import { openPrefs, type PrefsStore } from "../core/prefs";
import { toolbarButtons } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { calibrationMessage, calibrationProblem } from "./calibration";
import { createViewAids } from "./settings";
import { installViewAids } from "./install";

(async () => {
  setLanguage("en");
  const files = new Map<string, string>();
  const store: PrefsStore = { read: async (n) => files.get(n) ?? null, write: async (n, x) => void files.set(n, x), rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)) };
  const saved = () => JSON.parse(files.get("nova-prefs.json") ?? "{}").values?.["grid.step"];
  const button = () => t(toolbarButtons().find((b) => b.id === "c.gridStep")!.label);
  // what the menu does (components/menuModel.ts): s.set({ gridStep, showGrid: true })
  const menu = (g: number) => useStore.getState().set({ gridStep: g, showGrid: true });

  let aids = createViewAids(await openPrefs(store));
  let off = installViewAids(aids);
  check(aids.gridStep() === 10 && button() === "Grid 10 mm", `start: 10 mm (${button()})`);

  // 6) chosen from the menu
  menu(5);
  await aids.settled();
  check(aids.gridStep() === 5 && saved() === 5, `menu 5 mm → saved setting 5 mm (${saved()})`);
  check(button() === "Grid 5 mm", `menu 5 mm → the button shows 5 mm (${button()})`);
  menu(2.5);
  await aids.settled();
  check(aids.gridStep() === 2.5 && button() === "Grid 2.5 mm", `menu 2.5 mm → saved and shown (${button()})`);
  setLanguage("it");
  check(button() === "Griglia 2,5 mm", `… in Italian «Griglia 2,5 mm» (${button()})`);
  setLanguage("en");
  menu(0);
  await aids.settled();
  check(aids.gridStep() === 0 && saved() === 0 && button() === "Grid automatic", `menu «automatic» → saved as 0, the button says so (${button()})`);
  check(useStore.getState().gridStep === 0, "automatic: Filum's grid keeps choosing 5 or 10 mm by itself");
  menu(5);
  await aids.settled();

  // the cross-stitch cells (DigitizeDialog, CrossStitchAssistant) do not touch the saved setting
  useStore.getState().set({ showGrid: true, gridStep: 1.7 });
  await aids.settled();
  check(aids.gridStep() === 5 && saved() === 5 && button() === "Grid 5 mm", `a cross-stitch cell of 1.7 mm: the saved setting stays 5 mm (${saved()})`);
  check(useStore.getState().gridStep === 1.7, "… and the canvas shows the cells as Filum does");

  // a cell right after a menu choice, while it is being saved: the canvas keeps the cell
  menu(2);
  useStore.getState().set({ showGrid: true, gridStep: 3 });
  await aids.settled();
  check(aids.gridStep() === 2 && useStore.getState().gridStep === 3, `menu 2 mm then a 3 mm cell at once: saved 2, canvas 3 (${useStore.getState().gridStep})`);
  menu(5);
  await aids.settled();

  // the bar button still goes round and saves; from automatic it starts at 1
  toolbarButtons().find((b) => b.id === "c.gridStep")!.run();
  await aids.settled();
  check(aids.gridStep() === 10 && useStore.getState().gridStep === 10, "the bar button: 5 → 10 mm, Filum follows");
  off();

  // at the next start: still 5 mm? (set it again from the menu, then reopen)
  aids = createViewAids(await openPrefs(store));
  off = installViewAids(aids);
  menu(5);
  await aids.settled();
  off();
  useStore.getState().set({ gridStep: 0 });
  aids = createViewAids(await openPrefs(store));
  off = installViewAids(aids);
  check(aids.gridStep() === 5 && useStore.getState().gridStep === 5 && button() === "Grid 5 mm", "reopened: the step is still 5 mm, on the canvas and on the button");
  off();

  // 7) the calibration messages
  check(calibrationProblem(500, 0) === "notPositive" && calibrationProblem(500, -2) === "notPositive", "a measure of 0 (or less): «greater than zero»");
  check(calibrationProblem(500, 5) === "implausible", "5 mm on a 500 px line (100 px/mm): an impossible screen");
  check(calibrationProblem(500, 600) === "implausible", "600 mm on a 500 px line (0.8 px/mm): an impossible screen");
  check(calibrationProblem(500, 132) === null, "132 mm on a 500 px line: fine");
  setLanguage("it");
  check(calibrationMessage(500, "0") === t("c.calibrate.invalid") && t("c.calibrate.invalid") === "Scrivi una misura maggiore di zero", "0 → «Scrivi una misura maggiore di zero»");
  check(calibrationMessage(500, "5") === "Misura non plausibile: misura la linea in millimetri, col righello", `5 on a long line → the new message (${calibrationMessage(500, "5")})`);
  check(calibrationMessage(500, "132").startsWith("3,788") || calibrationMessage(500, "132").includes("3.788"), `132 → the result (${calibrationMessage(500, "132")})`);
  setLanguage("en");
  check(calibrationMessage(500, "5") === "Implausible measure: measure the line in millimetres, with the ruler", "… and in English");
  done("module c, corrections of build 0.3.0-3");
})();
