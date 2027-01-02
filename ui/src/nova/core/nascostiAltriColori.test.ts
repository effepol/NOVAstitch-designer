// «Also along lines of other colours» (contract rev 2096/2097): a second row under «Hidden passages along lines».
// ac.1 registered with it, order 17, right under it, indented, marked as module 0's;
// ac.2 absent in the design: on; a design with hiddenAlongLines alone: the second follows it (true → on, false → off);
// ac.3 with the first off: shown off, greyed, untouchable; its saved value kept and back when the first is on again;
// ac.4 a change writes nova.optimizer.hiddenAlongOtherLines, one Undo step, the other fields kept;
// ac.5 the approved texts (it/en);
// ac.6 the standard's nsd.schema.json has the field (boolean, default true, not required).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import type { NovaOptimizer } from "../../types";
import { MachineSettingRowsOf, dependencyOn, machineSettingValue, machineSettings, setMachineSetting } from "./machineSettings";
import { registerOptimizeRuns } from "./optimizeRuns";
import it from "./it.json";
import en from "./en.json";

const I = it as Record<string, string>, E = en as Record<string, string>;
const off = registerOptimizeRuns();
const e = machineSettings().find((x) => x.id === "core.hiddenAlongOtherLines")!;
const withOptimizer = (o: NovaOptimizer) => useStore.getState().setDoc({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: o } });
const rows = () => renderToStaticMarkup(createElement(MachineSettingRowsOf, { o: useStore.getState().doc.nova?.optimizer }));
/** The second row's markup. */
const second = () => {
  const r = rows();
  const i = r.indexOf('data-depends="hiddenAlongLines"');
  return r.slice(r.lastIndexOf("<div", i), r.indexOf("</div></div></div>", i) + 18);
};
/** What the second row counts as (r's reading, rev 2096). */
const counts = (o: NovaOptimizer | undefined) => dependencyOn("hiddenAlongLines", o) && machineSettingValue(e, o) === true;

// ac.1
const ids = machineSettings().map((x) => x.id);
check(ids.indexOf("core.hiddenAlongOtherLines") === ids.indexOf("core.hiddenAlongLines") + 1, "ac.1 right under the first");
check(e.kind === "boolean" && e.key === "hiddenAlongOtherLines" && e.default === true && e.order === 17 && e.module === "core" && e.dependsOn === "hiddenAlongLines", "ac.1 a switch on nova.optimizer.hiddenAlongOtherLines, order 17, depending on hiddenAlongLines");
withOptimizer({});
check(/data-nova="core"/.test(second()) && /padding-left:14px/.test(second()) && [I, E].some((l) => second().includes(l["core.machine.hidden_along_other_lines"])), "ac.1 shown indented, marked as module 0's");

// ac.2
check(counts(undefined) && counts({}), "ac.2 absent: on");
check(counts({ hiddenAlongLines: true }) && !counts({ hiddenAlongLines: false }), "ac.2 hiddenAlongLines alone: the second follows it");

// ac.3
withOptimizer({ hiddenAlongLines: false, hiddenAlongOtherLines: true });
const locked = second();
check(/aria-disabled="true"/.test(locked) && /opacity:0.45/.test(locked) && /pointer-events:none/.test(locked), "ac.3 first off: greyed and untouchable");
check(/class="toggle "/.test(locked) && !/class="toggle on"/.test(locked), "ac.3 first off: shown off");
check(useStore.getState().doc.nova?.optimizer?.hiddenAlongOtherLines === true, "ac.3 its saved value kept");
setMachineSetting("hiddenAlongLines", true);
const back = second();
check(!/aria-disabled/.test(back) && /class="toggle on"/.test(back), "ac.3 first on again: its value back, touchable");

// ac.4
withOptimizer({ preset: { id: "novastitch", rev: 1 }, optimizeRuns: false });
const past = useStore.getState().past.length;
setMachineSetting("hiddenAlongOtherLines", false);
const o = useStore.getState().doc.nova?.optimizer;
check(o?.hiddenAlongOtherLines === false && o.optimizeRuns === false && o.preset?.id === "novastitch" && !counts(o), "ac.4 written in nova.optimizer, the other fields kept");
check(useStore.getState().past.length === past + 1, "ac.4 one Undo step");

// ac.5
check(I["core.machine.hidden_along_other_lines"] === "Anche lungo linee di altri colori" && E["core.machine.hidden_along_other_lines"] === "Also along lines of other colours", "ac.5 label it/en");
check(
  I["core.machine.hidden_along_other_lines_title"] === "Il filo può correre nascosto anche lungo una linea di punto dritto o triplo di un altro colore cucita dopo, anche oltre «Cucitura dritta fino a». Vale solo con «Passaggi nascosti lungo le linee» acceso. Spento: lungo quelle linee solo fino a quella distanza." &&
    E["core.machine.hidden_along_other_lines_title"] === 'The thread may also run hidden along a running or triple stitch line of another colour sewn later, even beyond "Sew through up to". Only with "Hidden passages along lines" on. Off: along those lines only up to that distance.',
  "ac.5 tooltip it/en (approved, rev 2097)",
);

// ac.6
const nsd = JSON.parse(readFileSync(path.join(process.cwd(), "..", "schema", "nsd.schema.json"), "utf8"));
const f = nsd.$defs.OptimizerParams.properties.hiddenAlongOtherLines;
check(f?.type === "boolean" && f.default === true && !nsd.$defs.OptimizerParams.required?.includes("hiddenAlongOtherLines"), "ac.6 OptimizerParams.hiddenAlongOtherLines: boolean, default true, not required");
check(nsd.$defs.OptimizerSettings.properties.hiddenAlongOtherLines?.$ref === "#/$defs/OptimizerParams/properties/hiddenAlongOtherLines", "ac.6 OptimizerSettings refers to it");

off();
check(machineSettings().length === 0, "ac.1 removed: gone");
done("anche lungo linee di altri colori");
