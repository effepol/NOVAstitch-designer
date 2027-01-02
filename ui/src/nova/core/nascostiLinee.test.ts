// «Hidden passages along lines» (contract rev 2091/2092/2094): a row among Optimise's parameters.
// nl.1 registered at startup with «Optimise running and triple stitch too», right after it, a switch marked as module 0's;
// nl.2 absent in the design: on; present: the design's value;
// nl.3 a change writes nova.optimizer.hiddenAlongLines, one Undo step, the other fields kept;
// nl.4 the texts approved (it/en);
// nl.5 the standard's nsd.schema.json has the field (boolean, default true, not required).
// (the second row, «Also along lines of other colours», rev 2096/2097: nascostiAltriColori.test.ts)

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { MachineSettingRows, machineSettingValue, machineSettings, setMachineSetting } from "./machineSettings";
import { registerOptimizeRuns } from "./optimizeRuns";
import it from "./it.json";
import en from "./en.json";

const I = it as Record<string, string>, E = en as Record<string, string>;

// nl.1
const off = registerOptimizeRuns();
const ids = machineSettings().map((x) => x.id);
check(ids.join() === "core.optimizeRuns,core.hiddenAlongLines,core.hiddenAlongOtherLines", "nl.1 right after «Optimise running and triple stitch too», the second under it");
const e = machineSettings().find((x) => x.id === "core.hiddenAlongLines");
check(e?.kind === "boolean" && e.key === "hiddenAlongLines" && e.default === true && e.order === 16 && e.module === "core", "nl.1 a switch on nova.optimizer.hiddenAlongLines, order 16, module 0's");
useStore.getState().setDoc({ ...emptyDoc() });
const r = renderToStaticMarkup(createElement(MachineSettingRows));
check([I, E].some((l) => r.includes(l["core.machine.hidden_along_lines"])), "nl.1 shown");

// nl.2
check(machineSettingValue(e!, undefined) === true && machineSettingValue(e!, {}) === true, "nl.2 absent: on");
check(machineSettingValue(e!, { hiddenAlongLines: false }) === false, "nl.2 present: the design's value");

// nl.3
useStore.getState().setDoc({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: { preset: { id: "novastitch", rev: 1 }, optimizeRuns: false } } });
const past = useStore.getState().past.length;
setMachineSetting("hiddenAlongLines", false);
const o = useStore.getState().doc.nova?.optimizer;
check(o?.hiddenAlongLines === false && o.optimizeRuns === false && o.preset?.id === "novastitch", "nl.3 written in nova.optimizer, the other fields kept");
check(useStore.getState().past.length === past + 1, "nl.3 one Undo step");

// nl.4
check(I["core.machine.hidden_along_lines"] === "Passaggi nascosti lungo le linee" && E["core.machine.hidden_along_lines"] === "Hidden passages along lines", "nl.4 label it/en");
check(
  I["core.machine.hidden_along_lines_title"] === "Il filo può correre nascosto lungo una linea di punto dritto o triplo dello stesso colore, cucita dopo, anche oltre «Cucitura dritta fino a». Spento: lungo le linee solo fino a quella distanza, come ogni passaggio." &&
    E["core.machine.hidden_along_lines_title"] === 'The thread may run hidden along a running or triple stitch line of the same colour, sewn later, even beyond "Sew through up to". Off: along lines only up to that distance, like any passage.',
  "nl.4 tooltip it/en (approved, rev 2097)",
);

// nl.5
const nsd = JSON.parse(readFileSync(path.join(process.cwd(), "..", "schema", "nsd.schema.json"), "utf8"));
const f = nsd.$defs.OptimizerParams.properties.hiddenAlongLines;
check(f?.type === "boolean" && f.default === true && !nsd.$defs.OptimizerParams.required?.includes("hiddenAlongLines"), "nl.5 OptimizerParams.hiddenAlongLines: boolean, default true, not required");
check(nsd.$defs.OptimizerSettings.properties.hiddenAlongLines?.$ref === "#/$defs/OptimizerParams/properties/hiddenAlongLines", "nl.5 OptimizerSettings refers to it");

off();
check(machineSettings().length === 0, "nl.1 removed: all gone");
done("passaggi nascosti lungo le linee");
