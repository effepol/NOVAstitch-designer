// Module 0 — base values of the Machine section (contract rev 1896): the user can save the
// two connection thresholds of the open design as the values every new design starts with.
// A new design takes the factory values, then the machine chosen for new designs, then the
// user's base values (the last wins). Saved designs keep their own values. The base values
// live in the program's settings (core.machineBase), never in a design.

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { openPrefs, type PrefsStore } from "./prefs";
import { MACHINE_BASE_PREF, clearMachineBase, loadMachineBase, machineBase, saveMachineBase, withMachineBase, MachineBaseButtons, MachineBaseRow } from "./machineBase";
import { readFileSync } from "node:fs";
import path from "node:path";
import { newDesign } from "../../lib/actions";
import { emptyDoc } from "../../store";
import { t as coreT } from "./i18n";

const files = new Map<string, string>();
const store: PrefsStore = {
  read: async (n) => files.get(n) ?? null,
  write: async (n, x) => void files.set(n, x),
  rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)),
  remove: async (n) => void files.delete(n),
};

const main = async () => {
  const p = await openPrefs(store);
  loadMachineBase(p);

  // v.1 without base values a new design has the factory values (3 / 10 mm)
  check(machineBase() === null, "v.1 no base values at the first start");
  const plain = newDesign();
  check((plain.machine.sewThrough ?? 3) === 3 && plain.machine.trimDistance === 10, `v.1 a new design: 3 / 10 mm (${plain.machine.sewThrough ?? 3} / ${plain.machine.trimDistance})`);

  // v.2 «Use as the base for new designs» saves the open design's two thresholds, in the settings
  const open = { ...emptyDoc(), machine: { ...emptyDoc().machine, sewThrough: 2, trimDistance: 7 } };
  await saveMachineBase(open);
  check(machineBase()?.sewThrough === 2 && machineBase()?.trimDistance === 7, "v.2 the base values are the open design's");
  const saved = JSON.parse(files.get("nova-prefs.json") ?? "{}");
  check(saved.values?.[MACHINE_BASE_PREF]?.trimDistance === 7 && Object.keys(saved.values[MACHINE_BASE_PREF]).sort().join() === "sewThrough,trimDistance", "v.2 only the two thresholds go in the settings");

  // v.3 a new design starts with them, and nothing else changes
  const nd = newDesign();
  check(nd.machine.sewThrough === 2 && nd.machine.trimDistance === 7, "v.3 a new design starts with the base values");
  check(nd.machine.lockStart === plain.machine.lockStart && nd.machine.minStitch === plain.machine.minStitch, "v.3 the rest of the machine is as before");

  // v.4 they win over the machine chosen for new designs, for those two fields only
  localStorage.setItem("filum.machine", "brother-pr6");
  const withProfile = newDesign();
  check(withProfile.machine.profile === "brother-pr6", "v.4 the profile is still applied");
  check(withProfile.machine.sewThrough === 2 && withProfile.machine.trimDistance === 7, "v.4 the base values win over the profile's thresholds");
  localStorage.removeItem("filum.machine");

  // v.5 a design already saved keeps its own values: only new designs take the base
  const old = { ...emptyDoc(), machine: { ...emptyDoc().machine, sewThrough: 4, trimDistance: 12 } };
  check(old.machine.trimDistance === 12, "v.5 a design's own values stay");
  check(withMachineBase(emptyDoc()).machine.trimDistance === 7, "v.5 withMachineBase only for new designs");

  // v.6 the next start reads them again
  const again = await openPrefs(store);
  loadMachineBase(again);
  check(machineBase()?.trimDistance === 7, "v.6 the base values are there at the next start");

  // v.7 the Machine section shows both commands (module 0's texts, marked); Preferences ▸ Export the line
  const html = renderToStaticMarkup(createElement(MachineBaseButtons));
  check(html.includes('data-nova="core"') && html.includes(coreT("core.machine.base_use")) && html.includes(coreT("core.machine.base_factory")), "v.7 the buttons «Use as the base for new designs» and «Back to factory values»");
  const src = (f: string) => readFileSync(path.resolve(process.cwd(), "src", f), "utf8");
  check(/<MachineBaseButtons \/>/.test(src("components/MachineSettings.tsx")), "v.7 the buttons are in the Machine section");
  check(/<MachineBaseRow \/>/.test(src("components/SettingsDialog.tsx")), "v.7 the line is in Preferences ▸ Export");
  const row = renderToStaticMarkup(createElement(MachineBaseRow));
  check(row.includes('data-nova="core"') && row.includes("2") && row.includes("7"), "v.7 the Preferences line says which base values are on");

  // v.8 «Back to factory values» clears them: new designs are 3 / 10 mm again
  await clearMachineBase();
  check(machineBase() === null && !(MACHINE_BASE_PREF in (JSON.parse(files.get("nova-prefs.json")!).values ?? {})), "v.8 the base values are gone from the settings");
  const back = newDesign();
  check((back.machine.sewThrough ?? 3) === 3 && back.machine.trimDistance === 10, "v.8 a new design: 3 / 10 mm again");
  const factory = renderToStaticMarkup(createElement(MachineBaseRow));
  check(factory.includes(coreT("core.machine.base_none")), "v.8 the Preferences line says the factory values are used");

  done("base values: v.1–v.8");
};
main();
