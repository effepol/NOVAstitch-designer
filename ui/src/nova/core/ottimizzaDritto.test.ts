// «Optimise running and triple stitch too» (contract rev 2078): a row among Optimise's parameters.
// od.1 registered at startup, a switch in the «Path optimiser» section, right after r's «hidden runs», marked as module 0's;
// od.2 absent in the design: on; present: the design's value;
// od.3 a change writes nova.optimizer.optimizeRuns, one Undo step, the other fields kept;
// od.4 texts in Italian and English (tooltip: contract rev 2079).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { MachineSettingRows, machineSettingValue, machineSettings, registerMachineSetting, setMachineSetting } from "./machineSettings";
import { registerOptimizeRuns } from "./optimizeRuns";
import it from "./it.json";
import en from "./en.json";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");

// od.1
check(/registerOptimizeRuns\(\);/.test(src("main.tsx")), "od.1 registered at startup");
const offR = registerMachineSetting({ id: "r.hiddenRuns", module: "r", order: 10, key: "hiddenRuns", label: "Percorsi nascosti", kind: "boolean", default: true });
const offL = registerMachineSetting({ id: "r.runLength", module: "r", order: 20, key: "runLength", label: "Lunghezza", kind: "number", default: 3 });
const off = registerOptimizeRuns();
const e = machineSettings().find((x) => x.id === "core.optimizeRuns");
check(e?.kind === "boolean" && e.key === "optimizeRuns" && e.default === true, "od.1 a switch on nova.optimizer.optimizeRuns, on by default");
check(machineSettings().map((x) => x.id).join() === "r.hiddenRuns,core.optimizeRuns,core.hiddenAlongLines,core.hiddenAlongOtherLines,r.runLength", "od.1 right after r's «hidden runs»");
useStore.getState().setDoc({ ...emptyDoc() });
const r = renderToStaticMarkup(createElement(MachineSettingRows));
check(r.includes('data-nova="core"') && [it, en].some((l) => r.includes((l as Record<string, string>)["core.machine.optimize_runs"])), "od.1 shown, marked as module 0's");

// od.2
check(machineSettingValue(e!, undefined) === true && machineSettingValue(e!, {}) === true, "od.2 absent: on");
check(machineSettingValue(e!, { optimizeRuns: false }) === false, "od.2 present: the design's value");

// od.3
useStore.getState().setDoc({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: { preset: { id: "novastitch", rev: 1 }, runLength: 2.5 } } });
const past = useStore.getState().past.length;
setMachineSetting("optimizeRuns", false);
const o = useStore.getState().doc.nova?.optimizer;
check(o?.optimizeRuns === false && o.runLength === 2.5 && o.preset?.id === "novastitch", "od.3 written in nova.optimizer, the other fields kept");
check(useStore.getState().past.length === past + 1, "od.3 one Undo step");

// od.4
const I = it as Record<string, string>, E = en as Record<string, string>;
check(I["core.machine.optimize_runs"] === "Ottimizza anche punto dritto e triplo" && E["core.machine.optimize_runs"] === "Optimise running and triple stitch too", "od.4 label it/en");
check(I["core.machine.optimize_runs_title"] === "Riordina e collega anche le linee di punto dritto e di punto triplo (non bloccate), non solo satin e riempimenti" && E["core.machine.optimize_runs_title"] === "Reorder and connect running and triple stitch lines too (unlocked ones), not only satins and fills", "od.4 tooltip it/en (rev 2079)");

off(); offL(); offR();
check(machineSettings().length === 0, "od.1 removed: gone");
done("ottimizza dritto");
