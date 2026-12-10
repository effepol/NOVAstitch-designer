// Module 0 — base values for new designs (contract rev 1896, rev 1978/1979): four values every new design starts
// with (sew through, trim, margin under fills, pieces over the sewing), set in Preferences ▸ Export or saved from
// the open design with the Machine section's button; outside the recommended range accepted, with a yellow warning.
// A new design takes the factory values, then the machine chosen for new designs, then the
// user's base values (the last wins). Saved designs keep their own values. The base values
// live in the program's settings (core.machineBase), never in a design.

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { openPrefs, type PrefsStore } from "./prefs";
import { MACHINE_BASE_PREF, NOVA_BASE, AdvisedNote, BaseValuesRows, advisedOf, advisedText, baseValue, clearMachineBase, loadMachineBase, machineBase, outsideAdvised, saveMachineBase, setBaseValue, withMachineBase, MachineBaseButtons } from "./machineBase";
import { registerMachineSetting, MachineSettingRows, machineSettingValue, machineSettings, withSetting } from "./machineSettings";
import { setLanguage } from "./i18n";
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

  // v.2 «Use as the base for new designs» saves the open design's four values, in the settings
  const open = { ...emptyDoc(), machine: { ...emptyDoc().machine, sewThrough: 2, trimDistance: 7 } };
  open.nova = { ...open.nova!, schemaVersion: open.nova?.schemaVersion ?? 1, optimizer: { fillMargin: 0.9, thresholds: { overMax: 1.2 } } };
  await saveMachineBase(open);
  check(machineBase()?.sewThrough === 2 && machineBase()?.trimDistance === 7, "v.2 the base values are the open design's");
  check(machineBase()?.fillMargin === 0.9 && machineBase()?.overMax === 1.2, "v.2 with its margin under fills and pieces over the sewing");
  const saved = JSON.parse(files.get("nova-prefs.json") ?? "{}");
  check(Object.keys(saved.values?.[MACHINE_BASE_PREF] ?? {}).sort().join() === "fillMargin,overMax,sewThrough,trimDistance", "v.2 the four values go in the settings");
  await saveMachineBase(emptyDoc());
  check(machineBase()?.fillMargin === 1 && machineBase()?.overMax === 1, "v.2 a design without them gives NOVAstitch's (1 / 1 mm)");
  await saveMachineBase(open);

  // v.3 a new design starts with them, and nothing else changes
  const nd = newDesign();
  check(nd.machine.sewThrough === 2 && nd.machine.trimDistance === 7, "v.3 a new design starts with the base values");
  const ndo = nd.nova?.optimizer;
  check(ndo?.fillMargin === 0.9 && ndo?.thresholds?.overMax === 1.2, "v.3 in its nova.optimizer too (thresholds.overMax, rev 1989)");
  check(nd.machine.lockStart === plain.machine.lockStart && nd.machine.minStitch === plain.machine.minStitch, "v.3 the rest of the machine is as before");

  // v.4 they win over the machine chosen for new designs, for those fields only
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
  check(machineBase()?.trimDistance === 7 && machineBase()?.overMax === 1.2, "v.6 the base values are there at the next start");

  // v.7 the Machine section shows both commands (module 0's texts, marked); Preferences ▸ Export the section
  const html = renderToStaticMarkup(createElement(MachineBaseButtons));
  check(html.includes('data-nova="core"') && html.includes(coreT("core.machine.base_use")) && html.includes(coreT("core.base.restore")), "v.7 the buttons «Use as the base for new designs» and «Restore the NOVAstitch values»");
  const src = (f: string) => readFileSync(path.resolve(process.cwd(), "src", f), "utf8");
  check(/<MachineBaseButtons \/>/.test(src("components/MachineSettings.tsx")), "v.7 the buttons are in the Machine section");
  check(/<div data-nova="core">\s*<Section title=\{coreT\("core.base.section"\)\} hint=\{coreT\("core.base.note"\)\}>\s*<BaseValuesRows \/>/.test(src("components/SettingsDialog.tsx")), "v.7 the section is in Preferences ▸ Export, marked, with its note");
  const rows = renderToStaticMarkup(createElement(BaseValuesRows));
  for (const k of ["core.base.sew_through", "core.base.trim", "core.base.fill_margin", "core.base.over_sewn"]) check(rows.includes(coreT(k)), `v.7 the row «${coreT(k)}»`);
  check(rows.includes('value="2"') && rows.includes('value="7"') && rows.includes('value="0.9"') && rows.includes('value="1.2"'), "v.7 the rows show the base values");

  // v.9 a value set in Preferences is saved, the four together; outside the range accepted, with the yellow warning
  await setBaseValue("sewThrough", 6);
  check(baseValue("sewThrough") === 6 && baseValue("trimDistance") === 7 && baseValue("overMax") === 1.2, "v.9 one value changed, the others kept");
  check(newDesign().machine.sewThrough === 6, "v.9 a new design takes it");
  const warn = renderToStaticMarkup(createElement(BaseValuesRows));
  check((warn.match(/data-nova-advised="out"/g) ?? []).length === 1 && warn.includes(coreT("core.base.outside", { range: advisedText(advisedOf("sewThrough")) })), "v.9 one yellow warning, on «Sew through up to»");
  check(/data-nova-advised="out"[^>]*color:var\(--warning-text\)/.test(warn), "v.9 the warning is yellow (--warning-text)");

  // v.10 the ranges: 2–4, 6–12, 0.8–1.5, 0.5–1.5 mm, ends included; Italian with a decimal comma
  const R: [Parameters<typeof advisedOf>[0], number, number][] = [["sewThrough", 2, 4], ["trimDistance", 6, 12], ["fillMargin", 0.8, 1.5], ["overMax", 0.5, 1.5]];
  for (const [k, lo, hi] of R) {
    const r = advisedOf(k);
    check(r[0] === lo && r[1] === hi && !outsideAdvised(r, lo) && !outsideAdvised(r, hi) && outsideAdvised(r, lo - 0.1) && outsideAdvised(r, hi + 0.1), `v.10 ${k}: ${lo}–${hi} mm`);
  }
  check(NOVA_BASE.sewThrough === 3 && NOVA_BASE.trimDistance === 10 && NOVA_BASE.fillMargin === 1 && NOVA_BASE.overMax === 1, "v.10 NOVAstitch's values 3 / 10 / 1 / 1 mm");
  setLanguage("it");
  check(advisedText(advisedOf("fillMargin")) === "0,8–1,5 mm" && renderToStaticMarkup(createElement(AdvisedNote, { advised: [2, 4], value: 3 })).includes("consigliato 2–4 mm"), "v.10 in Italian «consigliato 0,8–1,5 mm»");
  setLanguage("en");

  // v.11 the design panel's rows: the same warning on «Sew through up to», «Trim jumps over» and module rows with a range
  check(/<AdvisedNote advised=\{advisedOf\("sewThrough"\)\}/.test(src("components/MachineSettings.tsx")) && /<AdvisedNote advised=\{advisedOf\("trimDistance"\)\}/.test(src("components/MachineSettings.tsx")), "v.11 the warning under the Machine section's two thresholds");
  // (rendered on the server the panel shows the entry's default: 3 mm, outside 0.8–1.5)
  const off = registerMachineSetting({ id: "x.over", module: "x", key: "fillMargin", label: "x", kind: "number", default: 3, advised: [0.8, 1.5] });
  const panel = renderToStaticMarkup(createElement(MachineSettingRows));
  check(panel.includes('data-nova-advised="out"') && panel.includes("0.8–1.5 mm"), "v.11 a module row with a range shows the warning out of it");
  off();
  // a threshold row (rev 1989: thresholds.overMax): read from nova.optimizer.thresholds, written there with the others kept
  const offT = registerMachineSetting({ id: "x.overMax", module: "x", key: "thresholds.overMax", label: "x", kind: "number", default: 1, advised: [0.5, 1.5] });
  check(machineSettingValue(machineSettings().find((e) => e.id === "x.overMax")!, { thresholds: { overMax: 0.7 } }) === 0.7, "v.11 a threshold row reads nova.optimizer.thresholds.overMax");
  const w = withSetting({ fillMargin: 1, thresholds: { overMax: 1, sightMax: 2 } }, "thresholds.overMax", 1.3);
  check(w.thresholds?.overMax === 1.3 && w.thresholds?.sightMax === 2 && w.fillMargin === 1, "v.11 and writes it there, the other thresholds kept");
  offT();

  // v.8 «Restore the NOVAstitch values» clears them: new designs are 3 / 10 mm again
  await clearMachineBase();
  check(machineBase() === null && !(MACHINE_BASE_PREF in (JSON.parse(files.get("nova-prefs.json")!).values ?? {})), "v.8 the base values are gone from the settings");
  const back = newDesign();
  check((back.machine.sewThrough ?? 3) === 3 && back.machine.trimDistance === 10 && back.nova?.optimizer === undefined, "v.8 a new design: 3 / 10 mm again, no optimizer values");
  const factory = renderToStaticMarkup(createElement(BaseValuesRows));
  check(factory.includes('value="3"') && factory.includes('value="10"') && factory.includes("disabled"), "v.8 Preferences shows NOVAstitch's values, «Restore» greyed");

  done("base values: v.1–v.11");
};
main();
