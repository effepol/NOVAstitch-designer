// Rows a module adds to the Machine section (registerMachineSetting; contract rev 1888, for module r).
// m.1 nothing registered: no section, the Design tab as before;
// m.2 a number, a switch and a choice, in their order, marked with the module, in a section of their own;
// m.3 absent in the design: the entry's default; present: the design's value;
// m.4 a change: one commit (one Undo step) into nova.optimizer, the other fields (preset) kept;
// m.5 the same id or the same field twice is refused; removed: the section goes.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { MachineSettings } from "../../components/MachineSettings";
import { MachineSettingRows, machineSettingValue, machineSettings, registerMachineSetting, setMachineSetting } from "./machineSettings";
import { t as coreT } from "./i18n";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const panel = () => renderToStaticMarkup(createElement(MachineSettings));
const rows = () => renderToStaticMarkup(createElement(MachineSettingRows));

useStore.getState().setDoc({ ...emptyDoc() });
const today = panel();

// m.1
check(!/0\.machine-settings/.test(today) && machineSettings().length === 0, "m.1 nothing registered: no section");
check(/<NovaMachineSettings \/>\s*<\/>\s*\);\s*\}\s*$/.test(src("components", "MachineSettings.tsx")), "m.1 MachineSettings.tsx: the section after Filum's, last");

// m.2
const offs = [
  registerMachineSetting({ id: "r.colorOrder", module: "r", order: 3, key: "colorOrder", label: "Ordine dei colori", kind: "choice", default: "keep", options: [{ value: "keep", label: "Tieni" }, { value: "best", label: "Migliore" }] }),
  registerMachineSetting({ id: "r.runLength", module: "r", order: 1, key: "runLength", label: "Lunghezza del percorso", title: "fino a", kind: "number", default: 3, unit: "mm", step: 0.5, min: 0 }),
  registerMachineSetting({ id: "r.hiddenRuns", module: "r", order: 2, key: "hiddenRuns", label: "Percorsi nascosti", kind: "boolean", default: true }),
];
const html = panel();
check(/data-nova="core"/.test(html) && html.includes(coreT("core.machine.optimizer")), "m.2 registered: a section of its own in the Machine settings, marked as module 0's (rule i.3)");
const r = rows();
const at = (s: string) => r.indexOf(s);
check(at("Lunghezza del percorso") >= 0 && at("Lunghezza del percorso") < at("Percorsi nascosti") && at("Percorsi nascosti") < at("Ordine dei colori"), "m.2 the rows in their order");
check((r.match(/data-nova="r"/g) ?? []).length === 3, "m.2 each row marked with its module");
check(/<select class="select"><option value="keep" selected="">Tieni<\/option><option value="best">Migliore<\/option><\/select>/.test(r), "m.2 a choice: a list with its options");
check(/class="toggle on"/.test(r), "m.2 a switch");

// m.3
const [lm, hr, co] = [machineSettings()[0], machineSettings()[1], machineSettings()[2]];
check(machineSettingValue(lm, undefined) === 3 && machineSettingValue(hr, {}) === true && machineSettingValue(co, {}) === "keep", "m.3 absent in the design: the defaults");
useStore.getState().setDoc({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: { preset: { id: "novastitch", rev: 1 }, runLength: 2.5, hiddenRuns: false } } });
const now = useStore.getState().doc.nova?.optimizer;
check(machineSettingValue(lm, now) === 2.5 && machineSettingValue(hr, now) === false && machineSettingValue(co, now) === "keep", "m.3 present: the design's values (absent ones: the defaults)");

// m.4
const past = useStore.getState().past.length;
setMachineSetting("colorOrder", "best");
const o = useStore.getState().doc.nova?.optimizer;
check(o?.colorOrder === "best" && o?.runLength === 2.5 && o?.preset?.id === "novastitch", "m.4 a change into nova.optimizer, the other fields kept");
check(useStore.getState().past.length === past + 1, "m.4 one commit: one Undo step");
check(machineSettingValue(co, useStore.getState().doc.nova?.optimizer) === "best", "m.4 the row's value is the new one");

// m.5
const refused = (f: () => void) => {
  try {
    f();
    return false;
  } catch {
    return true;
  }
};
check(refused(() => registerMachineSetting({ id: "r.runLength", module: "x", key: "fillMargin", label: "x", kind: "number", default: 1 })), "m.5 the same id twice is refused");
check(refused(() => registerMachineSetting({ id: "x.run", module: "x", key: "runLength", label: "x", kind: "number", default: 1 })), "m.5 the same field twice is refused");
offs.forEach((f) => f());
useStore.getState().setDoc({ ...emptyDoc() });
check(machineSettings().length === 0 && panel() === today, "m.5 removed: the panel as before");

done("righe della sezione Macchina");
