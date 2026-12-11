// NOVAstitch (module 0, contract rev 2078): «Optimise running and triple stitch too», a row among Optimise's
// parameters (section «Path optimiser», rev 1978/1979), right after r's «hidden runs». On by default; saved in the
// design as nova.optimizer.optimizeRuns (absent = true). Module r reads it.
// NOVAstitch (module 0, contract rev 2091/2092/2094, 2096/2097): «Hidden passages along lines» (lines of the same
// colour), right after it, and under it «Also along lines of other colours», which counts only with the first on; both
// on by default: nova.optimizer.hiddenAlongLines and hiddenAlongOtherLines (absent = true). Module r reads them.

import { registerMachineSetting } from "./machineSettings";

export function registerOptimizeRuns(): () => void {
  const offs = [
    registerMachineSetting({
      id: "core.optimizeRuns",
      module: "core",
      order: 15,
      key: "optimizeRuns",
      label: "core.machine.optimize_runs",
      title: "core.machine.optimize_runs_title",
      kind: "boolean",
      default: true,
    }),
    registerMachineSetting({
      id: "core.hiddenAlongLines",
      module: "core",
      order: 16,
      key: "hiddenAlongLines",
      label: "core.machine.hidden_along_lines",
      title: "core.machine.hidden_along_lines_title",
      kind: "boolean",
      default: true,
    }),
    // NOVAstitch (module 0, contract rev 2096/2097): lines of other colours, only with the row above on
    registerMachineSetting({
      id: "core.hiddenAlongOtherLines",
      module: "core",
      order: 17,
      key: "hiddenAlongOtherLines",
      label: "core.machine.hidden_along_other_lines",
      title: "core.machine.hidden_along_other_lines_title",
      kind: "boolean",
      default: true,
      dependsOn: "hiddenAlongLines",
    }),
  ];
  return () => offs.forEach((off) => off());
}
