// NOVAstitch (module 0, contract rev 2078): «Optimise running and triple stitch too», a row among Optimise's
// parameters (section «Path optimiser», rev 1978/1979), right after r's «hidden runs». On by default; saved in the
// design as nova.optimizer.optimizeRuns (absent = true). Module r reads it.
// NOVAstitch (module 0, contract rev 2091/2092/2094): «Hidden passages along lines», right after it; on by default;
// nova.optimizer.hiddenAlongLines (absent = true). Module r reads it.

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
  ];
  return () => offs.forEach((off) => off());
}
